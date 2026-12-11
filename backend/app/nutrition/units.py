"""Ingredient-specific unit conversion and quantity formatting (stdlib only).

Nothing here uses one universal cup-to-gram factor: each Food carries its own grams per cup/tbsp/tsp/
piece/slice. Only when a food is unknown do we fall back to water-like defaults, and we report that
via the returned `method` so the nutrition result can be labelled as less certain.
"""
from typing import Optional, Tuple

from app.nutrition.foods import Food

ALLOWED_UNITS = ("g", "kg", "ml", "l", "cup", "tbsp", "tsp", "piece", "slice")

_ALIASES = {
    "g": "g", "gm": "g", "gram": "g", "grams": "g", "gms": "g",
    "kg": "kg", "kilogram": "kg", "kilograms": "kg", "kgs": "kg",
    "ml": "ml", "millilitre": "ml", "milliliter": "ml", "millilitres": "ml", "milliliters": "ml",
    "l": "l", "litre": "l", "liter": "l", "litres": "l", "liters": "l",
    "cup": "cup", "cups": "cup",
    "tbsp": "tbsp", "tablespoon": "tbsp", "tablespoons": "tbsp", "tbs": "tbsp",
    "tsp": "tsp", "teaspoon": "tsp", "teaspoons": "tsp",
    "piece": "piece", "pieces": "piece", "pc": "piece", "pcs": "piece", "whole": "piece", "clove": "piece",
    "cloves": "piece", "nos": "piece", "no": "piece", "unit": "piece", "units": "piece",
    "serving": "piece", "servings": "piece", "portion": "piece", "portions": "piece",
    "bowl": "cup", "bowls": "cup", "katori": "cup", "katoris": "cup", "plate": "cup", "plates": "cup",
    "slice": "slice", "slices": "slice",
}

_DEFAULT_ML = {"cup": 240.0, "tbsp": 15.0, "tsp": 5.0}      # only when the food has no data
_DEFAULT_PIECE_G = 50.0
_DEFAULT_SLICE_G = 30.0


def normalize_unit(unit: Optional[str]) -> Optional[str]:
    return _ALIASES.get((unit or "").strip().lower().rstrip("."))


def _density(food: Optional[Food]) -> Optional[float]:
    if food is None:
        return None
    if food.g_per_ml:
        return food.g_per_ml
    if food.g_per_cup:
        return food.g_per_cup / 240.0
    return None


def to_grams(food: Optional[Food], quantity: float, unit: str) -> Tuple[float, str]:
    """Returns (grams, method). method: 'weight' (exact), 'food_specific' (uses this food's own data)
    or 'assumed' (generic fallback; nutrition is less certain)."""
    u = normalize_unit(unit) or "g"
    q = max(float(quantity), 0.0)
    if u == "g":
        return q, "weight"
    if u == "kg":
        return q * 1000.0, "weight"

    if u in ("ml", "l"):
        ml = q * (1000.0 if u == "l" else 1.0)
        d = _density(food)
        return (ml * d, "food_specific") if d else (ml * 1.0, "assumed")

    if u in ("cup", "tbsp", "tsp"):
        specific = {"cup": food.g_per_cup, "tbsp": food.g_per_tbsp, "tsp": food.g_per_tsp}[u] if food else None
        if specific:
            return q * specific, "food_specific"
        d = _density(food)
        if d:
            return q * _DEFAULT_ML[u] * d, "food_specific"
        return q * _DEFAULT_ML[u], "assumed"

    if u == "piece":
        if food and food.g_per_piece:
            return q * food.g_per_piece, "food_specific"
        return q * _DEFAULT_PIECE_G, "assumed"

    # slice
    if food and food.g_per_slice:
        return q * food.g_per_slice, "food_specific"
    if food and food.g_per_piece:
        return q * food.g_per_piece, "food_specific"
    return q * _DEFAULT_SLICE_G, "assumed"


def grams_per_unit(food: Food, unit: str) -> Optional[float]:
    """Grams in ONE `unit` of this food, or None if the food has no data for that unit."""
    if unit == "g":
        return 1.0
    if unit == "ml":
        return _density(food)
    return {"cup": food.g_per_cup, "tbsp": food.g_per_tbsp, "tsp": food.g_per_tsp,
            "piece": food.g_per_piece, "slice": food.g_per_slice}.get(unit)


# ---------------------------------------------------------------- formatting
_FRACTIONS = [(0.0, ""), (0.25, "¼"), (1 / 3, "⅓"), (0.5, "½"), (2 / 3, "⅔"), (0.75, "¾"), (1.0, "")]
_HALVES = [(0.0, ""), (0.5, "½"), (1.0, "")]


def _fmt_amount(x: float, steps=None) -> str:
    steps = steps or _FRACTIONS
    whole = int(x)
    frac = x - whole
    best = min(steps, key=lambda s: abs(s[0] - frac))
    if best[0] == 1.0:
        whole += 1
        sym = ""
    else:
        sym = best[1]
    if whole == 0 and sym == "":
        return "0"
    return f"{whole}{sym}" if whole else sym


def _g_text(grams: float) -> str:
    if grams >= 1000:
        kg = round(grams / 1000.0, 2)
        return f"{kg:g} kg"
    if grams < 10:
        return f"{round(grams, 1):g} g"
    return f"{int(round(grams))} g"


def _plural(name: str, amount: float) -> str:
    """Pluralise by what is actually *shown* (so 1.02 cups, shown as '1', stays singular)."""
    shown = _fmt_amount(amount)
    if shown in ("", "0", "¼", "⅓", "½", "⅔", "¾", "1"):
        return name
    if name.endswith("chilli"):
        return name[:-1] + "ies"
    if name.endswith(("o", "sh", "ch")) and not name.endswith("cho"):
        return name + "es"
    return name + "s"


_CUP_SECONDARY_CATEGORIES = {"grain", "flour", "pulse", "nut", "protein", "dairy"}


def format_quantity(food: Optional[Food], grams: float, preferred: Optional[str] = None) -> dict:
    """Human display like '1 cup / 120 g' or '2 eggs / 100 g'. Returns
    {'display', 'amount', 'unit', 'grams'}; amount/unit describe the primary measure."""
    grams = max(float(grams), 0.0)
    plain = {"display": _g_text(grams), "amount": round(grams, 1), "unit": "g", "grams": round(grams, 1)}
    if food is None or grams <= 0:
        return plain

    pref = normalize_unit(preferred)
    unit = pref if pref and grams_per_unit(food, pref) else food.prefer
    if unit in ("kg", "l"):
        unit = "g" if unit == "kg" else "ml"
    if unit != "g" and not grams_per_unit(food, unit):
        unit = "g"

    # step down to a smaller measure when the amount would be tiny
    amount = grams / grams_per_unit(food, unit) if unit != "g" else grams
    if unit == "cup" and amount < 0.25 and food.g_per_tbsp:
        unit, amount = "tbsp", grams / food.g_per_tbsp
    if unit == "tbsp" and amount < 0.5 and food.g_per_tsp:
        unit, amount = "tsp", grams / food.g_per_tsp
    if unit == "tsp" and amount < 0.25:
        return {"display": f"a pinch / {_g_text(grams)}", "amount": round(grams, 2), "unit": "g", "grams": round(grams, 2)}
    if unit in ("piece", "slice") and amount < 0.5:
        unit = "g"

    if unit == "g":
        main = _g_text(grams)
        secondary = None
        if food.g_per_cup and food.category in _CUP_SECONDARY_CATEGORIES:
            cups = grams / food.g_per_cup
            if 0.25 <= cups <= 6:
                secondary = f"≈{_fmt_amount(cups)} {_plural('cup', cups)}"
        elif food.g_per_piece and food.category in ("vegetable", "fruit"):
            n = grams / food.g_per_piece
            if 0.5 <= n <= 12:
                secondary = f"≈{_fmt_amount(n, _HALVES)} {_plural(food.piece_name, n)}"
        display = f"{main} / {secondary}" if secondary else main
        return {"display": display, "amount": round(grams, 1), "unit": "g", "grams": round(grams, 1)}

    if unit == "ml":
        ml = grams / grams_per_unit(food, "ml")
        main = f"{ml / 1000:g} l" if ml >= 1000 else f"{int(round(ml))} ml"
        cups = ml / 240.0
        display = f"{main} / ≈{_fmt_amount(cups)} {_plural('cup', cups)}" if 60 <= ml < 1000 else f"{main} / {_g_text(grams)}"
        return {"display": display, "amount": round(ml, 1), "unit": "ml", "grams": round(grams, 1)}

    if unit in ("piece", "slice"):
        name = food.piece_name if unit == "piece" else "slice"
        txt = f"{_fmt_amount(amount, _HALVES)} {_plural(name, amount)}"
    else:
        txt = f"{_fmt_amount(amount)} {unit if unit != 'cup' else _plural('cup', amount)}"
    return {"display": f"{txt} / {_g_text(grams)}", "amount": round(amount, 2), "unit": unit, "grams": round(grams, 1)}
