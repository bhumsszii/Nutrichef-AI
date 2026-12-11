"""Pure tests of mock AI + builder: the same code path the real Gemini output goes through."""
from app.ai.base import RecipeAIError, parse_recipe, parse_suggestions
from app.ai.mock import MockRecipeAI
from app.services import recipe_builder as rb

CTX = {"ingredients": ["Paneer", "spinach", "tomato", "onion"], "servings": 2, "diet_type": "vegetarian",
       "cuisine": "North Indian", "allergies": [], "targets": None}


def _cards(ctx):
    return rb.build_cards(MockRecipeAI().suggest(ctx), ctx["diet_type"], ctx["allergies"])[0]


def test_mock_gives_3_to_5_distinct_cards_with_computed_nutrition():
    cards = _cards(CTX)
    assert 3 <= len(cards) <= 5
    assert len({c["name"] for c in cards}) == len(cards)
    for c in cards:
        assert c["nutrition"]["calories"] > 150 and c["nutrition"]["protein_g"] > 5
        assert c["cook_time_minutes"] > 0 and c["main_ingredients"]


def test_vegan_gluten_free_nut_free_request_never_returns_violating_dishes():
    ctx = dict(CTX, ingredients=["tofu", "spinach", "tomato"], diet_type="vegan", allergies=["gluten", "tree nuts"])
    cards = _cards(ctx)
    assert len(cards) >= 3
    banned = ("roti", "wrap", "tortilla", "noodle", "paneer", "ghee")
    for c in cards:
        assert not any(b in c["name"].lower() for b in banned), c["name"]
        assert not any(any(b in comp["name"].lower() for b in banned) for comp in c["components"]), c["name"]


def test_calorie_target_nudges_portions():
    low = _cards(dict(CTX, targets={"calories": 350}))
    high = _cards(dict(CTX, targets={"calories": 700}))
    assert low[0]["nutrition"]["calories"] < high[0]["nutrition"]["calories"]


def test_user_ingredient_conflicts_are_detected():
    assert rb.check_user_ingredients(["paneer", "rice"], "vegan", [])
    assert rb.check_user_ingredients(["paneer"], None, ["dairy"])
    assert not rb.check_user_ingredients(["tofu", "rice"], "vegan", ["dairy"])


def test_full_recipe_flow_and_serving_scaling():
    ai = MockRecipeAI()
    card = _cards(CTX)[0]
    raw = ai.recipe(CTX, card)
    rec = rb.build_recipe_record(raw, 2, "vegetarian", [])
    assert len(rec["steps"]) >= 5 and rec["ingredients"]

    one = rb.render_recipe(rec)
    four = rb.render_recipe(rec, 4)
    assert abs(four["nutrition"]["total"]["calories"] - 2 * one["nutrition"]["total"]["calories"]) <= 2
    assert abs(four["nutrition"]["per_serving"]["calories"] - one["nutrition"]["per_serving"]["calories"]) <= 1
    assert all(i["display"] for i in one["ingredients"])
    assert one["nutrition"]["is_estimate"] and one["nutrition"]["label"]
    n = one["nutrition"]["per_serving"]
    for k in ("calories", "protein_g", "carbs_g", "fat_g", "fibre_g", "sugar_g", "sodium_mg"):
        assert n[k] > 0, k


def test_target_comparison_is_reported():
    card = _cards(CTX)[0]
    rec = rb.build_recipe_record(MockRecipeAI().recipe(CTX, card), 2, "vegetarian", [])
    out = rb.render_recipe(rec, None, {"calories": 500, "protein_g": 30})
    assert out["target"]["calories"]["target"] == 500 and out["target"]["protein_g"]["actual"] > 0


def test_model_recipe_that_breaks_allergy_is_rejected_even_if_model_claims_otherwise():
    raw = parse_recipe({"title": "Safe Salad", "ingredients": [
        {"name": "spinach", "quantity": 100, "unit": "g"}, {"name": "ghee", "quantity": 1, "unit": "tbsp"}],
        "steps": ["a", "b", "c"]})
    try:
        rb.build_recipe_record(raw, 2, None, ["dairy"])
        assert False, "should have raised"
    except rb.ConstraintViolation as e:
        assert any("ghee" in r for r in e.reasons)


def test_substitutions_that_break_constraints_are_dropped():
    raw = parse_recipe({"title": "Curry", "ingredients": [
        {"name": "spinach", "quantity": 100, "unit": "g"}, {"name": "rice", "quantity": 50, "unit": "g"}],
        "steps": ["a", "b", "c"], "substitutions": ["rice -> quinoa (same weight)", "spinach -> paneer (richer)"]})
    rec = rb.build_recipe_record(raw, 2, None, ["dairy"])
    assert rec["substitutions"] == ["rice → quinoa (same weight)"]


def test_parsers_survive_garbage_and_strip_markup():
    s = parse_suggestions({"suggestions": [
        "junk", {"name": "Bad"}, {"name": "<b>Good</b> Bowl\n{x}", "components": [
            {"name": "paneer + spinach!!", "grams_per_serving": 100}, {"name": "rice", "grams_per_serving": 60}]}]})
    assert len(s) == 1 and "<" not in s[0].name and "{" not in s[0].name and "+" not in s[0].components[0].name
    for bad in (None, {}, {"suggestions": []}, {"suggestions": ["x"]}):
        try:
            parse_suggestions(bad)
            assert False
        except RecipeAIError as e:
            assert e.kind == "bad_output"
    try:
        parse_recipe({"title": "x", "ingredients": [{"name": "a", "quantity": 1, "unit": "g"}], "steps": []})
        assert False
    except RecipeAIError:
        pass


def test_invalid_units_and_quantities_from_model_are_dropped():
    r = parse_recipe({"title": "T", "steps": ["1", "2", "3"], "ingredients": [
        {"name": "rice", "quantity": 100, "unit": "g"}, {"name": "dal", "quantity": 50, "unit": "g"},
        {"name": "magic", "quantity": 1, "unit": "handful"}, {"name": "neg", "quantity": -5, "unit": "g"}]})
    assert [i.name for i in r.ingredients] == ["rice", "dal"]
