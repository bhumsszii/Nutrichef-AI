"""Provider-neutral AI contracts (stdlib only): what the model must return and how we validate it.

The model never returns nutrition numbers we trust. It returns ingredient names + quantities; the
deterministic engine does the rest. Parsing here is defensive: malformed items are dropped.
"""
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Protocol

from app.nutrition.units import ALLOWED_UNITS, normalize_unit

DIFFICULTIES = ("Easy", "Medium", "Hard")


class RecipeAIError(Exception):
    """kind: timeout | rate_limited | unavailable | bad_output | not_configured"""

    def __init__(self, kind: str, message: str = ""):
        super().__init__(message or kind)
        self.kind = kind


@dataclass
class RawComponent:
    name: str
    grams_per_serving: float


@dataclass
class RawSuggestion:
    name: str
    description: str
    cook_time_minutes: int
    difficulty: str
    components: List[RawComponent]


@dataclass
class RawIngredient:
    name: str
    quantity: float
    unit: str
    est_per_100g: Optional[dict] = None


@dataclass
class RawRecipe:
    title: str
    description: str
    prep_minutes: int
    cook_minutes: int
    difficulty: str
    ingredients: List[RawIngredient]
    steps: List[str]
    tips: List[str] = field(default_factory=list)
    substitutions: List[str] = field(default_factory=list)


class RecipeAI(Protocol):
    source: str  # "gemini" | "mock"

    def suggest(self, ctx: Dict[str, Any]) -> List[RawSuggestion]: ...
    def recipe(self, ctx: Dict[str, Any], suggestion: Dict[str, Any], avoid: Optional[List[str]] = None) -> RawRecipe: ...


# ------------------------------------------------------------------ defensive parsing
_MARKUP = re.compile(r"[<>{}\[\]\r\n\t]+")
_NAME_CHARS = re.compile(r"[^\w\s\-'’().,&/]+", re.UNICODE)


def _str(v, limit) -> str:
    """Model text is untrusted: strip markup-ish characters and collapse whitespace."""
    if v is None:
        return ""
    text = str(v).replace("->", "→").replace("=>", "→")   # keep "a → b" substitution arrows intact
    return " ".join(_MARKUP.sub(" ", text).split())[:limit]


def _name(v, limit=60) -> str:
    """Ingredient/component names additionally keep only letters, digits and light punctuation."""
    return " ".join(_NAME_CHARS.sub(" ", _str(v, limit)).split())


def _num(v, lo, hi, default=None):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return default
    return x if lo <= x <= hi else default


def _difficulty(v) -> str:
    s = _str(v, 10).capitalize()
    return s if s in DIFFICULTIES else "Easy"


def _str_list(v, max_items, limit) -> List[str]:
    if not isinstance(v, list):
        return []
    return [s for s in (_str(x, limit) for x in v) if s][:max_items]


def parse_suggestions(data: Any) -> List[RawSuggestion]:
    items = data.get("suggestions") if isinstance(data, dict) else data
    out: List[RawSuggestion] = []
    for it in items if isinstance(items, list) else []:
        if not isinstance(it, dict):
            continue
        comps = []
        for c in it.get("components") or []:
            if not isinstance(c, dict):
                continue
            name = _name(c.get("name"))
            grams = _num(c.get("grams_per_serving"), 0.5, 1000)
            if name and grams:
                comps.append(RawComponent(name, grams))
        name = _str(it.get("name"), 120)
        if not name or len(comps) < 2:
            continue
        out.append(RawSuggestion(
            name=name, description=_str(it.get("description"), 300),
            cook_time_minutes=int(_num(it.get("cook_time_minutes"), 1, 480, 30)),
            difficulty=_difficulty(it.get("difficulty")), components=comps[:12]))
    if not out:
        raise RecipeAIError("bad_output", "no usable suggestions")
    return out


def parse_recipe(data: Any) -> RawRecipe:
    if not isinstance(data, dict):
        raise RecipeAIError("bad_output", "recipe is not an object")
    ings: List[RawIngredient] = []
    for i in data.get("ingredients") or []:
        if not isinstance(i, dict):
            continue
        name = _name(i.get("name"))
        qty = _num(i.get("quantity"), 0.01, 100000)
        unit = normalize_unit(i.get("unit"))
        if name and qty and unit in ALLOWED_UNITS:
            ings.append(RawIngredient(name, qty, unit, i.get("est_per_100g") if isinstance(i.get("est_per_100g"), dict) else None))
    steps = _str_list(data.get("steps"), 20, 400)
    if len(ings) < 2 or len(steps) < 3:
        raise RecipeAIError("bad_output", "recipe too incomplete")
    return RawRecipe(
        title=_str(data.get("title"), 120) or "Recipe", description=_str(data.get("description"), 400),
        prep_minutes=int(_num(data.get("prep_minutes"), 0, 480, 10)), cook_minutes=int(_num(data.get("cook_minutes"), 0, 480, 20)),
        difficulty=_difficulty(data.get("difficulty")), ingredients=ings[:30], steps=steps,
        tips=_str_list(data.get("tips"), 6, 300), substitutions=_str_list(data.get("substitutions"), 8, 200))
