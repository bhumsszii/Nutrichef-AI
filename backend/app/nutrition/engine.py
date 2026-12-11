"""Deterministic nutrition engine (stdlib only).

The LLM only proposes ingredient NAMES + QUANTITIES. Everything numeric about nutrition is computed
here from the food table, so the same recipe always yields the same numbers.
"""
import difflib
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from app.nutrition.foods import FOODS, FOOD_BY_KEY, Food
from app.nutrition.units import to_grams

# ------------------------------------------------------------------ name resolution
_STOPWORDS = {
    "fresh", "chopped", "sliced", "diced", "grated", "boiled", "raw", "dry", "dried", "finely", "roughly",
    "large", "small", "medium", "big", "ripe", "whole", "crushed", "minced", "a", "the", "some", "of", "and",
    "cubes", "cubed", "pieces", "piece", "leaves", "frozen", "organic", "fine", "thin", "thick", "pureed",
}
_NO_CONTAINMENT = (
    "almond milk", "soy milk", "soya milk", "oat milk", "cashew milk", "rice milk", "almond butter", "cashew butter",
    "coconut butter", "cocoa butter", "butter bean", "egg noodle", "rice noodle", "rice paper",
)

_INDEX: Dict[str, Food] = {}
for _food in FOODS:
    for _a in (_food.key.replace("_", " "), _food.name.lower(), *_food.aliases):
        _INDEX.setdefault(_a.lower(), _food)
_ALIASES_BY_LEN = sorted(_INDEX, key=len, reverse=True)


def normalize_name(name: str) -> str:
    s = re.sub(r"\(.*?\)", " ", (name or "").lower())
    s = re.sub(r"[^\w\s'-]", " ", s, flags=re.UNICODE).replace("_", " ")
    words = [w for w in s.split() if w not in _STOPWORDS]
    return " ".join(words).strip()


def _singular(n: str) -> str:
    if n.endswith("ies") and len(n) > 4:
        return n[:-3] + "y"
    if n.endswith("oes") and len(n) > 4:
        return n[:-2]
    if n.endswith("s") and not n.endswith("ss") and len(n) > 3:
        return n[:-1]
    return n


def food_by_key(key: Optional[str]) -> Optional[Food]:
    return FOOD_BY_KEY.get(key) if key else None


def resolve_food(name: str) -> Optional[Food]:
    n = normalize_name(name)
    if not n:
        return None
    if n in _INDEX:
        return _INDEX[n]
    s = _singular(n)
    if s in _INDEX:
        return _INDEX[s]
    if any(p in n for p in _NO_CONTAINMENT):
        return None  # e.g. "almond milk" must never become dairy "milk"
    for alias in _ALIASES_BY_LEN:  # longest alias first, whole-word containment
        if len(alias) >= 3 and re.search(rf"(?<![a-z]){re.escape(alias)}(?:s|es)?(?![a-z])", n):
            return _INDEX[alias]
    close = difflib.get_close_matches(s, _INDEX.keys(), n=1, cutoff=0.88)
    return _INDEX[close[0]] if close else None


# ------------------------------------------------------------------ nutrition values
@dataclass
class Nutrition:
    calories: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    fibre_g: float = 0.0
    sugar_g: float = 0.0
    sodium_mg: float = 0.0

    def __add__(self, o: "Nutrition") -> "Nutrition":
        return Nutrition(*(a + b for a, b in zip(self._t(), o._t())))

    def _t(self):
        return (self.calories, self.protein_g, self.carbs_g, self.fat_g, self.fibre_g, self.sugar_g, self.sodium_mg)

    def scaled(self, f: float) -> "Nutrition":
        return Nutrition(*(v * f for v in self._t()))

    def rounded(self) -> dict:
        return {"calories": int(round(self.calories)), "protein_g": round(self.protein_g, 1),
                "carbs_g": round(self.carbs_g, 1), "fat_g": round(self.fat_g, 1),
                "fibre_g": round(self.fibre_g, 1), "sugar_g": round(self.sugar_g, 1),
                "sodium_mg": int(round(self.sodium_mg))}


_EST_LIMITS = {"calories": 900, "protein": 100, "carbs": 100, "fat": 100, "fibre": 100}


def _clean_estimate(est) -> Optional[dict]:
    """Accept an LLM-provided per-100g estimate only if it is plausible."""
    if not isinstance(est, dict):
        return None
    out = {}
    for k, limit in _EST_LIMITS.items():
        v = est.get(k)
        if v is None and k == "fibre":
            v = 0
        try:
            v = float(v)
        except (TypeError, ValueError):
            return None
        if not 0 <= v <= limit:
            return None
        out[k] = v
    if out["protein"] + out["carbs"] + out["fat"] > 105:
        return None
    return out


@dataclass
class ResolvedIngredient:
    name: str
    grams: float
    food: Optional[Food]
    method: str                      # weight | food_specific | assumed
    preferred_unit: Optional[str] = None
    est_per_100g: Optional[dict] = None

    @property
    def source(self) -> str:
        if self.food:
            return "database"
        return "ai_estimate" if self.est_per_100g else "unmatched"

    def nutrition(self) -> Nutrition:
        f = self.grams / 100.0
        if self.food:
            x = self.food
            return Nutrition(x.kcal * f, x.protein * f, x.carbs * f, x.fat * f, x.fibre * f, x.sugar * f, x.sodium_mg * f)
        if self.est_per_100g:
            e = self.est_per_100g
            return Nutrition(e["calories"] * f, e["protein"] * f, e["carbs"] * f, e["fat"] * f, e["fibre"] * f)
        return Nutrition()


def resolve_ingredient(name: str, quantity: float, unit: str, est_per_100g=None) -> ResolvedIngredient:
    food = resolve_food(name)
    grams, method = to_grams(food, quantity, unit)
    from app.nutrition.units import normalize_unit
    return ResolvedIngredient(name=name.strip(), grams=grams, food=food, method=method,
                              preferred_unit=normalize_unit(unit), est_per_100g=None if food else _clean_estimate(est_per_100g))


def scale_ingredients(items: List[ResolvedIngredient], factor: float) -> List[ResolvedIngredient]:
    return [ResolvedIngredient(i.name, i.grams * factor, i.food, i.method, i.preferred_unit, i.est_per_100g) for i in items]


@dataclass
class NutritionSummary:
    total: Nutrition
    per_serving: Nutrition
    coverage_pct: int
    confidence: str                  # good | fair | low
    label: str
    notes: List[str] = field(default_factory=list)


def summarize(items: List[ResolvedIngredient], servings: int) -> NutritionSummary:
    servings = max(int(servings), 1)
    total = Nutrition()
    for i in items:
        total = total + i.nutrition()

    weight = sum(i.grams for i in items if i.food is None or i.food.key != "water") or 1.0
    matched = sum(i.grams for i in items if i.food is not None and i.food.key != "water")
    coverage = matched / weight

    notes: List[str] = []
    unknown = [i.name for i in items if i.food is None]
    if unknown:
        estimated = [i.name for i in items if i.source == "ai_estimate"]
        missing = [i.name for i in items if i.source == "unmatched"]
        if estimated:
            notes.append("AI-estimated values used for: " + ", ".join(estimated) + ".")
        if missing:
            notes.append("Not counted (not in our food data): " + ", ".join(missing) + ".")
        notes.append("Sugar and sodium exclude these ingredients.")
    if any(i.method == "assumed" for i in items):
        notes.append("Some measures were converted with generic assumptions.")

    if coverage >= 0.95 and not any(i.method == "assumed" for i in items):
        confidence, label = "good", "Estimate based on standard food-composition values"
    elif coverage >= 0.75:
        confidence, label = "fair", "Estimate; some ingredients are approximate"
    else:
        confidence, label = "low", "Rough estimate; several ingredients aren't in our food data"

    return NutritionSummary(total, total.scaled(1.0 / servings), int(round(coverage * 100)), confidence, label, notes)
