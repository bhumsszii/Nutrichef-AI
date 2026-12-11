from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.food_log import FoodLogOut
from app.schemas.meal_plan import (
    LogPlannedMealRequest,
    MealPlanCreate,
    MealPlanOut,
    SwapMealRequest,
)
from app.services import meal_plan_service

router = APIRouter(prefix="/meal-plans", tags=["meal-plans"])


@router.post("", response_model=MealPlanOut, status_code=status.HTTP_201_CREATED)
def create_meal_plan(
    body: MealPlanCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a 3, 7, or 14-day balanced meal plan calibrated to the user's daily goals."""
    return meal_plan_service.generate_meal_plan(db, user, body)


@router.get("/active", response_model=MealPlanOut)
def get_active_plan(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve the current active meal plan (creates default if none exists)."""
    return meal_plan_service.get_active_meal_plan(db, user)


@router.post("/log-meal", response_model=FoodLogOut)
def log_meal_from_plan(
    body: LogPlannedMealRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a planned meal as logged and record it in today's food diary."""
    return meal_plan_service.log_planned_meal(db, user, body)


@router.post("/swap-meal", response_model=MealPlanOut)
def swap_meal_in_plan(
    body: SwapMealRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Swap an individual meal for an alternative dish with similar macro profiles."""
    return meal_plan_service.swap_planned_meal(db, user, body)
