import re
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.models.food_log import FoodLog
from app.models.user import NutritionGoal, User
from app.nutrition.engine import resolve_food
from app.nutrition.foods import Food
from app.nutrition.units import normalize_unit, to_grams
from app.schemas.food_log import (
    DailyLogOut,
    DayAnalytics,
    FoodLogCreate,
    FoodLogOut,
    FoodLogUpdate,
    GoalProgress,
    NutritionTotals,
    WeeklyAnalyticsOut,
)
from app.schemas.user import GoalsOut, GoalsUpdate
from app.utils.errors import AppError


def today_date_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def calc_progress_pct(actual: float, goal: Optional[int]) -> float:
    if not goal or goal <= 0:
        return 0.0
    return round((float(actual) / float(goal)) * 100.0, 1)


_QUANTITY_PREFIX_RE = re.compile(
    r"^\s*(\d+(?:\.\d+)?|\d+/\d+)?\s*"
    r"(cups?|bowls?|katoris?|plates?|servings?|pieces?|pcs?|nos?|slices?|g|gms?|grams?|kg|kgs?|ml|l|litres?|liters?|tbsp|tablespoons?|tsp|teaspoons?)?\s*"
    r"(?:of\s+)?(.*)$",
    re.IGNORECASE,
)


def _parse_fraction_or_float(val: str) -> Optional[float]:
    if not val:
        return None
    val = val.strip()
    if "/" in val:
        parts = val.split("/", 1)
        try:
            num = float(parts[0])
            den = float(parts[1])
            return num / den if den != 0 else None
        except ValueError:
            return None
    try:
        return float(val)
    except ValueError:
        return None


def parse_food_input(
    raw_name: str,
    servings: Optional[float] = None,
    quantity: Optional[float] = None,
    unit: Optional[str] = None,
) -> Tuple[Food, float, Optional[str], float, float]:
    """Resolves a food description to:
    (matched_food, effective_quantity, effective_unit, effective_servings, grams)
    Raises AppError(400, "food_not_recognized", ...) if food cannot be identified confidently.
    """
    clean_name = (raw_name or "").strip()
    if not clean_name:
        raise AppError(400, "food_not_recognized", "Food description cannot be empty.")

    extracted_qty = None
    extracted_unit = None
    food_term = clean_name

    # Check natural language prefix: e.g. "2 rotis", "1 bowl dal", "100g paneer"
    match = _QUANTITY_PREFIX_RE.match(clean_name)
    if match:
        raw_qty, raw_u, rest = match.groups()
        if raw_qty or raw_u:
            parsed_q = _parse_fraction_or_float(raw_qty) if raw_qty else None
            if rest and rest.strip():
                extracted_qty = parsed_q
                extracted_unit = raw_u
                food_term = rest.strip()

    # Match food in nutrition database
    food = resolve_food(food_term)
    if not food and food_term != clean_name:
        # Fallback: try matching full description directly
        food = resolve_food(clean_name)

    if not food:
        raise AppError(
            400,
            "food_not_recognized",
            f"Could not recognize '{clean_name}'. Please specify a recognized food such as roti, dal, rice, paneer, idli, dosa, upma, or fruits/vegetables.",
        )

    # Determine final quantity and unit
    eff_unit = unit or extracted_unit or food.prefer
    eff_unit_norm = normalize_unit(eff_unit) or (food.prefer if food else "piece")

    if quantity is not None and quantity > 0:
        eff_qty = float(quantity)
    elif extracted_qty is not None and extracted_qty > 0:
        eff_qty = float(extracted_qty)
    elif servings is not None and servings > 0:
        eff_qty = float(servings)
    else:
        eff_qty = 1.0

    if servings is not None and servings > 0:
        eff_servings = float(servings)
    elif extracted_qty is not None and extracted_qty > 0:
        eff_servings = float(extracted_qty)
    else:
        eff_servings = eff_qty

    grams, method = to_grams(food, eff_qty, eff_unit_norm)
    if grams <= 0:
        grams = (food.g_per_piece or food.g_per_cup or 100.0) * eff_qty

    return food, eff_qty, eff_unit_norm, eff_servings, grams


def calculate_macros(food: Food, grams: float) -> Tuple[float, float, float, float, float]:
    f = grams / 100.0
    calories = round(food.kcal * f, 1)
    protein_g = round(food.protein * f, 1)
    carbs_g = round(food.carbs * f, 1)
    fat_g = round(food.fat * f, 1)
    fibre_g = round(food.fibre * f, 1)
    return calories, protein_g, carbs_g, fat_g, fibre_g


def create_food_log(db: Session, user: User, data: FoodLogCreate) -> FoodLog:
    food, qty, unit, servings, grams = parse_food_input(
        data.food_name, servings=data.servings, quantity=data.quantity, unit=data.unit
    )
    calories, protein_g, carbs_g, fat_g, fibre_g = calculate_macros(food, grams)

    logged_date = data.date or today_date_str()

    log_entry = FoodLog(
        user_id=user.id,
        logged_date=logged_date,
        meal_type=data.meal_type,
        food_name=data.food_name.strip(),
        food_key=food.key,
        servings=round(servings, 2),
        quantity=round(qty, 2),
        unit=unit,
        grams=round(grams, 1),
        calories=calories,
        protein_g=protein_g,
        carbs_g=carbs_g,
        fat_g=fat_g,
        fibre_g=fibre_g,
        is_estimated=True,
        confidence="good",
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry


def get_daily_food_logs(db: Session, user: User, date_str: Optional[str] = None) -> DailyLogOut:
    target_date = date_str or today_date_str()
    entries = (
        db.query(FoodLog)
        .filter(FoodLog.user_id == user.id, FoodLog.logged_date == target_date)
        .order_by(FoodLog.created_at.asc())
        .all()
    )

    by_meal: Dict[str, List[FoodLogOut]] = {
        "breakfast": [],
        "lunch": [],
        "dinner": [],
        "snack": [],
    }

    tot_cal = 0.0
    tot_p = 0.0
    tot_c = 0.0
    tot_f = 0.0
    tot_fib = 0.0

    out_entries = []
    for entry in entries:
        out = FoodLogOut.model_validate(entry)
        out_entries.append(out)
        if entry.meal_type in by_meal:
            by_meal[entry.meal_type].append(out)
        else:
            by_meal.setdefault(entry.meal_type, []).append(out)

        tot_cal += entry.calories
        tot_p += entry.protein_g
        tot_c += entry.carbs_g
        tot_f += entry.fat_g
        tot_fib += entry.fibre_g

    totals = NutritionTotals(
        calories=round(tot_cal, 1),
        protein_g=round(tot_p, 1),
        carbs_g=round(tot_c, 1),
        fat_g=round(tot_f, 1),
        fibre_g=round(tot_fib, 1),
    )

    goals = user.goals
    goals_out = GoalsOut.model_validate(goals) if goals else None

    progress = GoalProgress(
        calories_pct=calc_progress_pct(totals.calories, goals.calories if goals else None),
        protein_pct=calc_progress_pct(totals.protein_g, goals.protein_g if goals else None),
        carbs_pct=calc_progress_pct(totals.carbs_g, goals.carbs_g if goals else None),
        fat_pct=calc_progress_pct(totals.fat_g, goals.fat_g if goals else None),
    )

    return DailyLogOut(
        date=target_date,
        entries=out_entries,
        by_meal=by_meal,
        totals=totals,
        goals=goals_out,
        progress=progress,
    )


def update_food_log(db: Session, user: User, entry_id: int, data: FoodLogUpdate) -> FoodLog:
    entry = db.query(FoodLog).filter(FoodLog.id == entry_id, FoodLog.user_id == user.id).first()
    if not entry:
        raise AppError(404, "food_log_not_found", "Food log entry not found.")

    needs_recalc = any(
        x is not None for x in (data.food_name, data.servings, data.quantity, data.unit)
    )

    if data.meal_type is not None:
        entry.meal_type = data.meal_type
    if data.date is not None:
        entry.logged_date = data.date

    if needs_recalc:
        new_name = data.food_name if data.food_name is not None else entry.food_name
        new_servings = data.servings if data.servings is not None else (None if data.food_name is not None else entry.servings)
        new_qty = data.quantity if data.quantity is not None else (None if data.food_name is not None else entry.quantity)
        new_unit = data.unit if data.unit is not None else (None if data.food_name is not None else entry.unit)

        food, qty, unit, servings, grams = parse_food_input(
            new_name, servings=new_servings, quantity=new_qty, unit=new_unit
        )
        calories, protein_g, carbs_g, fat_g, fibre_g = calculate_macros(food, grams)

        entry.food_name = new_name.strip()
        entry.food_key = food.key
        entry.servings = round(servings, 2)
        entry.quantity = round(qty, 2)
        entry.unit = unit
        entry.grams = round(grams, 1)
        entry.calories = calories
        entry.protein_g = protein_g
        entry.carbs_g = carbs_g
        entry.fat_g = fat_g
        entry.fibre_g = fibre_g

    db.commit()
    db.refresh(entry)
    return entry


def delete_food_log(db: Session, user: User, entry_id: int) -> None:
    entry = db.query(FoodLog).filter(FoodLog.id == entry_id, FoodLog.user_id == user.id).first()
    if not entry:
        raise AppError(404, "food_log_not_found", "Food log entry not found.")
    db.delete(entry)
    db.commit()


def get_weekly_analytics(
    db: Session, user: User, end_date_str: Optional[str] = None
) -> WeeklyAnalyticsOut:
    end_date_str = end_date_str or today_date_str()
    try:
        end_dt = datetime.strptime(end_date_str, "%Y-%m-%d")
    except ValueError:
        raise AppError(422, "validation_error", "Invalid date format. Expected YYYY-MM-DD.")

    start_dt = end_dt - timedelta(days=6)
    start_date_str = start_dt.strftime("%Y-%m-%d")

    dates = [(start_dt + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7)]

    entries = (
        db.query(FoodLog)
        .filter(FoodLog.user_id == user.id, FoodLog.logged_date.in_(dates))
        .all()
    )

    day_entries_map: Dict[str, List[FoodLog]] = {d: [] for d in dates}
    for e in entries:
        if e.logged_date in day_entries_map:
            day_entries_map[e.logged_date].append(e)

    days_analytics: List[DayAnalytics] = []
    tot_cal = 0.0
    tot_p = 0.0
    tot_c = 0.0
    tot_f = 0.0
    tot_fib = 0.0
    logged_days_count = 0

    goals = user.goals
    goal_cal = goals.calories if goals else None

    for d in dates:
        d_entries = day_entries_map[d]
        d_obj = datetime.strptime(d, "%Y-%m-%d")
        day_name = d_obj.strftime("%a")

        if d_entries:
            logged_days_count += 1
            c = sum(x.calories for x in d_entries)
            p = sum(x.protein_g for x in d_entries)
            cb = sum(x.carbs_g for x in d_entries)
            f = sum(x.fat_g for x in d_entries)
            fib = sum(x.fibre_g for x in d_entries)
            logged = True
        else:
            c, p, cb, f, fib = 0.0, 0.0, 0.0, 0.0, 0.0
            logged = False

        tot_cal += c
        tot_p += p
        tot_c += cb
        tot_f += f
        tot_fib += fib

        pct = calc_progress_pct(c, goal_cal)

        days_analytics.append(
            DayAnalytics(
                date=d,
                day_name=day_name,
                calories=round(c, 1),
                protein_g=round(p, 1),
                carbs_g=round(cb, 1),
                fat_g=round(f, 1),
                fibre_g=round(fib, 1),
                logged=logged,
                goal_calories=goal_cal,
                calorie_progress_pct=pct,
            )
        )

    totals = NutritionTotals(
        calories=round(tot_cal, 1),
        protein_g=round(tot_p, 1),
        carbs_g=round(tot_c, 1),
        fat_g=round(tot_f, 1),
        fibre_g=round(tot_fib, 1),
    )

    averages = NutritionTotals(
        calories=round(tot_cal / 7.0, 1),
        protein_g=round(tot_p / 7.0, 1),
        carbs_g=round(tot_c / 7.0, 1),
        fat_g=round(tot_f / 7.0, 1),
        fibre_g=round(tot_fib / 7.0, 1),
    )

    goal_comparison = {
        "calories": {
            "actual_avg": averages.calories,
            "target": float(goals.calories) if goals else 0.0,
            "pct": calc_progress_pct(averages.calories, goals.calories if goals else None),
        },
        "protein_g": {
            "actual_avg": averages.protein_g,
            "target": float(goals.protein_g) if goals else 0.0,
            "pct": calc_progress_pct(averages.protein_g, goals.protein_g if goals else None),
        },
        "carbs_g": {
            "actual_avg": averages.carbs_g,
            "target": float(goals.carbs_g) if goals else 0.0,
            "pct": calc_progress_pct(averages.carbs_g, goals.carbs_g if goals else None),
        },
        "fat_g": {
            "actual_avg": averages.fat_g,
            "target": float(goals.fat_g) if goals else 0.0,
            "pct": calc_progress_pct(averages.fat_g, goals.fat_g if goals else None),
        },
    }

    return WeeklyAnalyticsOut(
        start_date=start_date_str,
        end_date=end_date_str,
        days=days_analytics,
        totals=totals,
        averages=averages,
        logged_days_count=logged_days_count,
        goals=GoalsOut.model_validate(goals) if goals else None,
        goal_comparison=goal_comparison,
    )


def update_nutrition_goals(db: Session, user: User, data: GoalsUpdate) -> NutritionGoal:
    g = user.goals
    if not g:
        g = NutritionGoal(user_id=user.id)
        db.add(g)
    g.calories = data.calories
    g.protein_g = data.protein_g
    g.carbs_g = data.carbs_g
    g.fat_g = data.fat_g
    g.fibre_g = data.fibre_g
    g.is_custom = True
    g.source = "custom"
    db.commit()
    db.refresh(g)
    return g
