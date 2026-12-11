from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.food_log import (
    DailyLogOut,
    FoodLogCreate,
    FoodLogOut,
    FoodLogUpdate,
    WeeklyAnalyticsOut,
)
from app.schemas.user import GoalsOut, GoalsUpdate
from app.services import food_log_service

router = APIRouter(prefix="/food-log", tags=["food-log"])


@router.post("", response_model=FoodLogOut, status_code=status.HTTP_201_CREATED)
def create_entry(
    body: FoodLogCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return food_log_service.create_food_log(db, user, body)


@router.get("", response_model=DailyLogOut)
def get_daily_log(
    date: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$", description="Date in YYYY-MM-DD format"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return food_log_service.get_daily_food_logs(db, user, date)


@router.get("/weekly", response_model=WeeklyAnalyticsOut)
def get_weekly_analytics(
    end_date: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$", description="End date in YYYY-MM-DD format"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return food_log_service.get_weekly_analytics(db, user, end_date)


@router.put("/goals", response_model=GoalsOut)
def update_goals(
    body: GoalsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return food_log_service.update_nutrition_goals(db, user, body)


@router.patch("/{entry_id}", response_model=FoodLogOut)
def update_entry(
    entry_id: int,
    body: FoodLogUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return food_log_service.update_food_log(db, user, entry_id, body)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food_log_service.delete_food_log(db, user, entry_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
