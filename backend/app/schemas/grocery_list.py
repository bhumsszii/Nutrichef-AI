from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class GroceryItem(BaseModel):
    id: str
    name: str
    quantity: float
    unit: str
    category: str  # Produce, Dairy, Grains, Spices, Protein, Other
    checked: bool = False


class GroceryListOut(BaseModel):
    id: int
    title: str
    meal_plan_id: Optional[int] = None
    items: List[GroceryItem]
    total_items: int
    completed_items: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UpdateGroceryItem(BaseModel):
    checked: Optional[bool] = None
    quantity: Optional[float] = None


class AddGroceryItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    quantity: float = Field(1.0, gt=0)
    unit: str = Field("item", max_length=30)
    category: Optional[str] = "Other"
