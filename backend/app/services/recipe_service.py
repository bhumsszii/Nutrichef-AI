"""Recipe orchestration: validation -> AI -> deterministic checks/nutrition -> persistence."""
import logging
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai.base import RecipeAIError
from app.ai.provider import get_recipe_ai
from app.models import FavouriteRecipe, Recipe, User
from app.schemas.recipe import GenerateRequest, RecipeContext, SuggestionsRequest
from app.services import recipe_builder as builder
from app.utils.errors import AppError

logger = logging.getLogger("nutrichef.recipes")

SAFETY_NOTE = ("Allergy and diet checks are automatic and can miss hidden ingredients. If you have a serious allergy, "
               "always check every ingredient and product label yourself.")
DISCLAIMER = "Nutrition on these cards is an estimate per serving. Open a recipe for exact quantities."

_AI_ERRORS = {
    "timeout": (504, "ai_timeout", "The recipe AI took too long to answer. Please try again."),
    "rate_limited": (503, "ai_busy", "The recipe AI is busy right now. Please try again in a minute."),
    "unavailable": (503, "ai_unavailable", "Recipe generation isn't available right now. Please try again shortly."),
    "bad_output": (502, "ai_bad_output", "We couldn't create a good recipe this time. Please try again."),
    "not_configured": (503, "ai_not_configured", "Recipe generation isn't available right now. Please try again later."),
}


def _call_ai(fn):
    try:
        return fn()
    except RecipeAIError as e:
        logger.warning("AI call failed: %s", e.kind)  # kind only; never log prompts or provider bodies
        status, code, msg = _AI_ERRORS.get(e.kind, _AI_ERRORS["unavailable"])
        raise AppError(status, code, msg)


def _ctx(req: RecipeContext) -> Dict[str, Any]:
    return {"ingredients": req.ingredients, "servings": req.servings, "diet_type": req.diet_type, "cuisine": req.cuisine,
            "allergies": req.allergies, "targets": req.targets.model_dump(exclude_none=True) if req.targets else None}


def _check_user_ingredients(req: RecipeContext) -> None:
    bad = builder.check_user_ingredients(req.ingredients, req.diet_type, req.allergies)
    if bad:
        raise AppError(422, "ingredient_conflict",
                       "Some of your ingredients don't fit your diet or allergies: " + "; ".join(v.reason for v in bad) + ". Remove them and try again.")


# ------------------------------------------------------------------ suggestions
def suggest(req: SuggestionsRequest):
    _check_user_ingredients(req)
    ai = get_recipe_ai()
    ctx = _ctx(req)
    raws = _call_ai(lambda: ai.suggest(ctx))
    cards, _ = builder.build_cards(raws, req.diet_type, req.allergies)

    if len(cards) < 3 and ai.source != "mock":  # some dishes were filtered out: ask once more and merge
        try:
            raws = raws + ai.suggest(ctx)
            cards, _ = builder.build_cards(raws, req.diet_type, req.allergies)
        except RecipeAIError:
            pass
    if not cards:
        raise AppError(422, "no_suggestions", "We couldn't find dishes that fit your diet and allergies with these ingredients. Try adding or changing ingredients.")
    return cards, ai.source


# ------------------------------------------------------------------ full recipe
def _is_favorite(db: Session, user: User, recipe_id: int) -> bool:
    return db.scalar(select(FavouriteRecipe.id).where(FavouriteRecipe.user_id == user.id, FavouriteRecipe.recipe_id == recipe_id)) is not None


def _to_out(db: Session, user: User, r: Recipe, servings: Optional[int] = None) -> Dict[str, Any]:
    rendered = builder.render_recipe({"servings": r.servings, "ingredients": r.ingredients}, servings, r.targets)
    return {
        "id": r.id, "title": r.title, "description": r.description, **rendered,
        "prep_minutes": r.prep_minutes, "cook_minutes": r.cook_minutes, "difficulty": r.difficulty,
        "cuisine": r.cuisine, "diet_type": r.diet_type, "steps": r.steps, "tips": r.tips, "substitutions": r.substitutions,
        "is_favorite": _is_favorite(db, user, r.id), "source": r.source, "safety_note": SAFETY_NOTE, "created_at": r.created_at,
    }


def generate(db: Session, user: User, req: GenerateRequest) -> Dict[str, Any]:
    _check_user_ingredients(req)
    ai = get_recipe_ai()
    ctx = _ctx(req)
    suggestion = req.suggestion.model_dump()

    record, avoid = None, None
    for _ in range(2):  # a second attempt is told exactly what it got wrong
        raw = _call_ai(lambda: ai.recipe(ctx, suggestion, avoid))
        try:
            record = builder.build_recipe_record(raw, req.servings, req.diet_type, req.allergies)
            break
        except builder.ConstraintViolation as e:
            avoid = e.reasons
        except builder.IncompleteRecipe:
            raise AppError(502, "ai_bad_output", _AI_ERRORS["bad_output"][2])
    if record is None:
        raise AppError(422, "recipe_conflict", "We couldn't make this dish without an ingredient that conflicts with your diet or allergies. Try another dish.")

    recipe = Recipe(
        user_id=user.id, title=record["title"], description=record["description"], servings=record["servings"],
        prep_minutes=record["prep_minutes"], cook_minutes=record["cook_minutes"], difficulty=record["difficulty"],
        cuisine=req.cuisine, diet_type=req.diet_type, allergies=req.allergies,
        targets=ctx["targets"], ingredients=record["ingredients"], steps=record["steps"], tips=record["tips"],
        substitutions=record["substitutions"], source=ai.source,
    )
    db.add(recipe)
    db.commit()
    return _to_out(db, user, recipe)


def _owned(db: Session, user: User, recipe_id: int) -> Recipe:
    r = db.scalar(select(Recipe).where(Recipe.id == recipe_id, Recipe.user_id == user.id))
    if r is None:
        raise AppError(404, "recipe_not_found", "We couldn't find that recipe.")
    return r


def get_recipe(db: Session, user: User, recipe_id: int, servings: Optional[int]) -> Dict[str, Any]:
    return _to_out(db, user, _owned(db, user, recipe_id), servings)


# ------------------------------------------------------------------ favourites
def add_favorite(db: Session, user: User, recipe_id: int) -> Dict[str, Any]:
    _owned(db, user, recipe_id)
    if not _is_favorite(db, user, recipe_id):
        db.add(FavouriteRecipe(user_id=user.id, recipe_id=recipe_id))
        try:
            db.commit()
        except IntegrityError:  # double-tap race: already saved
            db.rollback()
    return {"recipe_id": recipe_id, "is_favorite": True}


def remove_favorite(db: Session, user: User, recipe_id: int) -> Dict[str, Any]:
    _owned(db, user, recipe_id)
    fav = db.scalar(select(FavouriteRecipe).where(FavouriteRecipe.user_id == user.id, FavouriteRecipe.recipe_id == recipe_id))
    if fav:
        db.delete(fav)
        db.commit()
    return {"recipe_id": recipe_id, "is_favorite": False}


def list_favorites(db: Session, user: User) -> List[Dict[str, Any]]:
    rows = db.execute(
        select(FavouriteRecipe, Recipe).join(Recipe, Recipe.id == FavouriteRecipe.recipe_id)
        .where(FavouriteRecipe.user_id == user.id).order_by(FavouriteRecipe.created_at.desc(), FavouriteRecipe.id.desc())
    ).all()
    out = []
    for fav, r in rows:
        per = builder.render_recipe({"servings": r.servings, "ingredients": r.ingredients})["nutrition"]["per_serving"]
        out.append({"id": r.id, "title": r.title, "description": r.description, "difficulty": r.difficulty,
                    "total_minutes": r.prep_minutes + r.cook_minutes, "servings": r.servings,
                    "calories": per["calories"], "protein_g": per["protein_g"], "source": r.source, "saved_at": fav.created_at})
    return out
