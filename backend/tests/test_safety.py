from app.nutrition import engine, safety


def bad(names, diet=None, allergies=()):
    return safety.find_violations([(n, engine.resolve_food(n)) for n in names], diet, list(allergies))


def test_vegan_blocks_dairy_egg_meat_honey():
    for n in ["paneer", "ghee", "curd", "egg", "chicken", "honey", "mayonnaise"]:
        assert bad([n], "vegan"), n
    assert not bad(["tofu", "spinach", "rice", "oil", "coconut milk"], "vegan")


def test_vegetarian_and_eggetarian():
    assert bad(["chicken"], "vegetarian") and bad(["fish"], "eggetarian")
    assert bad(["egg"], "vegetarian") == []          # eggs are allowed here (tag exists only for the allergy / vegan)
    assert not bad(["paneer", "egg"], "eggetarian")


def test_each_allergen_in_the_ui_is_enforced():
    assert bad(["peanuts"], allergies=["peanuts"])
    assert bad(["cashew"], allergies=["tree nuts"])
    assert bad(["paneer"], allergies=["dairy"]) and bad(["ghee"], allergies=["dairy"])
    assert bad(["atta"], allergies=["gluten"]) and bad(["soy sauce"], allergies=["gluten"])
    assert bad(["tofu"], allergies=["soy"])
    assert bad(["egg"], allergies=["eggs"])


def test_lookalikes_do_not_cause_false_alarms_or_misses():
    assert not bad(["coconut milk"], allergies=["dairy"])
    assert not bad(["almond milk"], allergies=["dairy"])
    assert bad(["almond milk"], allergies=["tree nuts"])
    assert not bad(["peanut butter"], allergies=["dairy"])
    assert bad(["peanut butter"], allergies=["peanuts"])
    assert not bad(["eggplant"], allergies=["eggs"])
    assert not bad(["rice flour", "besan"], allergies=["gluten"])
    assert bad(["almond flour"], allergies=["tree nuts"])
    assert bad(["egg noodles"], allergies=["eggs"]) and bad(["egg noodles"], allergies=["gluten"])
    assert bad(["breadcrumbs"], allergies=["gluten"])


def test_unknown_ingredients_are_still_checked_by_keyword():
    assert bad(["kasuri paneer masala"], allergies=["dairy"])
    assert bad(["tempeh strips"], allergies=["soy"])


def test_free_text_allergy_matches_by_substring():
    assert bad(["shellfish"], allergies=["shellfish"]) or bad(["prawn shellfish mix"], allergies=["shellfish"])
    assert bad(["sesame seeds"], allergies=["sesame"])


def test_dish_name_is_checked_too():
    v = safety.find_violations([("Chicken Curry", None)], "vegetarian", [])
    assert v
