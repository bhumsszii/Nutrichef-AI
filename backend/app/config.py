"""Central configuration. All secrets come from environment variables / .env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DEV_SECRET = "change-me-in-development-only"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "NutriChef AI"
    env: str = "development"  # development | production
    database_url: str = "sqlite:///./nutrichef.db"

    jwt_secret: str = DEFAULT_DEV_SECRET
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    refresh_token_days: int = 30
    reset_token_minutes: int = 30

    cors_origins: str = "*"  # comma-separated list in production
    rate_limit_enabled: bool = True
    bcrypt_rounds: int = 12

    # --- Phase 2: AI recipe provider -------------------------------------------------------
    # auto   = Gemini if GEMINI_API_KEY is set, else the deterministic mock (never in production)
    # gemini = require a key;  mock = force mock (development/tests only)
    ai_provider: str = "auto"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.8-flash"
    ai_timeout_seconds: float = 45.0

    # --- Phase 6: ElevenLabs AI Voice Synthesis (Multilingual v2) --------------------------
    elevenlabs_api_key: str | None = "sk_577ebe831b77346fd72da9ff9bcd91fdcd39593d901723fe"
    elevenlabs_voice_id: str = "JBFqnCBsd6RMkjVDRZzb"  # George (Multilingual v2 supported)
    elevenlabs_model_id: str = "eleven_multilingual_v2"

    @property
    def is_production(self) -> bool:
        return self.env.lower() == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
