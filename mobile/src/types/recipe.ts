import { DietType } from './index';

export interface RecipeTargets {
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
}

/** Everything the user chose on the Create Recipe screen. Sent to both suggestion and generate endpoints. */
export interface RecipeRequest {
  ingredients: string[];
  servings: number;
  diet_type: DietType | null;
  cuisine: string | null;
  allergies: string[];
  targets: RecipeTargets | null;
}

export interface Component {
  name: string;
  grams_per_serving: number;
}

export interface Suggestion {
  name: string;
  description: string;
  cook_time_minutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  main_ingredients: string[];
  components: Component[];
  nutrition: { calories: number; protein_g: number; carbs_g: number; fat_g: number };
  confidence: 'good' | 'fair' | 'low';
}

export interface SuggestionsResponse {
  suggestions: Suggestion[];
  source: 'gemini' | 'mock';
  disclaimer: string;
}

export interface NutritionValues {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number;
  sodium_mg: number;
}

export interface NutritionBlock {
  per_serving: NutritionValues;
  total: NutritionValues;
  confidence: 'good' | 'fair' | 'low';
  label: string;
  notes: string[];
  coverage_pct: number;
  is_estimate: boolean;
}

export interface RecipeIngredient {
  name: string;
  display: string;
  grams: number;
  source: 'database' | 'ai_estimate' | 'unmatched';
  note: string | null;
}

export interface Recipe {
  id: number;
  title: string;
  description: string;
  servings: number;
  base_servings: number;
  prep_minutes: number;
  cook_minutes: number;
  difficulty: string;
  cuisine: string | null;
  diet_type: string | null;
  ingredients: RecipeIngredient[];
  steps: string[];
  tips: string[];
  substitutions: string[];
  nutrition: NutritionBlock;
  target: Record<string, { target: number; actual: number }> | null;
  is_favorite: boolean;
  source: 'gemini' | 'mock';
  safety_note: string;
  created_at: string;
}

export interface RecipeSummary {
  id: number;
  title: string;
  description: string;
  difficulty: string;
  total_minutes: number;
  servings: number;
  calories: number;
  protein_g: number;
  source: 'gemini' | 'mock';
  saved_at: string;
}
