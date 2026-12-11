"""Pure-Python tests (no FastAPI/DB needed): food matching, unit conversion, nutrition maths."""
from app.nutrition import engine
from app.nutrition.units import format_quantity, normalize_unit, to_grams

r = engine.resolve_food


def test_alias_matching_indian_and_english_names():
    assert r("Paneer").key == "paneer"
    assert r("palak").key == "spinach"
    assert r("Tomatoes, chopped").key == "tomato"
    assert r("atta").key == "wheat_flour"
    assert r("jeera").key == "cumin"
    assert r("Basmati Rice (raw)").key == "rice_raw"
    assert r("cooked rice").key == "rice_cooked"
    assert r("tomatos").key == "tomato"            # typo tolerated


def test_unknown_and_lookalike_foods_are_not_force_matched():
    assert r("kohlrabi") is None
    assert r("almond milk") is None                # must never become dairy milk
    assert r("egg noodles") is None


def test_units_are_ingredient_specific_not_universal():
    flour, _ = to_grams(r("atta"), 1, "cup")
    rice, _ = to_grams(r("rice_raw"), 1, "cup")
    spinach, _ = to_grams(r("spinach"), 1, "cup")
    assert (flour, rice, spinach) == (120.0, 185.0, 30.0)
    assert to_grams(r("honey"), 1, "tbsp")[0] == 21.0
    assert to_grams(r("egg"), 2, "piece") == (100.0, "food_specific")
    assert to_grams(r("bread"), 2, "slice")[0] == 60.0
    assert to_grams(r("milk"), 1, "l")[0] > 1000   # milk is denser than water
    assert to_grams(r("atta"), 0.5, "kg") == (500.0, "weight")


def test_unknown_food_measures_are_flagged_as_assumed():
    grams, method = to_grams(None, 1, "cup")
    assert grams == 240.0 and method == "assumed"


def test_unit_aliases():
    assert normalize_unit("Tablespoons") == "tbsp"
    assert normalize_unit("litre") == "l"
    assert normalize_unit("cloves") == "piece"
    assert normalize_unit("handful") is None


def test_quantity_display_shows_both_measures():
    assert format_quantity(r("atta"), 120)["display"] == "1 cup / 120 g"
    assert format_quantity(r("rice_raw"), 120)["display"] == "⅔ cup / 120 g"
    assert format_quantity(r("egg"), 100)["display"] == "2 eggs / 100 g"
    assert format_quantity(r("oil"), 13.8)["display"] == "1 tbsp / 14 g"
    assert format_quantity(r("paneer"), 200)["display"].startswith("200 g / ≈")
    assert format_quantity(r("turmeric"), 1.5)["display"] == "½ tsp / 1.5 g"
    assert format_quantity(None, 300)["display"] == "300 g"
    assert format_quantity(r("milk"), 485)["display"].endswith("≈2 cups")


def test_nutrition_is_computed_from_the_table():
    ing = engine.resolve_ingredient("paneer", 100, "g")
    n = ing.nutrition()
    assert round(n.calories) == 296 and round(n.protein_g) == 18


def test_summary_per_serving_and_scaling():
    items = [engine.resolve_ingredient("paneer", 200, "g"), engine.resolve_ingredient("spinach", 300, "g"),
             engine.resolve_ingredient("oil", 2, "tbsp")]
    s2 = engine.summarize(items, 2)
    assert abs(s2.per_serving.calories * 2 - s2.total.calories) < 1e-6
    s4 = engine.summarize(engine.scale_ingredients(items, 2), 4)
    assert abs(s4.total.calories - 2 * s2.total.calories) < 1e-6
    assert abs(s4.per_serving.calories - s2.per_serving.calories) < 1e-6
    assert s2.confidence == "good" and s2.coverage_pct == 100


def test_unmatched_ingredient_lowers_confidence_and_is_reported():
    items = [engine.resolve_ingredient("paneer", 100, "g"), engine.resolve_ingredient("kohlrabi", 200, "g")]
    s = engine.summarize(items, 1)
    assert s.confidence in ("fair", "low") and s.coverage_pct < 100
    assert any("kohlrabi" in n for n in s.notes)
    assert round(s.total.calories) == 296            # unknown item adds nothing


def test_ai_estimate_is_used_only_for_unknown_foods_and_only_if_plausible():
    est = {"calories": 50, "protein": 2, "carbs": 10, "fat": 0.5, "fibre": 3}
    ok = engine.resolve_ingredient("kohlrabi", 100, "g", est)
    assert ok.source == "ai_estimate" and round(ok.nutrition().calories) == 50
    bad = engine.resolve_ingredient("kohlrabi", 100, "g", {"calories": 5000, "protein": 2, "carbs": 1, "fat": 1, "fibre": 0})
    assert bad.source == "unmatched"
    known = engine.resolve_ingredient("paneer", 100, "g", est)   # database always wins over the model's guess
    assert known.source == "database" and round(known.nutrition().calories) == 296
