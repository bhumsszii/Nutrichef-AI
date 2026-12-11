import { Recipe, RecipeRequest, RecipeSummary, Suggestion, SuggestionsResponse } from '../types/recipe';
import { request } from './api';

const AI_TIMEOUT_MS = 75000; // Gemini can take 10-30s; the free tier can be slower

export const recipeService = {
  suggestions: (req: RecipeRequest) =>
    request<SuggestionsResponse>('/recipes/suggestions', { method: 'POST', body: req, timeoutMs: AI_TIMEOUT_MS }),

  generate: (req: RecipeRequest, s: Suggestion) =>
    request<Recipe>('/recipes/generate', {
      method: 'POST',
      timeoutMs: AI_TIMEOUT_MS,
      body: {
        ...req,
        suggestion: {
          name: s.name,
          description: s.description,
          cook_time_minutes: s.cook_time_minutes,
          difficulty: s.difficulty,
          components: s.components,
        },
      },
    }),

  get: (id: number, servings?: number) => request<Recipe>(`/recipes/${id}${servings ? `?servings=${servings}` : ''}`),
  addFavorite: (id: number) => request<{ recipe_id: number; is_favorite: boolean }>(`/recipes/${id}/favorite`, { method: 'POST' }),
  removeFavorite: (id: number) => request<{ recipe_id: number; is_favorite: boolean }>(`/recipes/${id}/favorite`, { method: 'DELETE' }),
  favorites: () => request<RecipeSummary[]>('/recipes/favorites'),
};
