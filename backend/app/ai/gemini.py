"""Google Gemini provider (REST, via httpx). Needs GEMINI_API_KEY. Free tier is rate-limited."""
import json
import re
from typing import Any, Dict, List, Optional

from app.ai.base import RawRecipe, RawSuggestion, RecipeAIError, parse_recipe, parse_suggestions
from app.ai.prompts import recipe_prompt, suggestions_prompt

_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


class GeminiRecipeAI:
    source = "gemini"

    def __init__(self, api_key: str, model: str, timeout: float = 45.0):
        self.api_key, self.model, self.timeout = api_key, model, timeout

    def _generate(self, prompt: str, temperature: float) -> Any:
        import httpx  # imported lazily so the rest of the app works without it
        import time

        body = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": temperature, "responseMimeType": "application/json"},
        }
        last_error = None
        for attempt in range(2):
            try:
                r = httpx.post(
                    _URL.format(model=self.model),
                    json=body,
                    timeout=self.timeout,
                    headers={"x-goog-api-key": self.api_key, "Content-Type": "application/json"},
                )
            except httpx.TimeoutException:
                last_error = RecipeAIError("timeout", "Gemini timed out")
                time.sleep(1.0)
                continue
            except httpx.HTTPError:
                last_error = RecipeAIError("unavailable", "Gemini unreachable")
                time.sleep(1.0)
                continue

            if r.status_code == 429:
                last_error = RecipeAIError("rate_limited", "Gemini rate limit")
                time.sleep(2.0)
                continue
            if r.status_code >= 500:
                last_error = RecipeAIError("unavailable", f"Gemini HTTP {r.status_code}")
                time.sleep(1.5)
                continue
            if r.status_code >= 400:
                raise RecipeAIError("unavailable", f"Gemini HTTP {r.status_code}")

            try:
                text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
            except (KeyError, IndexError, ValueError):
                raise RecipeAIError("bad_output", "empty Gemini response")
            text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
            try:
                return json.loads(text)
            except ValueError:
                raise RecipeAIError("bad_output", "Gemini returned invalid JSON")

        raise last_error or RecipeAIError("unavailable", "Gemini service unavailable")

    def _with_retry(self, prompt: str, temperature: float, parser):
        try:
            return parser(self._generate(prompt, temperature))
        except RecipeAIError as e:
            if e.kind == "bad_output":
                return parser(self._generate(prompt, 0.3))  # one retry, cooler
            raise

    def suggest(self, ctx: Dict[str, Any]) -> List[RawSuggestion]:
        from app.config import get_settings
        from app.ai.mock import MockRecipeAI

        try:
            res = self._with_retry(suggestions_prompt(ctx), 0.9, parse_suggestions)
            self.source = "gemini"
            return res
        except RecipeAIError:
            if not get_settings().is_production:
                self.source = "mock"
                return MockRecipeAI().suggest(ctx)
            raise

    def recipe(self, ctx: Dict[str, Any], suggestion: Dict[str, Any], avoid: Optional[List[str]] = None) -> RawRecipe:
        from app.config import get_settings
        from app.ai.mock import MockRecipeAI

        try:
            res = self._with_retry(recipe_prompt(ctx, suggestion, avoid), 0.5, parse_recipe)
            self.source = "gemini"
            return res
        except RecipeAIError:
            if not get_settings().is_production:
                self.source = "mock"
                return MockRecipeAI().recipe(ctx, suggestion, avoid)
            raise
