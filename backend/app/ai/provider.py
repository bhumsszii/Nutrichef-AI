"""Chooses the AI provider. Rule: a mock can never answer in production."""
from app.ai.base import RecipeAI
from app.ai.gemini import GeminiRecipeAI
from app.ai.mock import MockRecipeAI
from app.config import get_settings
from app.utils.errors import AppError


def get_recipe_ai() -> RecipeAI:
    s = get_settings()
    provider = s.ai_provider.lower()
    has_key = bool(s.gemini_api_key)

    if provider == "gemini" or (provider == "auto" and has_key):
        if not has_key:
            raise AppError(503, "ai_not_configured", "Recipe generation isn't available right now. Please try again later.")
        return GeminiRecipeAI(s.gemini_api_key, s.gemini_model, s.ai_timeout_seconds)

    if provider in ("mock", "auto") and not s.is_production:
        return MockRecipeAI()

    raise AppError(503, "ai_not_configured", "Recipe generation isn't available right now. Please try again later.")
