from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models import User
from app.schemas.recipe import (
    FavouriteStatus, GenerateRequest, RecipeOut, RecipeSummary, SuggestionsRequest, SuggestionsResponse,
)
from app.services import recipe_service
from app.utils.rate_limit import RateLimiter

router = APIRouter(prefix="/recipes", tags=["recipes"])
_ai_limit = RateLimiter(limit=12, window_seconds=60)   # per-IP guard; per-user plan limits arrive in Phase 7


@router.post("/suggestions", response_model=SuggestionsResponse, dependencies=[Depends(_ai_limit)])
def suggestions(body: SuggestionsRequest, user: User = Depends(get_current_user)):
    cards, source = recipe_service.suggest(body)
    return {"suggestions": cards, "source": source, "disclaimer": recipe_service.DISCLAIMER}


@router.post("/generate", response_model=RecipeOut, status_code=201, dependencies=[Depends(_ai_limit)])
def generate(body: GenerateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recipe_service.generate(db, user, body)


# NOTE: static path /favorites must be declared before /{recipe_id}
@router.get("/favorites", response_model=List[RecipeSummary])
def favorites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recipe_service.list_favorites(db, user)


@router.get("/{recipe_id}", response_model=RecipeOut)
def get_recipe(recipe_id: int, servings: Optional[int] = Query(None, ge=1, le=12),
               user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recipe_service.get_recipe(db, user, recipe_id, servings)


@router.post("/{recipe_id}/favorite", response_model=FavouriteStatus)
def add_favorite(recipe_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recipe_service.add_favorite(db, user, recipe_id)


@router.delete("/{recipe_id}/favorite", response_model=FavouriteStatus)
def remove_favorite(recipe_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return recipe_service.remove_favorite(db, user, recipe_id)
