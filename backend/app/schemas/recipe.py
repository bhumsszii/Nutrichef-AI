import re
from datetime import datetime
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.schemas.user import DietType

Difficulty = Literal["Easy", "Medium", "Hard"]
CUISINES = ["Indian", "North Indian", "South Indian", "Gujarati", "Punjabi", "Chinese", "Italian", "Continental"]

# Letters (any script, incl. Devanagari), digits, spaces and a few punctuation marks. Blocks angle brackets,
# braces and newlines so user text cannot smuggle markup or structure into the AI prompt.
_NAME_RE = re.compile(r"^[\w\s\-'’().,&/]+$", re.UNICODE)


def _clean_name(v: str, max_len: int = 40) -> str:
    v = " ".join(v.split())
    if not v or len(v) > max_len or not _NAME_RE.match(v):
        raise ValueError(f"'{v[:20]}' isn't a valid ingredient name.")
    return v


class TargetsIn(BaseModel):
    calories: Optional[int] = Field(None, ge=100, le=3000)
    protein_g: Optional[int] = Field(None, ge=0, le=250)
    carbs_g: Optional[int] = Field(None, ge=0, le=500)
    fat_g: Optional[int] = Field(None, ge=0, le=200)


class RecipeContext(BaseModel):
    ingredients: List[str] = Field(min_length=1, max_length=15)
    servings: int = Field(2, ge=1, le=12)
    diet_type: Optional[DietType] = None
    cuisine: Optional[str] = None
    allergies: List[str] = Field(default_factory=list, max_length=10)
    targets: Optional[TargetsIn] = None

    @field_validator("ingredients")
    @classmethod
    def _ingredients(cls, v):
        seen, out = set(), []
        for item in v:
            name = _clean_name(item)
            if name.lower() not in seen:
                seen.add(name.lower())
                out.append(name)
        return out

    @field_validator("cuisine")
    @classmethod
    def _cuisine(cls, v):
        if v is None or v.lower() == "any":
            return None
        match = next((c for c in CUISINES if c.lower() == v.strip().lower()), None)
        if not match:
            raise ValueError("Unknown cuisine.")
        return match

    @field_validator("allergies")
    @classmethod
    def _allergies(cls, v):
        return [a for a in dict.fromkeys(x.strip().lower()[:30] for x in v) if a and a != "none"]


class SuggestionsRequest(RecipeContext):
    pass


class ComponentIn(BaseModel):
    name: str = Field(max_length=60)
    grams_per_serving: float = Field(gt=0, le=1000)

    @field_validator("name")
    @classmethod
    def _name(cls, v):
        return _clean_name(v, 60)


class SuggestionIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=300)
    cook_time_minutes: int = Field(30, ge=1, le=480)
    difficulty: Difficulty = "Easy"
    components: List[ComponentIn] = Field(min_length=1, max_length=12)

    @field_validator("name", "description")
    @classmethod
    def _text(cls, v):
        if re.search(r"[<>{}\[\]\n\r]", v):
            raise ValueError("Unsupported characters.")
        return v.strip()


class GenerateRequest(RecipeContext):
    suggestion: SuggestionIn


# ------------------------------------------------------------------ responses
class MacroValues(BaseModel):
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float


class ComponentOut(BaseModel):
    name: str
    grams_per_serving: float


class SuggestionOut(BaseModel):
    name: str
    description: str
    cook_time_minutes: int
    difficulty: str
    main_ingredients: List[str]
    components: List[ComponentOut]
    nutrition: MacroValues
    confidence: str


class SuggestionsResponse(BaseModel):
    suggestions: List[SuggestionOut]
    source: str                   # gemini | mock
    disclaimer: str


class NutritionValues(MacroValues):
    fibre_g: float
    sugar_g: float
    sodium_mg: float


class NutritionBlock(BaseModel):
    per_serving: NutritionValues
    total: NutritionValues
    confidence: str               # good | fair | low
    label: str
    notes: List[str]
    coverage_pct: int
    is_estimate: bool = True


class IngredientOut(BaseModel):
    name: str
    display: str
    grams: float
    source: str                   # database | ai_estimate | unmatched
    note: Optional[str] = None


class TargetCompare(BaseModel):
    target: float
    actual: float


class RecipeOut(BaseModel):
    id: int
    title: str
    description: str
    servings: int
    base_servings: int
    prep_minutes: int
    cook_minutes: int
    difficulty: str
    cuisine: Optional[str]
    diet_type: Optional[str]
    ingredients: List[IngredientOut]
    steps: List[str]
    tips: List[str]
    substitutions: List[str]
    nutrition: NutritionBlock
    target: Optional[Dict[str, TargetCompare]] = None
    is_favorite: bool
    source: str
    safety_note: str
    created_at: datetime


class RecipeSummary(BaseModel):
    id: int
    title: str
    description: str
    difficulty: str
    total_minutes: int
    servings: int
    calories: float
    protein_g: float
    source: str
    saved_at: datetime


class FavouriteStatus(BaseModel):
    recipe_id: int
    is_favorite: bool
