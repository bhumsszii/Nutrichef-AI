from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.grocery_list import (
    AddGroceryItem,
    GroceryListOut,
    UpdateGroceryItem,
)
from app.services import meal_plan_service

router = APIRouter(prefix="/groceries", tags=["groceries"])


def _to_out(glist) -> GroceryListOut:
    items = glist.items or []
    completed = sum(1 for x in items if x.get("checked", False))
    return GroceryListOut(
        id=glist.id,
        title=glist.title,
        meal_plan_id=glist.meal_plan_id,
        items=items,
        total_items=len(items),
        completed_items=completed,
        updated_at=glist.updated_at,
    )


@router.get("", response_model=GroceryListOut)
def get_grocery_list(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve the user's active grocery checklist."""
    glist = meal_plan_service.get_or_create_grocery_list(db, user)
    return _to_out(glist)


@router.patch("/items/{item_id}", response_model=GroceryListOut)
def update_item(
    item_id: str,
    body: UpdateGroceryItem,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Toggle checked status or edit quantity of a grocery item."""
    glist = meal_plan_service.update_grocery_item(db, user, item_id, body)
    return _to_out(glist)


@router.post("/items", response_model=GroceryListOut)
def add_item(
    body: AddGroceryItem,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a custom grocery item to the checklist."""
    glist = meal_plan_service.add_grocery_item(db, user, body)
    return _to_out(glist)


@router.post("/clear-completed", response_model=GroceryListOut)
def clear_completed(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove all checked-off items from the grocery list."""
    glist = meal_plan_service.clear_completed_groceries(db, user)
    return _to_out(glist)
