"""Reference food table used by the deterministic nutrition engine (stdlib only).

IMPORTANT: values are per 100 g and are APPROXIMATE typical figures for common foods, in the range
published by food-composition tables such as IFCT (India) and USDA. They were compiled by hand for this
project and have NOT been audited line by line against a specific table. The app labels every
nutrition result as an estimate. Before production, replace/verify this table against IFCT 2017 / USDA
and keep the same `Food` shape.

Each food also carries measuring data (grams per cup / tbsp / tsp / piece / slice) so we never use
one universal conversion factor, and safety tags (allergens + diet categories).
"""
from dataclasses import dataclass
from typing import Optional

DEFAULT_PREFER = {
    "grain": "cup", "flour": "cup", "pulse": "cup", "oil": "tbsp", "spice": "tsp",
    "liquid": "ml", "sweetener": "tsp", "nut": "g", "dairy": "g", "protein": "g",
    "vegetable": "g", "fruit": "g", "other": "g",
}


@dataclass(frozen=True)
class Food:
    key: str
    name: str
    category: str
    aliases: tuple
    kcal: float
    protein: float
    carbs: float
    fat: float
    fibre: float
    sugar: float
    sodium_mg: float
    tags: frozenset
    g_per_ml: Optional[float]
    g_per_cup: Optional[float]
    g_per_tbsp: Optional[float]
    g_per_tsp: Optional[float]
    g_per_piece: Optional[float]
    g_per_slice: Optional[float]
    piece_name: str
    prefer: str


def _f(key, name, cat, n, aliases=(), tags=(), cup=None, tbsp=None, tsp=None, piece=None,
       slice_=None, density=None, prefer=None, piece_name="piece"):
    kcal, p, c, f, fib, sug, na = n
    if density:
        cup = cup or round(240 * density)
        tbsp = tbsp or round(15 * density, 1)
        tsp = tsp or round(5 * density, 1)
    elif cup:
        tbsp = tbsp or round(cup / 16, 1)
        tsp = tsp or round(cup / 48, 1)
    return Food(key, name, cat, tuple(aliases), kcal, p, c, f, fib, sug, na, frozenset(tags),
                density, cup, tbsp, tsp, piece, slice_, piece_name, prefer or DEFAULT_PREFER.get(cat, "g"))


# n = (kcal, protein, carbs, fat, fibre, sugar, sodium_mg) per 100 g
FOODS = [
    # ---- flours, grains, bread ------------------------------------------------------------
    _f("wheat_flour", "Wheat flour (atta)", "flour", (340, 12, 71, 1.7, 11, 0.4, 2),
       ("atta", "wheat flour", "whole wheat flour", "chapati flour", "whole wheat atta"), ("gluten",), cup=120),
    _f("maida", "Refined flour (maida)", "flour", (364, 10, 76, 1, 2.7, 0.3, 2),
       ("maida", "all purpose flour", "refined flour", "plain flour", "all-purpose flour"), ("gluten",), cup=125),
    _f("besan", "Gram flour (besan)", "flour", (387, 22, 58, 6.7, 11, 11, 64),
       ("besan", "gram flour", "chickpea flour"), cup=92),
    _f("rice_flour", "Rice flour", "flour", (366, 6, 80, 1.4, 2.4, 0.1, 0), ("rice flour",), cup=158),
    _f("semolina", "Semolina (suji/rava)", "flour", (360, 12.7, 73, 1, 3.9, 1.5, 1),
       ("semolina", "suji", "sooji", "rava", "rawa"), ("gluten",), cup=167),
    _f("rice_raw", "Rice, raw", "grain", (350, 7.5, 78, 0.7, 1, 0.1, 5),
       ("rice", "basmati rice", "raw rice", "white rice", "chawal", "basmati", "uncooked rice"), cup=185),
    _f("rice_cooked", "Rice, cooked", "grain", (130, 2.7, 28, 0.3, 0.4, 0, 1),
       ("cooked rice", "steamed rice", "leftover rice", "boiled rice"), cup=158),
    _f("poha", "Flattened rice (poha)", "grain", (346, 6.6, 77, 1.2, 2, 0.5, 10),
       ("poha", "flattened rice", "beaten rice", "aval"), cup=90),
    _f("oats", "Rolled oats", "grain", (380, 13, 67, 7, 10, 1, 6), ("oats", "rolled oats", "oatmeal"), cup=80),
    _f("quinoa", "Quinoa, raw", "grain", (368, 14, 64, 6, 7, 0, 5), ("quinoa",), cup=170),
    _f("pasta", "Pasta, dry", "grain", (371, 13, 75, 1.5, 3.2, 2.7, 6),
       ("pasta", "penne", "spaghetti", "macaroni", "fusilli"), ("gluten",), cup=100),
    _f("noodles", "Noodles, dry", "grain", (360, 11, 72, 2, 3, 2, 400),
       ("noodles", "hakka noodles", "wheat noodles"), ("gluten",), cup=90),
    _f("roti", "Roti / chapati", "grain", (297, 9.8, 46, 7.5, 4.5, 1, 200),
       ("roti", "chapati", "chapatti", "phulka", "fulka"), ("gluten",), piece=40, prefer="piece", piece_name="roti"),
    _f("paratha", "Paratha", "grain", (320, 7.0, 45, 12.0, 4.0, 1.0, 220),
       ("paratha", "plain paratha", "aloo paratha"), ("gluten",), piece=60, prefer="piece", piece_name="paratha"),
    _f("idli", "Idli", "grain", (140, 4.5, 28, 0.8, 1.5, 0.2, 120),
       ("idli", "idlis", "steamed idli"), piece=50, prefer="piece", piece_name="idli"),
    _f("dosa", "Dosa", "grain", (165, 4.2, 29, 3.8, 1.8, 0.5, 150),
       ("dosa", "plain dosa", "sada dosa", "dosai", "masala dosa"), piece=80, prefer="piece", piece_name="dosa"),
    _f("upma", "Upma", "grain", (150, 3.5, 22, 5.5, 2.0, 0.5, 160),
       ("upma", "rava upma", "sooji upma"), ("gluten",), cup=160, piece=160, piece_name="bowl", prefer="cup"),
    _f("khichdi", "Khichdi", "grain", (120, 4.0, 21, 2.2, 2.0, 0.2, 150),
       ("khichdi", "khichuri", "moong dal khichdi"), cup=200, piece=200, piece_name="bowl", prefer="cup"),
    _f("poha_cooked", "Poha (cooked / prepared)", "grain", (160, 3.2, 32, 2.5, 1.8, 0.5, 180),
       ("cooked poha", "kanda poha", "batata poha", "poha plate"), cup=150, piece=150, piece_name="plate", prefer="cup"),
    _f("tortilla", "Wheat tortilla / wrap", "grain", (310, 8.5, 51, 8, 3, 3, 600),
       ("tortilla", "wrap", "wheat tortilla", "whole wheat tortilla", "wraps"), ("gluten",),
       piece=60, prefer="piece", piece_name="tortilla"),
    _f("bread", "Whole wheat bread", "grain", (250, 12, 43, 3.5, 6, 5, 450),
       ("bread", "whole wheat bread", "brown bread", "bread slice", "white bread"), ("gluten",),
       slice_=30, prefer="slice"),
    # ---- pulses, legumes, nuts, seeds -----------------------------------------------------
    _f("dal_cooked", "Dal (cooked)", "pulse", (105, 6.5, 15, 2.5, 4, 0.5, 180),
       ("dal", "cooked dal", "dal tadka", "yellow dal", "toor dal cooked", "moong dal cooked", "dhal", "daal", "sambar"),
       cup=200, piece=150, piece_name="bowl"),
    _f("toor_dal", "Toor dal, raw", "pulse", (343, 22, 63, 1.5, 15, 3, 20),
       ("toor dal", "arhar dal", "tuvar dal", "toor", "pigeon pea", "tur dal"), cup=200),
    _f("moong_dal", "Moong dal, raw", "pulse", (347, 24, 63, 1.2, 16, 6, 15),
       ("moong dal", "mung dal", "moong", "green gram", "yellow moong dal"), cup=200),
    _f("masoor_dal", "Masoor dal, raw", "pulse", (352, 25, 60, 1.1, 11, 2, 6),
       ("masoor dal", "red lentils", "masoor", "red lentil"), cup=192),
    _f("chana_dal", "Chana dal, raw", "pulse", (360, 21, 60, 5.3, 11, 2, 20), ("chana dal", "split chickpeas"), cup=200),
    _f("chickpeas_dry", "Chickpeas (chana), dry", "pulse", (364, 19, 61, 6, 17, 11, 24),
       ("chickpeas", "chana", "kabuli chana", "chole", "garbanzo beans", "dry chickpeas", "kala chana"), cup=200),
    _f("chickpeas_cooked", "Chickpeas, cooked", "pulse", (164, 9, 27, 2.6, 7.6, 4.8, 7),
       ("cooked chickpeas", "boiled chickpeas", "canned chickpeas", "boiled chana"), cup=164),
    _f("rajma", "Rajma, dry", "pulse", (333, 24, 60, 0.8, 25, 2, 24),
       ("rajma", "kidney beans", "red kidney beans"), cup=190),
    _f("soya_chunks", "Soya chunks, dry", "protein", (345, 52, 33, 0.5, 13, 0, 20),
       ("soya chunks", "soy chunks", "meal maker", "nutrela", "soya nuggets"), ("soy",), cup=40),
    _f("peanuts", "Peanuts", "nut", (567, 26, 16, 49, 8.5, 4, 18), ("peanuts", "peanut", "groundnut", "groundnuts", "moongphali"),
       ("peanuts",), cup=146),
    _f("cashew", "Cashew nuts", "nut", (553, 18, 30, 44, 3.3, 6, 12), ("cashew", "cashews", "cashew nuts", "kaju"),
       ("tree nuts",), cup=130),
    _f("almonds", "Almonds", "nut", (579, 21, 22, 50, 12.5, 4, 1), ("almonds", "almond", "badam"), ("tree nuts",), cup=143),
    _f("peanut_butter", "Peanut butter", "nut", (588, 25, 20, 50, 6, 9, 17), ("peanut butter",), ("peanuts",), tbsp=16, cup=256),
    _f("sesame", "Sesame seeds", "nut", (573, 18, 23, 50, 12, 0.3, 11), ("sesame seeds", "sesame", "til"), tbsp=9, tsp=3, cup=144),
    # ---- dairy, eggs, protein ------------------------------------------------------------
    _f("paneer", "Paneer", "protein", (296, 18, 3.4, 22, 0, 2.6, 22),
       ("paneer", "cottage cheese", "indian cottage cheese"), ("dairy",), cup=225),
    _f("tofu", "Tofu, firm", "protein", (144, 17, 3, 9, 2, 0.6, 14), ("tofu", "soya paneer", "bean curd"), ("soy",), cup=252),
    _f("egg", "Egg", "protein", (143, 12.6, 0.7, 9.5, 0, 0.4, 142), ("egg", "eggs", "anda", "whole egg"),
       ("eggs",), piece=50, prefer="piece", piece_name="egg"),
    _f("chicken", "Chicken breast, raw", "protein", (120, 22.5, 0, 2.6, 0, 0, 45),
       ("chicken", "chicken breast", "boneless chicken", "chicken pieces"), ("meat",)),
    _f("fish", "Fish, raw", "protein", (110, 20, 0, 3, 0, 0, 60), ("fish", "fish fillet", "rohu", "basa", "surmai"), ("fish",)),
    _f("milk", "Milk, full-fat", "dairy", (61, 3.2, 4.8, 3.3, 0, 5, 43), ("milk", "whole milk", "full fat milk", "doodh", "toned milk"),
       ("dairy",), density=1.03, prefer="ml"),
    _f("curd", "Curd / plain yogurt", "dairy", (61, 3.5, 4.7, 3.3, 0, 4.7, 46),
       ("curd", "dahi", "yogurt", "yoghurt", "plain yogurt", "plain curd"), ("dairy",), cup=245),
    _f("greek_yogurt", "Greek yogurt", "dairy", (97, 9, 3.9, 5, 0, 3.6, 35), ("greek yogurt", "greek yoghurt", "hung curd"),
       ("dairy",), cup=245),
    _f("cheese", "Cheese (mozzarella/cheddar)", "dairy", (300, 25, 2.5, 22, 0, 1, 600),
       ("cheese", "mozzarella", "cheddar", "processed cheese", "cheese slice"), ("dairy",), cup=112, slice_=20),
    _f("ghee", "Ghee", "oil", (898, 0, 0, 99.8, 0, 0, 0), ("ghee", "clarified butter"), ("dairy",), tbsp=14, tsp=4.7, density=0.91),
    _f("butter", "Butter", "oil", (717, 0.9, 0.1, 81, 0, 0.1, 600), ("butter", "salted butter", "unsalted butter", "makhan"),
       ("dairy",), tbsp=14, tsp=4.7, density=0.95),
    _f("cream", "Cream", "dairy", (340, 2, 3, 36, 0, 3, 38), ("cream", "fresh cream", "malai", "heavy cream", "whipping cream"),
       ("dairy",), density=1.0, prefer="ml"),
    _f("coconut_milk", "Coconut milk", "liquid", (197, 2, 2.8, 21, 0, 2.8, 13), ("coconut milk", "coconut cream"), density=1.0),
    # ---- oils, sweeteners, condiments ----------------------------------------------------
    _f("oil", "Cooking oil", "oil", (884, 0, 0, 100, 0, 0, 0),
       ("oil", "vegetable oil", "cooking oil", "refined oil", "sunflower oil", "mustard oil", "olive oil",
        "coconut oil", "groundnut oil", "rice bran oil", "canola oil"), density=0.92),
    _f("sugar", "Sugar", "sweetener", (387, 0, 100, 0, 0, 100, 1), ("sugar", "cheeni", "white sugar"), tsp=4.2, tbsp=12.5, cup=200),
    _f("jaggery", "Jaggery", "sweetener", (383, 0.4, 98, 0.1, 0, 85, 30), ("jaggery", "gur", "gud"), tsp=5, tbsp=15, cup=180),
    _f("honey", "Honey", "sweetener", (304, 0.3, 82, 0, 0.2, 82, 4), ("honey", "shahad"), ("honey",), tbsp=21, tsp=7, cup=340),
    _f("salt", "Salt", "spice", (0, 0, 0, 0, 0, 0, 38758), ("salt", "namak", "rock salt", "table salt"), tsp=6, tbsp=18),
    _f("soy_sauce", "Soy sauce", "liquid", (53, 8, 5, 0.6, 0.8, 0.4, 5493), ("soy sauce", "soya sauce"), ("soy", "gluten"), density=1.17),
    _f("lemon_juice", "Lemon juice", "liquid", (22, 0.4, 6.9, 0.2, 0.3, 2.5, 1), ("lemon juice", "lemon", "lime", "nimbu", "lime juice"),
       density=1.03),
    _f("water", "Water", "liquid", (0, 0, 0, 0, 0, 0, 0), ("water", "warm water", "hot water"), density=1.0),
    # ---- spices (per 100 g; used in small amounts) --------------------------------------
    _f("turmeric", "Turmeric powder", "spice", (312, 9.7, 67, 3.3, 22.7, 3.2, 27), ("turmeric", "turmeric powder", "haldi"), tsp=3),
    _f("chilli_powder", "Red chilli powder", "spice", (282, 12, 50, 14, 35, 7, 30),
       ("red chilli powder", "chilli powder", "chili powder", "red chili powder", "lal mirch", "kashmiri chilli powder"), tsp=2.5),
    _f("coriander_powder", "Coriander powder", "spice", (298, 12, 55, 18, 42, 0, 35),
       ("coriander powder", "dhania powder", "ground coriander"), tsp=2),
    _f("cumin", "Cumin seeds", "spice", (375, 18, 44, 22, 11, 2.3, 168),
       ("cumin", "cumin seeds", "jeera", "cumin powder", "jeera powder"), tsp=2),
    _f("garam_masala", "Garam masala", "spice", (350, 12, 50, 15, 30, 2, 80), ("garam masala",), tsp=2.5),
    _f("black_pepper", "Black pepper", "spice", (251, 10, 64, 3.3, 25, 0.6, 20),
       ("black pepper", "pepper", "kali mirch", "pepper powder"), tsp=2.3),
    _f("mustard_seeds", "Mustard seeds", "spice", (508, 26, 28, 36, 12, 6, 13), ("mustard seeds", "mustard", "rai", "sarson"), tsp=3.3),
    # ---- vegetables ----------------------------------------------------------------------
    _f("spinach", "Spinach (palak)", "vegetable", (23, 2.9, 3.6, 0.4, 2.2, 0.4, 79), ("spinach", "palak", "baby spinach"), cup=30),
    _f("tomato", "Tomato", "vegetable", (18, 0.9, 3.9, 0.2, 1.2, 2.6, 5), ("tomato", "tamatar", "tomatoes"),
       cup=180, piece=100, prefer="piece", piece_name="medium tomato"),
    _f("onion", "Onion", "vegetable", (40, 1.1, 9.3, 0.1, 1.7, 4.2, 4), ("onion", "pyaz", "pyaaz", "onions", "red onion", "white onion"),
       cup=160, piece=110, prefer="piece", piece_name="medium onion"),
    _f("potato", "Potato", "vegetable", (77, 2, 17, 0.1, 2.2, 0.8, 6), ("potato", "aloo", "potatoes", "boiled potato"),
       cup=150, piece=150, prefer="piece", piece_name="medium potato"),
    _f("sweet_potato", "Sweet potato", "vegetable", (86, 1.6, 20, 0.1, 3, 4.2, 55), ("sweet potato", "shakarkandi"), piece=130),
    _f("cauliflower", "Cauliflower", "vegetable", (25, 1.9, 5, 0.3, 2, 1.9, 30), ("cauliflower", "gobi", "phool gobi"), cup=100),
    _f("cabbage", "Cabbage", "vegetable", (25, 1.3, 5.8, 0.1, 2.5, 3.2, 18), ("cabbage", "patta gobi", "band gobi"), cup=70),
    _f("carrot", "Carrot", "vegetable", (41, 0.9, 9.6, 0.2, 2.8, 4.7, 69), ("carrot", "gajar", "carrots"), cup=128, piece=70, piece_name="carrot"),
    _f("capsicum", "Capsicum / bell pepper", "vegetable", (31, 1, 6, 0.3, 2.1, 4.2, 4),
       ("capsicum", "bell pepper", "shimla mirch", "green capsicum", "red bell pepper"), cup=120, piece=120, prefer="piece", piece_name="capsicum"),
    _f("peas", "Green peas", "vegetable", (81, 5.4, 14, 0.4, 5.7, 5.7, 5), ("peas", "green peas", "matar", "frozen peas"), cup=145),
    _f("brinjal", "Brinjal / eggplant", "vegetable", (25, 1, 6, 0.2, 3, 3.5, 2), ("brinjal", "baingan", "eggplant", "aubergine"),
       cup=82, piece=200, piece_name="brinjal"),
    _f("okra", "Okra (bhindi)", "vegetable", (33, 1.9, 7.5, 0.2, 3.2, 1.5, 7), ("okra", "bhindi", "lady finger", "ladyfinger"), cup=100),
    _f("cucumber", "Cucumber", "vegetable", (15, 0.7, 3.6, 0.1, 0.5, 1.7, 2), ("cucumber", "kheera"), cup=104, piece=200, piece_name="cucumber"),
    _f("green_beans", "Green beans", "vegetable", (31, 1.8, 7, 0.2, 3.4, 3.3, 6), ("green beans", "french beans", "beans"), cup=100),
    _f("mushroom", "Mushrooms", "vegetable", (22, 3.1, 3.3, 0.3, 1, 2, 5), ("mushroom", "mushrooms", "button mushroom"), cup=70),
    _f("broccoli", "Broccoli", "vegetable", (34, 2.8, 6.6, 0.4, 2.6, 1.7, 33), ("broccoli",), cup=91),
    _f("sweet_corn", "Sweet corn", "vegetable", (86, 3.2, 19, 1.2, 2.7, 6.3, 15), ("sweet corn", "corn", "corn kernels", "makai"), cup=145),
    _f("bottle_gourd", "Bottle gourd (lauki)", "vegetable", (14, 0.6, 3.4, 0.1, 0.5, 2.5, 2), ("bottle gourd", "lauki", "dudhi", "doodhi"), cup=116),
    _f("methi", "Fenugreek leaves (methi)", "vegetable", (49, 4.4, 6, 0.9, 1.1, 0, 76), ("methi", "fenugreek leaves", "fresh methi"), cup=30),
    _f("coriander_leaves", "Coriander leaves", "vegetable", (23, 2.1, 3.7, 0.5, 2.8, 0.9, 46),
       ("coriander leaves", "cilantro", "dhania", "fresh coriander", "coriander"), cup=16, tbsp=1),
    _f("garlic", "Garlic", "vegetable", (149, 6.4, 33, 0.5, 2.1, 1, 17), ("garlic", "lehsun", "garlic cloves", "garlic clove"),
       tsp=3, piece=3, prefer="piece", piece_name="garlic clove"),
    _f("ginger", "Ginger", "vegetable", (80, 1.8, 18, 0.8, 2, 1.7, 13), ("ginger", "adrak", "fresh ginger"), tsp=2.4),
    _f("green_chilli", "Green chilli", "vegetable", (40, 2, 9, 0.2, 1.5, 5, 7), ("green chilli", "green chili", "hari mirch", "chilli", "chili", "green chillies"),
       piece=5, prefer="piece", piece_name="green chilli"),
    # ---- fruit ---------------------------------------------------------------------------
    _f("banana", "Banana", "fruit", (89, 1.1, 23, 0.3, 2.6, 12, 1), ("banana", "kela"), piece=120, prefer="piece", piece_name="banana"),
    _f("apple", "Apple", "fruit", (52, 0.3, 14, 0.2, 2.4, 10, 1), ("apple", "seb"), piece=180, prefer="piece", piece_name="apple"),
    _f("mango", "Mango", "fruit", (60, 0.8, 15, 0.4, 1.6, 14, 1), ("mango", "aam"), cup=165, piece=200, piece_name="mango"),
]

FOOD_BY_KEY = {f.key: f for f in FOODS}
