from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.food_log import MealType


class PlannedIngredient(BaseModel):
    name: str
    quantity: float
    unit: str
    food_key: Optional[str] = None


class PlannedMeal(BaseModel):
    id: str
    meal_type: MealType
    dish_name: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    ingredients: List[PlannedIngredient] = Field(default_factory=list)
    logged: bool = False


class PlannedDay(BaseModel):
    day_number: int
    day_name: str
    total_calories: float
    total_protein_g: float
    total_carbs_g: float
    total_fat_g: float
    meals: List[PlannedMeal]


class MealPlanCreate(BaseModel):
    duration_days: int = Field(7, ge=3, le=14)
    diet_type: Optional[str] = None
    target_calories: Optional[float] = None
    target_protein_g: Optional[float] = None
    cuisine_preference: Optional[str] = "Indian"


class MealPlanOut(BaseModel):
    id: int
    title: str
    duration_days: int
    daily_calorie_target: float
    daily_protein_target: float
    daily_carbs_target: float
    daily_fat_target: float
    days: List[PlannedDay]
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LogPlannedMealRequest(BaseModel):
    date: Optional[str] = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    day_number: int
    meal_id: str


class SwapMealRequest(BaseModel):
    day_number: int
    meal_id: str
