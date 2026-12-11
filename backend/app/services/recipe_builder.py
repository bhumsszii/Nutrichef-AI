"""Turns raw AI output into validated, nutrition-calculated recipe data (stdlib only; no DB, no HTTP).

Pipeline:  AI names+quantities  ->  resolve to foods  ->  safety re-check  ->  deterministic nutrition.
"""
from typing import Any, Dict, Iterable, List, Optional, Tuple

from app.ai.base import RawRecipe, RawSuggestion
from app.nutrition import engine, safety
from app.nutrition.units import format_quantity


class ConstraintViolation(Exception):
    def __init__(self, violations: List[safety.Violation]):
        super().__init__("; ".join(v.reason for v in violations))
        self.violations = violations

    @property
    def reasons(self) -> List[str]:
        return [v.reason for v in self.violations]


class IncompleteRecipe(Exception):
    pass


def check_user_ingredients(names: Iterable[str], diet: Optional[str], allergies: Iterable[str]) -> List[safety.Violation]:
    return safety.find_violations([(n, engine.resolve_food(n)) for n in names], diet, allergies)


def _nutrition_dict(summary: engine.NutritionSummary) -> dict:
    return {"per_serving": summary.per_serving.rounded(), "total": summary.total.rounded(), "confidence": summary.confidence,
            "label": summary.label, "notes": summary.notes, "coverage_pct": summary.coverage_pct, "is_estimate": True}


# ------------------------------------------------------------------ suggestions
def build_cards(raws: List[RawSuggestion], diet: Optional[str], allergies: List[str], limit: int = 5) -> Tuple[List[dict], List[str]]:
    cards: List[dict] = []
    dropped: List[str] = []
    seen = set()
    for raw in raws:
        key = raw.name.lower()
        if key in seen:
            continue
        resolved = [engine.resolve_ingredient(c.name, c.grams_per_serving, "g") for c in raw.components]
        bad = safety.find_violations([(r.name, r.food) for r in resolved] + [(raw.name, None)], diet, allergies)
        if bad:
            dropped.extend(v.reason for v in bad)
            continue
        seen.add(key)
        s = engine.summarize(resolved, 1)
        per = s.per_serving.rounded()
        cards.append({
            "name": raw.name, "description": raw.description, "cook_time_minutes": raw.cook_time_minutes,
            "difficulty": raw.difficulty,
            "main_ingredients": [r.name for r in resolved if not (r.food and r.food.category in ("oil", "spice", "liquid"))][:6],
            "components": [{"name": c.name, "grams_per_serving": round(c.grams_per_serving, 1)} for c in raw.components],
            "nutrition": {k: per[k] for k in ("calories", "protein_g", "carbs_g", "fat_g")},
            "confidence": s.confidence,
        })
        if len(cards) >= limit:
            break
    return cards, dropped


# ------------------------------------------------------------------ full recipe
def build_recipe_record(raw: RawRecipe, servings: int, diet: Optional[str], allergies: List[str]) -> Dict[str, Any]:
    resolved = [engine.resolve_ingredient(i.name, i.quantity, i.unit, i.est_per_100g) for i in raw.ingredients]
    if not resolved or sum(r.grams for r in resolved) <= 0:
        raise IncompleteRecipe("no usable ingredients")

    checks = [(r.name, r.food) for r in resolved] + [(raw.title, None)]
    bad = safety.find_violations(checks, diet, allergies)
    if bad:
        raise ConstraintViolation(bad)

    def rhs(sub: str) -> str:  # only the replacement ingredient has to satisfy the constraints
        for sep in ("->", "→"):
            if sep in sub:
                return sub.split(sep, 1)[1]
        return sub

    subs = [s for s in raw.substitutions if not safety.find_violations([(rhs(s), None)], diet, allergies)]
    return {
        "title": raw.title, "description": raw.description, "servings": servings,
        "prep_minutes": raw.prep_minutes, "cook_minutes": raw.cook_minutes, "difficulty": raw.difficulty,
        "ingredients": [{"name": r.name, "grams": round(r.grams, 2), "unit": r.preferred_unit, "food_key": r.food.key if r.food else None,
                         "source": r.source, "est_per_100g": r.est_per_100g, "method": r.method} for r in resolved],
        "steps": raw.steps, "tips": raw.tips, "substitutions": subs,
    }


def render_recipe(stored: Dict[str, Any], servings: Optional[int] = None, targets: Optional[dict] = None) -> Dict[str, Any]:
    """Scale (deterministically) to `servings` and compute display strings + nutrition."""
    base = stored["servings"]
    servings = servings or base
    factor = servings / base
    items: List[engine.ResolvedIngredient] = []
    shown: List[dict] = []
    for ing in stored["ingredients"]:
        food = engine.food_by_key(ing.get("food_key"))
        r = engine.ResolvedIngredient(ing["name"], ing["grams"] * factor, food, ing.get("method", "weight"), ing.get("unit"), ing.get("est_per_100g"))
        items.append(r)
        q = format_quantity(food, r.grams, ing.get("unit"))
        note = None
        if r.source == "unmatched":
            note = "Not in our food data. Not counted in nutrition."
        elif r.source == "ai_estimate":
            note = "Nutrition for this item is an AI estimate."
        shown.append({"name": ing["name"], "display": q["display"], "grams": q["grams"], "source": r.source, "note": note})

    summary = engine.summarize(items, servings)
    out = {"servings": servings, "base_servings": base, "ingredients": shown, "nutrition": _nutrition_dict(summary), "target": None}
    if targets:
        per = out["nutrition"]["per_serving"]
        out["target"] = {k: {"target": v, "actual": per[k]} for k, v in targets.items() if v}
    return out
