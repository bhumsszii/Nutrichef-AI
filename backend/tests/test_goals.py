from app.nutrition.goals import DEFAULT_TARGETS, calculate_targets


def test_defaults_when_metrics_missing():
    assert calculate_targets(None, None, None, None, None, None) == DEFAULT_TARGETS
    assert calculate_targets(30, "male", None, 70, "moderate", "maintain").source == "default"


def test_maintenance_matches_mifflin_st_jeor():
    # BMR = 10*70 + 6.25*175 - 5*30 + 5 = 1648.75 ; x1.55 = 2555.6 -> 2560
    t = calculate_targets(30, "male", 175, 70, "moderate", "maintain")
    assert t.calories == 2560
    assert t.source == "calculated"


def test_weight_loss_is_500_below_maintenance():
    maintain = calculate_targets(30, "male", 175, 70, "moderate", "maintain")
    loss = calculate_targets(30, "male", 175, 70, "moderate", "weight_loss")
    assert abs((maintain.calories - loss.calories) - 500) <= 10


def test_high_protein_has_more_protein_than_maintain():
    base = calculate_targets(28, "female", 162, 58, "light", "maintain")
    high = calculate_targets(28, "female", 162, 58, "light", "high_protein")
    assert high.protein_g > base.protein_g


def test_calorie_floor_applies():
    t = calculate_targets(70, "female", 150, 40, "sedentary", "weight_loss")
    assert t.calories >= 1200


def test_macros_roughly_add_up_to_calories():
    t = calculate_targets(25, "male", 180, 80, "active", "maintain")
    energy = t.protein_g * 4 + t.carbs_g * 4 + t.fat_g * 9
    assert abs(energy - t.calories) < 40
