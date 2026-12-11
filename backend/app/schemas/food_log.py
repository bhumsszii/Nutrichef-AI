from datetime import datetime
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.user import GoalsOut

MealType = Literal["breakfast", "lunch", "dinner", "snack"]


class FoodLogCreate(BaseModel):
    meal_type: MealType
    food_name: str = Field(..., min_length=1, max_length=120)
    servings: Optional[float] = Field(None, gt=0, le=50)
    quantity: Optional[float] = Field(None, gt=0, le=5000)
    unit: Optional[str] = Field(None, max_length=20)
    date: Optional[str] = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class FoodLogUpdate(BaseModel):
    meal_type: Optional[MealType] = None
    food_name: Optional[str] = Field(None, min_length=1, max_length=120)
    servings: Optional[float] = Field(None, gt=0, le=50)
    quantity: Optional[float] = Field(None, gt=0, le=5000)
    unit: Optional[str] = Field(None, max_length=20)
    date: Optional[str] = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class FoodLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    logged_date: str
    meal_type: str
    food_name: str
    food_key: Optional[str] = None
    servings: float
    quantity: Optional[float] = None
    unit: Optional[str] = None
    grams: float
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fibre_g: float
    is_estimated: bool
    confidence: str
    created_at: datetime
    updated_at: datetime


class NutritionTotals(BaseModel):
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fibre_g: float


class GoalProgress(BaseModel):
    calories_pct: float
    protein_pct: float
    carbs_pct: float
    fat_pct: float


class DailyLogOut(BaseModel):
    date: str
    entries: List[FoodLogOut]
    by_meal: Dict[str, List[FoodLogOut]]
    totals: NutritionTotals
    goals: Optional[GoalsOut] = None
    progress: GoalProgress


class DayAnalytics(BaseModel):
    date: str
    day_name: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fibre_g: float
    logged: bool
    goal_calories: Optional[int] = None
    calorie_progress_pct: float


class WeeklyAnalyticsOut(BaseModel):
    start_date: str
    end_date: str
    days: List[DayAnalytics]
    totals: NutritionTotals
    averages: NutritionTotals
    logged_days_count: int
    goals: Optional[GoalsOut] = None
    goal_comparison: Dict[str, Dict[str, float]]
