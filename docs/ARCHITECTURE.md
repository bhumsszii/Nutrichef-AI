# NutriChef AI — Architecture

## 1. Guiding principle: AI for language, code for numbers
| AI (Gemini, later phases) | Deterministic backend |
|---|---|
| recipe ideas, substitutions, meal plans | nutrition & serving maths |
| understanding "5 rotis and paneer curry" | auth, subscriptions, usage limits |
| reading photos / voice | payments, analytics, DB |

Phase 1 already follows this: daily targets come from `app/nutrition/goals.py` (Mifflin-St Jeor), never from an LLM.

## 2. Layout
```
backend/app/
  main.py          app factory, CORS, error handlers, startup checks
  config.py        env-driven settings (secrets never in code)
  api/             thin HTTP routes (auth, users, health)
  schemas/         Pydantic request/response models (validation)
  services/        business logic (auth_service, user_service)
  models/          SQLAlchemy tables
  auth/            password hashing, JWT, FastAPI dependencies
  nutrition/       deterministic nutrition logic
  database/        engine, session, Base
  utils/           error shape, rate limiter, email stub
  ai/ video/ payments/ analytics/   reserved for later phases
mobile/src/
  theme/ context/ services/ navigation/ components/ui/ screens/ utils/ types/
```
Flow of a request: **route → schema validation → service → model/DB → schema response.**

## 3. Auth design
- bcrypt password hashes; password rule enforced on server (and mirrored in the app).
- Access JWT (30 min) + refresh JWT (30 days); each carries `type` and `tv` (token version).
- Logout and password reset bump `token_version`, instantly invalidating all issued tokens.
- Login errors are identical for unknown email / wrong password; forgot-password always answers 202.
- Mobile stores tokens in `expo-secure-store`; the API client refreshes once on expiry (single-flight).
- Limitation: refresh tokens are not rotated per use; per-device revocation would need a sessions table.

## 4. Phase 1 ER diagram
```mermaid
erDiagram
    USERS ||--o| USER_PREFERENCES : has
    USERS ||--o| NUTRITION_GOALS : has
    USERS ||--o| SUBSCRIPTIONS : has
    USERS ||--o{ PASSWORD_RESET_TOKENS : requests
    USERS { int id PK  string email UK  string password_hash  string name  string role  bool is_active  int token_version }
    USER_PREFERENCES { int user_id FK  int age  string sex  float height_cm  float weight_kg  string activity_level  string goal  string diet_type  json allergies  json cuisines  json disliked_foods  int meals_per_day  bool onboarding_completed }
    NUTRITION_GOALS { int user_id FK  int calories  int protein_g  int carbs_g  int fat_g  int fibre_g  bool is_custom  string source }
    SUBSCRIPTIONS { int user_id FK  string plan  string status  datetime current_period_end }
    PASSWORD_RESET_TOKENS { int user_id FK  string token_hash UK  datetime expires_at  datetime used_at }
```
Later phases add: foods, nutrition_data, recipes, recipe_ingredients, recipe_history, favourites, food_logs,
meal_plans/items, grocery_lists/items, generated_videos, payments, ai_usage.

## 5. API (Phase 1)
Errors always look like `{"error": {"code": "...", "message": "..."}}`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | /health | – | API + DB status |
| POST | /auth/register | – | Create account → tokens + profile |
| POST | /auth/login | – | Sign in → tokens + profile |
| POST | /auth/refresh | refresh token in body | New token pair |
| POST | /auth/logout | ✔ | Revoke all sessions (204) |
| POST | /auth/forgot-password | – | Issue reset code (always 202) |
| POST | /auth/reset-password | – | Set new password with code |
| GET | /users/me | ✔ | Profile + preferences + goals + plan |
| PATCH | /users/me | ✔ | Update name |
| DELETE | /users/me | ✔ | Delete account (204) |
| PATCH | /users/me/preferences | ✔ | Partial update; recalculates goals unless custom |
| GET / PUT | /users/me/goals | ✔ | Read / set custom targets |
| POST | /users/me/goals/recalculate | ✔ | Reset targets to calculated |

### Phase 2 additions
| Method | Path | Purpose |
|---|---|---|
| POST | /recipes/suggestions | 3-5 dish cards (name, macros, time, difficulty) from ingredients + preferences |
| POST | /recipes/generate | Full recipe for ONE chosen suggestion; persisted |
| GET | /recipes/favorites | Saved recipes (declared before `/{id}`) |
| GET | /recipes/{id}?servings=N | Recipe, deterministically scaled to N servings (1-12) |
| POST / DELETE | /recipes/{id}/favorite | Save / unsave (idempotent) |

New tables: `recipes` (JSON ingredients/steps; nutrition is recomputed on read), `favourite_recipes` (unique per user+recipe).
Tables are created by the existing startup `create_all`; Phase 1 tables are untouched.

**Phase 2 data flow:** AI proposes names + quantities -> `nutrition/engine.py` resolves foods and converts units with
per-food data -> `nutrition/safety.py` re-checks diet/allergies -> engine computes nutrition -> API response.
The model never supplies nutrition we trust (only an optional per-100g guess for foods missing from our table, labelled `ai_estimate`).
Provider rule: `AI_PROVIDER=auto` uses Gemini when `GEMINI_API_KEY` is set, else a labelled demo mock; the mock is refused when `ENV=production`.

## 6. External services (per spec rule 79) — none needed yet
| Service | Phase | Env var | Cost | Fallback |
|---|---|---|---|---|
| Gemini API | 2+ | `GEMINI_API_KEY`, `GEMINI_MODEL` | free tier, rate-limited | demo mock (dev only); saved recipes keep working |
| Nutrition data (IFCT / Open Food Facts / USDA) | 2–3 | – | free | seeded local table |
| Razorpay | 7 | `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET` | per-transaction fee | Free plan stays usable |
| TTS (Hindi + English) & video (FFmpeg) | 6 | provider key | free options exist | still-image + subtitle video |
| Email (reset codes) | 9 | SMTP / provider key | free tier | console stub (dev only) |

## 7. Roadmap
1 Foundation ✅ · 2 Recipe engine · 3 Food tracking · 4 AI vision/voice · 5 Planning · 6 Video · 7 SaaS · 8 Polish · 9 Deploy · 10 Docs
