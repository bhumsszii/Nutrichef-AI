from sqlalchemy.orm import Session

from app.models import NutritionGoal, User
from app.nutrition.goals import calculate_targets
from app.schemas.user import GoalsOut, GoalsUpdate, MeOut, PreferencesOut, PreferencesUpdate, UserUpdate


def build_me(user: User) -> MeOut:
    return MeOut(
        id=user.id,
        email=user.email,
        name=user.name,
        role=user.role,
        plan=user.subscription.plan if user.subscription else "free",
        created_at=user.created_at,
        preferences=PreferencesOut.model_validate(user.preferences) if user.preferences else None,
        goals=GoalsOut.model_validate(user.goals) if user.goals else None,
    )


def update_profile(db: Session, user: User, data: UserUpdate) -> User:
    if "name" in data.model_fields_set:
        user.name = data.name
    db.commit()
    return user


def _apply_calculated_goals(user: User) -> None:
    p, g = user.preferences, user.goals
    t = calculate_targets(p.age, p.sex, p.height_cm, p.weight_kg, p.activity_level, p.goal)
    g.calories, g.protein_g, g.carbs_g, g.fat_g, g.fibre_g = t.calories, t.protein_g, t.carbs_g, t.fat_g, t.fibre_g
    g.source, g.is_custom = t.source, False


def update_preferences(db: Session, user: User, data: PreferencesUpdate) -> User:
    prefs = user.preferences
    # exclude_unset: only fields the client actually sent. An explicit null clears an optional field.
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is None and field in ("diet_filters", "allergies", "cuisines", "disliked_foods"):
            value = []
        if value is None and field in ("meals_per_day", "language", "onboarding_completed"):
            continue
        setattr(prefs, field, value)
    if not user.goals.is_custom:
        _apply_calculated_goals(user)
    db.commit()
    return user


def set_custom_goals(db: Session, user: User, data: GoalsUpdate) -> NutritionGoal:
    g = user.goals
    g.calories, g.protein_g, g.carbs_g, g.fat_g, g.fibre_g = (
        data.calories, data.protein_g, data.carbs_g, data.fat_g, data.fibre_g,
    )
    g.is_custom, g.source = True, "custom"
    db.commit()
    return g


def reset_goals_to_calculated(db: Session, user: User) -> NutritionGoal:
    _apply_calculated_goals(user)
    db.commit()
    return user.goals


def delete_account(db: Session, user: User) -> None:
    db.delete(user)  # cascades to preferences, goals, subscription, reset tokens
    db.commit()
