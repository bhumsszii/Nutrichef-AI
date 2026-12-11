from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

Sex = Literal["male", "female", "unspecified"]
ActivityLevel = Literal["sedentary", "light", "moderate", "active", "very_active"]
Goal = Literal["maintain", "weight_loss", "weight_gain", "healthy", "high_protein"]
DietType = Literal["vegetarian", "non_vegetarian", "vegan", "eggetarian"]


def _clean_list(values: list[str]) -> list[str]:
    seen, out = set(), []
    for v in values:
        v = v.strip().lower()[:40]
        if v and v not in seen:
            seen.add(v)
            out.append(v)
    return out[:20]


class PreferencesUpdate(BaseModel):
    """Every field optional: PATCH only changes what the client sends."""
    age: Optional[int] = Field(None, ge=13, le=100)
    sex: Optional[Sex] = None
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=20, le=400)
    activity_level: Optional[ActivityLevel] = None
    goal: Optional[Goal] = None
    diet_type: Optional[DietType] = None
    diet_filters: Optional[list[str]] = None
    allergies: Optional[list[str]] = None
    cuisines: Optional[list[str]] = None
    disliked_foods: Optional[list[str]] = None
    meals_per_day: Optional[int] = Field(None, ge=1, le=8)
    language: Optional[Literal["en", "hi"]] = None
    onboarding_completed: Optional[bool] = None

    @field_validator("diet_filters", "allergies", "cuisines", "disliked_foods")
    @classmethod
    def _clean(cls, v):
        return None if v is None else _clean_list(v)


class PreferencesOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    age: Optional[int]
    sex: Optional[str]
    height_cm: Optional[float]
    weight_kg: Optional[float]
    activity_level: Optional[str]
    goal: Optional[str]
    diet_type: Optional[str]
    diet_filters: list[str]
    allergies: list[str]
    cuisines: list[str]
    disliked_foods: list[str]
    meals_per_day: int
    language: str
    onboarding_completed: bool


class GoalsUpdate(BaseModel):
    calories: int = Field(ge=800, le=6000)
    protein_g: int = Field(ge=0, le=500)
    carbs_g: int = Field(ge=0, le=1000)
    fat_g: int = Field(ge=0, le=400)
    fibre_g: int = Field(ge=0, le=150)


class GoalsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    calories: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fibre_g: int
    is_custom: bool
    source: str


class UserUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=80)

    @field_validator("name")
    @classmethod
    def _strip(cls, v):
        return v.strip() or None if v is not None else None


class MeOut(BaseModel):
    id: int
    email: str
    name: Optional[str]
    role: str
    plan: str
    created_at: datetime
    preferences: Optional[PreferencesOut]
    goals: Optional[GoalsOut]
