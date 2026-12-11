# Phase 2 — manual test checklist

Setup: backend running (`uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`), app running (`npx expo start`).
Optional: put `GEMINI_API_KEY` in `backend/.env` and restart to test with the real AI. Without it you will see a "Demo mode" banner.

**Regression (Phase 1 must still work)**
1. Log in, restart the app (stays signed in). 2. Home shows greeting, rings, targets. 3. Profile → Edit details saves. 4. Sign out / in works.

**Create Recipe**
1. Home → Create Recipe. Tap "Try: Paneer, Spinach, Tomato, Onion": four animated chips appear. Remove one with its ✕.
2. Type `kohlrabi, tofu` + Add. Duplicate `Tofu` is ignored. Type `bad<>name` → inline error.
3. Servings: 1–4, "5+" shows a stepper (5–12). Diet/allergies are prefilled from your profile.
4. Nutrition goal: type calories 500, protein 30; or tap "Use my daily targets, split per meal".
5. With no ingredients the "Generate Recipes ✨" button is disabled.

**Suggestions**
1. Tap Generate: skeleton cards + rotating status lines, then 3–5 cards (name, kcal/P/C/F, time, difficulty).
2. Set diet Vegan with Paneer → clear "ingredients don't fit your diet" message and an Edit button (no AI call wasted).
3. Allergy Dairy + Paneer → same. Vegan + Gluten + Tree nuts with tofu/spinach → no roti/wrap/paneer dishes.
4. Turn on airplane mode → friendly network error with retry. "Show different ideas" reloads.

**Full recipe**
1. Tap a card → recipe loads (skeleton, then content). Check title, prep/cook/level, ingredients like "1 cup / 120 g" or "2 eggs / 100 g".
2. Nutrition card: kcal, rings (% of your daily goal), fibre/sugar/sodium, "Estimate" badge, target-vs-recipe if you set goals.
3. Servings 2 → 4: ingredients and *total* nutrition double, per-serving stays the same.
4. Heart: saves; Profile → Saved recipes (or heart in Create Recipe header) lists it; tap reopens it; unsave and return → list updates.
5. Start cooking: big text, Next/Previous, progress bar, screen stays awake, "Enjoy your meal!" at the end.
6. "Create AI Video 🎬" → "Phase 6" placeholder.
7. Dark mode: switch in Profile and recheck all screens.
