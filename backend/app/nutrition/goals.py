"""Deterministic daily-target calculator (Mifflin-St Jeor). No AI involved by design:
the same inputs always give the same targets, which makes it testable and easy to explain.
These are general estimates, not medical advice."""
from dataclasses import dataclass
from typing import Optional

ACTIVITY_FACTORS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
    "very_active": 1.9,
}
GOAL_CALORIE_DELTA = {"maintain": 0, "weight_loss": -500, "weight_gain": 400, "healthy": 0, "high_protein": 0}
PROTEIN_G_PER_KG = {"maintain": 1.2, "weight_loss": 1.6, "weight_gain": 1.6, "healthy": 1.0, "high_protein": 2.0}
SEX_OFFSET = {"male": 5, "female": -161, "unspecified": -78}  # "unspecified" = average of the two
CALORIE_FLOOR = {"male": 1500, "female": 1200, "unspecified": 1200}


@dataclass(frozen=True)
class MacroTargets:
    calories: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fibre_g: int
    source: str  # "default" | "calculated"


DEFAULT_TARGETS = MacroTargets(2000, 75, 275, 65, 28, "default")


def calculate_targets(
    age: Optional[int],
    sex: Optional[str],
    height_cm: Optional[float],
    weight_kg: Optional[float],
    activity_level: Optional[str],
    goal: Optional[str],
) -> MacroTargets:
    if not (age and height_cm and weight_kg):
        return DEFAULT_TARGETS

    sex = sex if sex in SEX_OFFSET else "unspecified"
    activity = ACTIVITY_FACTORS.get(activity_level or "", ACTIVITY_FACTORS["light"])
    goal = goal if goal in GOAL_CALORIE_DELTA else "maintain"

    bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + SEX_OFFSET[sex]
    calories = max(bmr * activity + GOAL_CALORIE_DELTA[goal], CALORIE_FLOOR[sex])
    calories = int(round(calories / 10.0) * 10)

    protein = min(weight_kg * PROTEIN_G_PER_KG[goal], 0.35 * calories / 4)  # never above 35% of energy
    fat = 0.25 * calories / 9
    carbs = (calories - protein * 4 - fat * 9) / 4
    fibre = 14 * calories / 1000

    return MacroTargets(
        calories=calories,
        protein_g=int(round(protein)),
        carbs_g=int(round(carbs)),
        fat_g=int(round(fat)),
        fibre_g=int(round(fibre)),
        source="calculated",
    )
