"""Allergy and diet constraint checks (stdlib only).

The LLM is *asked* to respect allergies/diet, but we never rely on that: every generated dish and
every ingredient the user typed is re-checked here with (1) the food table's tags and (2) keyword
matching on the ingredient name. This is a best-effort filter, NOT a medical guarantee; unknown
ingredients are matched by keywords only. The UI says so.
"""
import re
from dataclasses import dataclass
from typing import Iterable, List, Optional, Set, Tuple

from app.nutrition.foods import Food

TAG_VOCAB = {"peanuts", "tree nuts", "dairy", "gluten", "soy", "eggs", "meat", "fish", "honey"}

DIET_EXCLUDES = {
    "vegetarian": {"meat", "fish"},
    "eggetarian": {"meat", "fish"},
    "vegan": {"meat", "fish", "eggs", "dairy", "honey"},
    "non_vegetarian": set(),
}

KEYWORDS = {
    "meat": ("chicken", "mutton", "lamb", "beef", "pork", "bacon", "ham", "meat", "keema", "sausage", "turkey", "goat", "salami"),
    "fish": ("fish", "salmon", "tuna", "prawn", "prawns", "shrimp", "crab", "lobster", "sardine", "anchovy", "squid", "rohu", "pomfret", "oyster"),
    "eggs": ("egg", "eggs", "omelette", "omelet", "mayonnaise", "mayo", "anda"),
    "dairy": ("milk", "cream", "cheese", "paneer", "curd", "yogurt", "yoghurt", "dahi", "butter", "ghee", "khoya", "mawa",
              "whey", "buttermilk", "lassi", "kefir", "custard", "malai", "raita"),
    "honey": ("honey",),
    "peanuts": ("peanut", "peanuts", "groundnut", "groundnuts", "moongphali"),
    "tree nuts": ("almond", "almonds", "cashew", "cashews", "walnut", "walnuts", "pistachio", "pistachios", "hazelnut",
                  "pecan", "macadamia", "badam", "kaju", "pista", "akhrot", "marzipan"),
    "soy": ("soy", "soya", "tofu", "tempeh", "edamame", "miso"),
    "gluten": ("wheat", "flour", "atta", "maida", "bread", "breadcrumb", "breadcrumbs", "pasta", "semolina", "rava", "suji", "sooji",
               "couscous", "barley", "seitan", "noodle", "noodles", "roti", "chapati", "naan", "paratha", "tortilla", "wrap",
               "wraps", "biscuit", "cracker", "bulgur", "rye", "spaghetti", "macaroni", "puri", "bhatura", "kulcha", "pizza", "burger bun", "bun"),
}

# Phrases that contain a keyword but are NOT that allergen. Exceptions are PER TAG on purpose:
# "almond milk" is not dairy, but it still contains tree nuts.
GLUTEN_FREE_FLOURS = ("rice flour", "gram flour", "chickpea flour", "besan", "corn flour", "cornflour", "maize flour", "jowar flour",
                      "bajra flour", "ragi flour", "buckwheat flour", "tapioca flour", "coconut flour", "almond flour")
NOT_THIS_TAG = {
    "dairy": ("coconut milk", "coconut cream", "almond milk", "soy milk", "soya milk", "oat milk", "rice milk", "cashew milk",
              "peanut butter", "almond butter", "cashew butter", "cocoa butter", "shea butter", "butter bean", "butter beans", "butternut"),
    "eggs": ("eggplant", "egg plant"),
    "gluten": GLUTEN_FREE_FLOURS,
}

DIET_LABEL = {"vegetarian": "vegetarian", "eggetarian": "eggetarian", "vegan": "vegan"}


@dataclass(frozen=True)
class Violation:
    item: str
    reason: str


def _blank(text: str, phrases: Iterable[str]) -> str:
    for p in phrases:
        text = text.replace(p, " ")
    return text


def keyword_tags(name: str) -> Set[str]:
    text = (name or "").lower()
    tags: Set[str] = set()
    for tag, words in KEYWORDS.items():
        hay = _blank(text, NOT_THIS_TAG.get(tag, ()))
        if any(re.search(rf"(?<![a-z]){re.escape(w)}(?![a-z])", hay) for w in words):
            tags.add(tag)
    return tags


def tags_for(name: str, food: Optional[Food]) -> Set[str]:
    return keyword_tags(name) | (set(food.tags) if food else set())


def find_violations(items: Iterable[Tuple[str, Optional[Food]]], diet_type: Optional[str], allergies: Iterable[str]) -> List[Violation]:
    diet_ex = DIET_EXCLUDES.get(diet_type or "", set())
    allergy_list = [a.strip().lower() for a in allergies if a and a.strip()]
    known = [a for a in allergy_list if a in TAG_VOCAB]
    free_text = [a for a in allergy_list if a not in TAG_VOCAB]

    out: List[Violation] = []
    for name, food in items:
        tags = tags_for(name, food)
        for a in known:
            if a in tags:
                out.append(Violation(name, f"{name} contains or may contain {a}"))
        for t in sorted(tags & diet_ex):
            if t not in known:
                label = DIET_LABEL.get(diet_type or "", diet_type or "")
                out.append(Violation(name, f"{name} isn't {label}"))
                break
        low = (name or "").lower()
        for a in free_text:
            if re.search(rf"(?<![a-z]){re.escape(a)}", low):
                out.append(Violation(name, f"{name} matches your allergy to {a}"))
    # de-duplicate while keeping order
    seen, unique = set(), []
    for v in out:
        if (v.item, v.reason) not in seen:
            seen.add((v.item, v.reason))
            unique.append(v)
    return unique
