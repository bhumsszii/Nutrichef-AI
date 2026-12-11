"""Deterministic development fallback. Used ONLY when no AI key is configured and ENV != production
(see ai/provider.py). It builds plausible dishes from templates around the user's ingredients; the
nutrition for them still comes from the real engine. Responses are labelled source='mock' end to end."""
import math
from typing import Any, Dict, List, Optional

from app.ai.base import RawComponent, RawIngredient, RawRecipe, RawSuggestion
from app.nutrition import engine, safety
from app.nutrition.units import grams_per_unit

_STAPLE_CATEGORIES = {"spice", "oil", "liquid", "sweetener"}

TEMPLATES = {
    "bowl": dict(label="{n} Rice Bowl", base=("rice_raw", 60), cook=25, diff="Easy", phrase="a filling rice bowl"),
    "wrap": dict(label="{n} Wrap", base=("tortilla", 60), cook=20, diff="Easy", phrase="a quick, portable wrap"),
    "roti": dict(label="{n} with Roti", base=("roti", 80), cook=30, diff="Medium", phrase="a homestyle sabzi served with fresh roti"),
    "curry": dict(label="Spiced {n} Curry", base=None, cook=30, diff="Medium", phrase="a gently spiced, saucy curry"),
    "stirfry": dict(label="Quick {n} Stir-fry", base=None, cook=15, diff="Easy", phrase="a fast, high-heat stir-fry"),
}
ORDER_BY_CUISINE = {
    "Chinese": ["stirfry", "bowl", "wrap", "curry", "roti"],
    "South Indian": ["bowl", "curry", "stirfry", "wrap", "roti"],
    "Italian": ["bowl", "wrap", "stirfry", "curry", "roti"],
    "Continental": ["wrap", "bowl", "stirfry", "curry", "roti"],
}
DEFAULT_ORDER = ["bowl", "curry", "roti", "wrap", "stirfry"]

SPICES = {
    "Chinese": [("black_pepper", "black pepper"), ("garlic", "garlic")],
    "Italian": [("black_pepper", "black pepper"), ("garlic", "garlic")],
    "Continental": [("black_pepper", "black pepper")],
    "South Indian": [("mustard_seeds", "mustard seeds"), ("turmeric", "turmeric powder"), ("chilli_powder", "red chilli powder")],
}
DEFAULT_SPICES = [("cumin", "cumin seeds"), ("turmeric", "turmeric powder"), ("coriander_powder", "coriander powder"),
                  ("garam_masala", "garam masala")]

SUBS = {
    "paneer": "paneer -> firm tofu (same weight; pat dry first)",
    "spinach": "spinach -> methi leaves (use about 3/4 of the weight; slightly bitter)",
    "rice_raw": "rice -> quinoa (same weight; rinse well)",
    "tortilla": "tortilla -> roti (one roti per wrap)",
    "chicken": "chicken -> paneer (same weight; shorter cooking time)",
    "potato": "potato -> sweet potato (same weight; cooks a little faster)",
    "tomato": "tomato -> 1 tbsp lemon juice plus a splash of water (milder, less sweet)",
    "cauliflower": "cauliflower -> broccoli (same weight)",
}


def _title(s: str) -> str:
    return " ".join(w.capitalize() for w in s.strip().split())


def _default_grams(food) -> float:
    if food is None:
        return 60.0
    if food.key == "egg":
        return 100.0
    if food.key == "soya_chunks":
        return 30.0
    return {"protein": 100, "pulse": 40, "grain": 60, "flour": 50, "vegetable": 100, "fruit": 100, "dairy": 80, "nut": 20}.get(food.category, 50)


def _mains(ctx) -> List[str]:
    out, seen = [], set()
    for name in ctx["ingredients"]:
        f = engine.resolve_food(name)
        if f is not None and f.category in _STAPLE_CATEGORIES:
            continue
        key = f.key if f else name.lower()
        if key not in seen:
            seen.add(key)
            out.append(name.strip())
    return out[:4] or ["potato", "onion"]


class MockRecipeAI:
    source = "mock"

    # -------------------------------------------------------------- suggestions
    def suggest(self, ctx: Dict[str, Any]) -> List[RawSuggestion]:
        mains = _mains(ctx)
        order = ORDER_BY_CUISINE.get(ctx.get("cuisine") or "", DEFAULT_ORDER)
        results: List[RawSuggestion] = []
        for tid in order:
            sug = self._build(tid, mains, ctx)
            bad = safety.find_violations(
                [(c.name, engine.resolve_food(c.name)) for c in sug.components] + [(sug.name, None)],
                ctx.get("diet_type"), ctx.get("allergies") or [])
            if not bad:
                results.append(sug)
            if len(results) == 4:
                break
        return results

    def _build(self, tid: str, mains: List[str], ctx) -> RawSuggestion:
        t = TEMPLATES[tid]
        label_names = " ".join(_title(m) for m in mains[:2])
        comps: List[RawComponent] = []
        have = set()
        for m in mains:
            f = engine.resolve_food(m)
            comps.append(RawComponent(m, _default_grams(f)))
            have.add(f.key if f else m.lower())
        if t["base"]:
            key, g = t["base"]
            comps.append(RawComponent(engine.FOOD_BY_KEY[key].name.split(",")[0].split(" / ")[0], g))
        if tid in ("curry", "roti", "bowl") and "onion" not in have:
            comps.append(RawComponent("onion", 50))
        if tid in ("curry", "roti") and "tomato" not in have:
            comps.append(RawComponent("tomato", 60))
        if tid == "stirfry" and "onion" not in have:
            comps.append(RawComponent("onion", 40))
        comps.append(RawComponent("cooking oil", 8))

        target = (ctx.get("targets") or {}).get("calories")
        if target:  # nudge portions toward the calorie target using the REAL engine
            kcal = engine.summarize([engine.resolve_ingredient(c.name, c.grams_per_serving, "g") for c in comps], 1).per_serving.calories
            factor = min(max(target / kcal, 0.6), 1.6) if kcal else 1.0
            comps = [RawComponent(c.name, max(5.0, round(c.grams_per_serving * factor / 5) * 5)) for c in comps]

        return RawSuggestion(
            name=t["label"].format(n=label_names), cook_time_minutes=t["cook"], difficulty=t["diff"], components=comps,
            description=f"{_title(mains[0])}" + (f" and {mains[1].lower()}" if len(mains) > 1 else "") + f" as {t['phrase']}.")

    # -------------------------------------------------------------- full recipe
    def recipe(self, ctx: Dict[str, Any], suggestion: Dict[str, Any], avoid: Optional[List[str]] = None) -> RawRecipe:
        servings = ctx["servings"]
        name = suggestion["name"]
        low = name.lower()
        tid = ("bowl" if low.endswith("rice bowl") else "wrap" if low.endswith("wrap") else "roti" if low.endswith("with roti")
               else "stirfry" if "stir-fry" in low else "curry")
        ings: List[RawIngredient] = []
        main_names: List[str] = []
        for c in suggestion["components"]:
            food = engine.resolve_food(c["name"])
            grams = c["grams_per_serving"] * servings
            if food and food.key in ("egg", "roti", "tortilla"):
                ings.append(RawIngredient(c["name"], max(0.5, round(grams / food.g_per_piece * 2) / 2), "piece"))
            elif food and food.category == "oil":
                ings.append(RawIngredient(c["name"], max(0.5, round(grams / food.g_per_tbsp * 2) / 2), "tbsp"))
            else:
                ings.append(RawIngredient(c["name"], round(grams, 1), "g"))
            if food is None or food.category not in ("oil", "grain", "flour"):
                main_names.append(c["name"])

        spice_defs = SPICES.get(ctx.get("cuisine") or "", DEFAULT_SPICES)
        spice_qty = min(2.5, math.floor((0.5 + 0.25 * (servings - 1)) * 4) / 4) or 0.5
        for key, nm in spice_defs:
            f = engine.FOOD_BY_KEY[key]
            ings.append(RawIngredient(nm, 1 if key == "garlic" and servings < 3 else spice_qty, "piece" if key == "garlic" else "tsp"))
        ings.append(RawIngredient("salt", max(0.5, round(0.25 * servings * 2) / 2), "tsp"))
        rice = next((i for i in ings if (engine.resolve_food(i.name) or None) and engine.resolve_food(i.name).key == "rice_raw"), None)
        if rice:
            ings.append(RawIngredient("water", round(rice.quantity * 1.8 / 10) * 10, "ml"))
        elif tid == "curry":
            ings.append(RawIngredient("water", 60 * servings, "ml"))

        a = main_names[0] if main_names else "vegetables"
        rest = ", ".join(main_names[1:]) or "the remaining vegetables"
        steps = {
            "bowl": [
                "Rinse the rice until the water runs mostly clear, then drain.",
                "Cook the rice with the measured water, covered, on low heat for 12-15 minutes. Rest 5 minutes, then fluff.",
                f"Heat the oil in a wide pan on medium. Add the whole spices and let them sizzle for 20 seconds.",
                "Add the onion and cook 4-5 minutes until soft and lightly golden.",
                f"Add {a} and {rest}. Stir in the ground spices and salt and cook 8-10 minutes, adding a splash of water if it sticks.",
                "Spoon the rice into bowls and top with the cooked mixture. Finish with a squeeze of lemon if you like.",
            ],
            "wrap": [
                f"Cut {a} and {rest} into small, even pieces so they cook quickly.",
                "Heat the oil on medium-high, add the spices for 15 seconds, then add the onion and cook 3 minutes.",
                f"Add {a} and {rest} with the salt. Cook 6-8 minutes, stirring, until tender and slightly browned.",
                "Warm each tortilla on a dry pan for 20 seconds per side.",
                "Divide the filling between the tortillas, roll up tightly and slice in half. Serve warm.",
            ],
            "roti": [
                "Heat the oil on medium. Add the cumin or mustard seeds and wait for them to sizzle.",
                "Add the onion and cook 5 minutes until golden, then add the tomato and cook until it breaks down (about 5 minutes).",
                "Stir in the ground spices and salt and cook 1 minute.",
                f"Add {a} and {rest} with a splash of water. Cover and cook on low for 10-12 minutes, stirring occasionally.",
                "Warm the rotis on a hot tawa until lightly puffed and spotted.",
                "Serve the sabzi hot with the rotis.",
            ],
            "curry": [
                "Heat the oil on medium. Add the whole spices and let them sizzle for 20 seconds.",
                "Add the onion and cook 5 minutes until golden, then add the tomato and cook 5 minutes until soft and oily at the edges.",
                "Stir in the ground spices and salt and cook 1 minute.",
                f"Add {a} and {rest} with the measured water. Bring to a simmer.",
                "Cover and cook 10-15 minutes on low until everything is tender and the sauce has thickened.",
                "Taste, adjust salt, and serve hot with rice or roti.",
            ],
            "stirfry": [
                f"Cut {a} and {rest} into bite-sized pieces and keep them ready next to the stove.",
                "Heat the oil in a wok on high until it shimmers.",
                "Add the onion and cook 1 minute, then add the firmer ingredients first and stir-fry 3-4 minutes.",
                "Add the remaining ingredients, spices and salt. Keep tossing 2-3 minutes so nothing steams.",
                "Finish with a squeeze of lemon and serve immediately.",
            ],
        }[tid]

        subs: List[str] = []
        for c in suggestion["components"]:
            f = engine.resolve_food(c["name"])
            if f and f.key in SUBS and SUBS[f.key] not in subs:
                subs.append(SUBS[f.key])
        subs = subs[:3] or ["Swap any vegetable for another of similar texture and weight."]

        t = TEMPLATES[tid]
        return RawRecipe(
            title=name, description=suggestion.get("description") or f"A simple {t['phrase']}.",
            prep_minutes=10, cook_minutes=max(5, t["cook"] - 5), difficulty=t["diff"], ingredients=ings, steps=steps,
            tips=["Add salt gradually and taste before the last 2 minutes of cooking.",
                  "Cut vegetables to a similar size so they finish cooking together.",
                  "Leftovers keep for a day in the fridge; reheat until steaming hot."],
            substitutions=subs)
