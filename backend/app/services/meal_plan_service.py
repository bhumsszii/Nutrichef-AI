import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from app.models.grocery_list import GroceryList
from app.models.meal_plan import MealPlan
from app.models.user import User
from app.schemas.food_log import FoodLogCreate, MealType
from app.schemas.grocery_list import AddGroceryItem, UpdateGroceryItem
from app.schemas.meal_plan import LogPlannedMealRequest, MealPlanCreate, SwapMealRequest
from app.services import food_log_service
from app.utils.errors import AppError

# Curated Indian meal catalog for balanced macro planning
MEAL_CATALOG: Dict[MealType, List[Dict[str, Any]]] = {
    "breakfast": [
        {
            "dish_name": "Poha with Peanuts & Peas",
            "calories": 360.0,
            "protein_g": 9.5,
            "carbs_g": 58.0,
            "fat_g": 10.0,
            "ingredients": [
                {"name": "Poha", "quantity": 100.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Peanuts", "quantity": 15.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Green Peas", "quantity": 30.0, "unit": "g", "category": "Produce"},
                {"name": "Onion", "quantity": 1.0, "unit": "piece", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Idli with Sambar & Coconut Chutney",
            "calories": 320.0,
            "protein_g": 11.0,
            "carbs_g": 56.0,
            "fat_g": 5.5,
            "ingredients": [
                {"name": "Idli", "quantity": 3.0, "unit": "piece", "category": "Pantry & Grains"},
                {"name": "Toor Dal", "quantity": 50.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Mixed Vegetables", "quantity": 60.0, "unit": "g", "category": "Produce"},
                {"name": "Fresh Coconut", "quantity": 20.0, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Moong Dal Chilla with Mint Chutney",
            "calories": 340.0,
            "protein_g": 18.0,
            "carbs_g": 45.0,
            "fat_g": 8.0,
            "ingredients": [
                {"name": "Yellow Moong Dal", "quantity": 80.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Paneer", "quantity": 40.0, "unit": "g", "category": "Dairy"},
                {"name": "Mint & Coriander", "quantity": 1.0, "unit": "bunch", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Vegetable Upma with Filter Coffee",
            "calories": 330.0,
            "protein_g": 8.0,
            "carbs_g": 52.0,
            "fat_g": 9.0,
            "ingredients": [
                {"name": "Sooji / Rava", "quantity": 80.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Carrot & Beans", "quantity": 50.0, "unit": "g", "category": "Produce"},
                {"name": "Mustard Seeds", "quantity": 5.0, "unit": "g", "category": "Spices"},
            ],
        },
    ],
    "lunch": [
        {
            "dish_name": "2 Rotis with Dal Tadka & Bhindi Masala",
            "calories": 520.0,
            "protein_g": 20.0,
            "carbs_g": 78.0,
            "fat_g": 14.0,
            "ingredients": [
                {"name": "Whole Wheat Flour", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Toor Dal", "quantity": 60.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Bhindi / Okra", "quantity": 150.0, "unit": "g", "category": "Produce"},
                {"name": "Tomatoes & Onion", "quantity": 2.0, "unit": "piece", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Rajma Chawal with Cucumber Salad",
            "calories": 550.0,
            "protein_g": 22.0,
            "carbs_g": 88.0,
            "fat_g": 10.0,
            "ingredients": [
                {"name": "Kidney Beans / Rajma", "quantity": 80.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Basmati Rice", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Cucumber", "quantity": 1.0, "unit": "piece", "category": "Produce"},
                {"name": "Ginger Garlic Paste", "quantity": 20.0, "unit": "g", "category": "Spices"},
            ],
        },
        {
            "dish_name": "Paneer Bhurji with 2 Phulkas & Curd",
            "calories": 580.0,
            "protein_g": 28.0,
            "carbs_g": 55.0,
            "fat_g": 24.0,
            "ingredients": [
                {"name": "Paneer", "quantity": 120.0, "unit": "g", "category": "Dairy"},
                {"name": "Whole Wheat Flour", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Plain Curd / Dahi", "quantity": 100.0, "unit": "g", "category": "Dairy"},
                {"name": "Capsicum & Onion", "quantity": 100.0, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Chole with Brown Rice & Kachumber",
            "calories": 540.0,
            "protein_g": 21.0,
            "carbs_g": 82.0,
            "fat_g": 12.0,
            "ingredients": [
                {"name": "Chickpeas / Chana", "quantity": 80.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Brown Rice", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Chole Masala", "quantity": 10.0, "unit": "g", "category": "Spices"},
                {"name": "Tomato & Lemon", "quantity": 2.0, "unit": "piece", "category": "Produce"},
            ],
        },
    ],
    "snack": [
        {
            "dish_name": "Roasted Makhana with Green Tea",
            "calories": 140.0,
            "protein_g": 4.5,
            "carbs_g": 24.0,
            "fat_g": 2.5,
            "ingredients": [
                {"name": "Foxnuts / Makhana", "quantity": 35.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Ghee", "quantity": 5.0, "unit": "g", "category": "Dairy"},
                {"name": "Chaat Masala", "quantity": 3.0, "unit": "g", "category": "Spices"},
            ],
        },
        {
            "dish_name": "Sprouted Moong Salad with Lemon",
            "calories": 160.0,
            "protein_g": 10.0,
            "carbs_g": 26.0,
            "fat_g": 1.5,
            "ingredients": [
                {"name": "Sprouted Moong", "quantity": 100.0, "unit": "g", "category": "Produce"},
                {"name": "Tomato & Coriander", "quantity": 50.0, "unit": "g", "category": "Produce"},
                {"name": "Lemon", "quantity": 1.0, "unit": "piece", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Greek Yogurt with Mixed Nuts & Honey",
            "calories": 190.0,
            "protein_g": 12.0,
            "carbs_g": 18.0,
            "fat_g": 7.5,
            "ingredients": [
                {"name": "Greek Yogurt", "quantity": 120.0, "unit": "g", "category": "Dairy"},
                {"name": "Almonds & Walnuts", "quantity": 15.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Honey", "quantity": 10.0, "unit": "g", "category": "Pantry & Grains"},
            ],
        },
    ],
    "dinner": [
        {
            "dish_name": "Palak Paneer with 2 Multigrain Rotis",
            "calories": 480.0,
            "protein_g": 24.0,
            "carbs_g": 52.0,
            "fat_g": 19.0,
            "ingredients": [
                {"name": "Spinach / Palak", "quantity": 200.0, "unit": "g", "category": "Produce"},
                {"name": "Paneer", "quantity": 100.0, "unit": "g", "category": "Dairy"},
                {"name": "Multigrain Flour", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Garlic & Green Chilli", "quantity": 15.0, "unit": "g", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Dal Palak with Steamed Rice & Salad",
            "calories": 460.0,
            "protein_g": 19.0,
            "carbs_g": 74.0,
            "fat_g": 9.0,
            "ingredients": [
                {"name": "Yellow Moong Dal", "quantity": 60.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Spinach / Palak", "quantity": 150.0, "unit": "g", "category": "Produce"},
                {"name": "Basmati Rice", "quantity": 60.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Tomato", "quantity": 1.0, "unit": "piece", "category": "Produce"},
            ],
        },
        {
            "dish_name": "Vegetable Khichdi with Dahi & Papad",
            "calories": 430.0,
            "protein_g": 16.0,
            "carbs_g": 68.0,
            "fat_g": 10.0,
            "ingredients": [
                {"name": "Rice & Moong Dal Mix", "quantity": 80.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Carrots & Beans", "quantity": 60.0, "unit": "g", "category": "Produce"},
                {"name": "Plain Curd / Dahi", "quantity": 100.0, "unit": "g", "category": "Dairy"},
                {"name": "Cumin Seeds & Ghee", "quantity": 10.0, "unit": "g", "category": "Dairy"},
            ],
        },
        {
            "dish_name": "Soya Chunks Curry with 2 Phulkas",
            "calories": 470.0,
            "protein_g": 32.0,
            "carbs_g": 54.0,
            "fat_g": 11.0,
            "ingredients": [
                {"name": "Soya Chunks", "quantity": 50.0, "unit": "g", "category": "Protein"},
                {"name": "Whole Wheat Flour", "quantity": 70.0, "unit": "g", "category": "Pantry & Grains"},
                {"name": "Onion & Tomato Gravy", "quantity": 150.0, "unit": "g", "category": "Produce"},
            ],
        },
    ],
}


def _consolidate_grocery_items(days: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Consolidates ingredients across all planned days into a grocery list grouped by category."""
    item_map: Dict[str, Dict[str, Any]] = {}

    for d in days:
        for m in d.get("meals", []):
            for ing in m.get("ingredients", []):
                name = ing.get("name", "").strip()
                if not name:
                    continue
                key = (name.lower(), ing.get("unit", "g"))
                qty = float(ing.get("quantity", 1.0))
                cat = ing.get("category", "Produce")

                if key not in item_map:
                    item_map[key] = {
                        "id": str(uuid.uuid4())[:8],
                        "name": name,
                        "quantity": qty,
                        "unit": ing.get("unit", "g"),
                        "category": cat,
                        "checked": False,
                    }
                else:
                    item_map[key]["quantity"] = round(item_map[key]["quantity"] + qty, 1)

    return sorted(list(item_map.values()), key=lambda x: (x["category"], x["name"]))


def generate_meal_plan(db: Session, user: User, req: MealPlanCreate) -> MealPlan:
    # Resolve targets from user goals or defaults
    goals = user.goals
    target_cal = req.target_calories or (goals.calories if goals else 2000.0)
    target_p = req.target_protein_g or (goals.protein_g if goals else 75.0)
    target_c = goals.carbs_g if goals else 250.0
    target_f = goals.fat_g if goals else 65.0

    days_data = []
    meal_order: List[MealType] = ["breakfast", "lunch", "snack", "dinner"]

    for day_idx in range(req.duration_days):
        day_num = day_idx + 1
        day_meals = []
        day_cal, day_p, day_c, day_f = 0.0, 0.0, 0.0, 0.0

        for m_type in meal_order:
            options = MEAL_CATALOG[m_type]
            # Cycle through options so variety across days is guaranteed
            chosen = options[(day_idx) % len(options)]

            meal_id = f"day{day_num}_{m_type}"
            meal_dict = {
                "id": meal_id,
                "meal_type": m_type,
                "dish_name": chosen["dish_name"],
                "calories": chosen["calories"],
                "protein_g": chosen["protein_g"],
                "carbs_g": chosen["carbs_g"],
                "fat_g": chosen["fat_g"],
                "ingredients": chosen.get("ingredients", []),
                "logged": False,
            }
            day_meals.append(meal_dict)
            day_cal += chosen["calories"]
            day_p += chosen["protein_g"]
            day_c += chosen["carbs_g"]
            day_f += chosen["fat_g"]

        days_data.append(
            {
                "day_number": day_num,
                "day_name": f"Day {day_num}",
                "total_calories": round(day_cal, 1),
                "total_protein_g": round(day_p, 1),
                "total_carbs_g": round(day_c, 1),
                "total_fat_g": round(day_f, 1),
                "meals": day_meals,
            }
        )

    # Deactivate existing active meal plans
    existing = db.execute(select(MealPlan).where(MealPlan.user_id == user.id, MealPlan.is_active == True)).scalars().all()
    for ep in existing:
        ep.is_active = False

    plan = MealPlan(
        user_id=user.id,
        title=f"{req.duration_days}-Day Balanced Indian Plan",
        duration_days=req.duration_days,
        daily_calorie_target=target_cal,
        daily_protein_target=target_p,
        daily_carbs_target=target_c,
        daily_fat_target=target_f,
        days=days_data,
        is_active=True,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)

    # Automatically generate or update Grocery List for this plan
    grocery_items = _consolidate_grocery_items(days_data)
    existing_glists = db.execute(select(GroceryList).where(GroceryList.user_id == user.id).order_by(GroceryList.id.desc())).scalars().all()

    if existing_glists:
        existing_glist = existing_glists[0]
        for extra in existing_glists[1:]:
            db.delete(extra)
        existing_glist.meal_plan_id = plan.id
        existing_glist.title = f"Grocery List for {plan.title}"
        existing_glist.items = grocery_items
        flag_modified(existing_glist, "items")
    else:
        glist = GroceryList(
            user_id=user.id,
            meal_plan_id=plan.id,
            title=f"Grocery List for {plan.title}",
            items=grocery_items,
        )
        db.add(glist)

    db.commit()
    return plan


def get_active_meal_plan(db: Session, user: User) -> Optional[MealPlan]:
    plan = db.execute(select(MealPlan).where(MealPlan.user_id == user.id, MealPlan.is_active == True).order_by(MealPlan.id.desc())).scalars().first()
    if not plan:
        # Create a default 7-day plan if user has none
        plan = generate_meal_plan(db, user, MealPlanCreate(duration_days=7))
    return plan


def log_planned_meal(db: Session, user: User, req: LogPlannedMealRequest):
    plan = get_active_meal_plan(db, user)
    if not plan:
        raise AppError(404, "meal_plan_not_found", "No active meal plan found.")

    matched_meal = None
    days = list(plan.days)
    for d in days:
        if d.get("day_number") == req.day_number:
            for m in d.get("meals", []):
                if m.get("id") == req.meal_id:
                    matched_meal = m
                    m["logged"] = True
                    break

    if not matched_meal:
        raise AppError(404, "meal_not_found", "Meal was not found in the plan.")

    plan.days = days
    flag_modified(plan, "days")
    db.commit()

    # Log into FoodLog
    date = req.date or datetime.now().strftime("%Y-%m-%d")
    food_log_entry = food_log_service.create_food_log(
        db,
        user,
        FoodLogCreate(
            meal_type=matched_meal["meal_type"],
            food_name=matched_meal["dish_name"],
            servings=1.0,
            date=date,
        ),
    )
    return food_log_entry


def swap_planned_meal(db: Session, user: User, req: SwapMealRequest) -> MealPlan:
    plan = get_active_meal_plan(db, user)
    if not plan:
        raise AppError(404, "meal_plan_not_found", "No active meal plan found.")

    days = list(plan.days)
    swapped = False

    for d in days:
        if d.get("day_number") == req.day_number:
            for idx, m in enumerate(d.get("meals", [])):
                if m.get("id") == req.meal_id:
                    m_type: MealType = m["meal_type"]
                    options = MEAL_CATALOG[m_type]
                    # Find alternative
                    curr_name = m["dish_name"]
                    alt = next((opt for opt in options if opt["dish_name"] != curr_name), options[0])

                    d["meals"][idx] = {
                        "id": m["id"],
                        "meal_type": m_type,
                        "dish_name": alt["dish_name"],
                        "calories": alt["calories"],
                        "protein_g": alt["protein_g"],
                        "carbs_g": alt["carbs_g"],
                        "fat_g": alt["fat_g"],
                        "ingredients": alt.get("ingredients", []),
                        "logged": False,
                    }
                    swapped = True
                    break

            # Recalculate day totals
            tot_cal = sum(x["calories"] for x in d["meals"])
            tot_p = sum(x["protein_g"] for x in d["meals"])
            tot_c = sum(x["carbs_g"] for x in d["meals"])
            tot_f = sum(x["fat_g"] for x in d["meals"])
            d["total_calories"] = round(tot_cal, 1)
            d["total_protein_g"] = round(tot_p, 1)
            d["total_carbs_g"] = round(tot_c, 1)
            d["total_fat_g"] = round(tot_f, 1)

    if not swapped:
        raise AppError(404, "meal_not_found", "Meal not found in plan.")

    plan.days = days
    flag_modified(plan, "days")
    # Sync grocery list
    glist = db.execute(select(GroceryList).where(GroceryList.user_id == user.id).order_by(GroceryList.id.desc())).scalars().first()
    if glist:
        glist.items = _consolidate_grocery_items(days)
        flag_modified(glist, "items")

    db.commit()
    db.refresh(plan)
    return plan


# Grocery list operations
def get_or_create_grocery_list(db: Session, user: User) -> GroceryList:
    glist = db.execute(select(GroceryList).where(GroceryList.user_id == user.id).order_by(GroceryList.id.desc())).scalars().first()
    if not glist:
        # Check if plan exists
        plan = get_active_meal_plan(db, user)
        items = _consolidate_grocery_items(plan.days) if plan else []
        glist = GroceryList(
            user_id=user.id,
            meal_plan_id=plan.id if plan else None,
            title="Weekly Grocery List",
            items=items,
        )
        db.add(glist)
        db.commit()
        db.refresh(glist)
    return glist


def update_grocery_item(db: Session, user: User, item_id: str, patch: UpdateGroceryItem) -> GroceryList:
    glist = get_or_create_grocery_list(db, user)
    items = list(glist.items)
    found = False

    for item in items:
        if item.get("id") == item_id:
            if patch.checked is not None:
                item["checked"] = patch.checked
            if patch.quantity is not None:
                item["quantity"] = patch.quantity
            found = True
            break

    if not found:
        raise AppError(404, "item_not_found", "Grocery item not found.")

    glist.items = items
    flag_modified(glist, "items")
    db.commit()
    db.refresh(glist)
    return glist


def add_grocery_item(db: Session, user: User, item: AddGroceryItem) -> GroceryList:
    glist = get_or_create_grocery_list(db, user)
    items = list(glist.items)
    items.append(
        {
            "id": str(uuid.uuid4())[:8],
            "name": item.name.strip(),
            "quantity": item.quantity,
            "unit": item.unit,
            "category": item.category or "Other",
            "checked": False,
        }
    )
    glist.items = items
    flag_modified(glist, "items")
    db.commit()
    db.refresh(glist)
    return glist


def clear_completed_groceries(db: Session, user: User) -> GroceryList:
    glist = get_or_create_grocery_list(db, user)
    items = [x for x in glist.items if not x.get("checked", False)]
    glist.items = items
    flag_modified(glist, "items")
    db.commit()
    db.refresh(glist)
    return glist
