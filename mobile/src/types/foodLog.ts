import { Goals } from './index';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodLogEntry {
  id: number;
  user_id: number;
  logged_date: string;
  meal_type: MealType;
  food_name: string;
  food_key: string | null;
  servings: number;
  quantity: number | null;
  unit: string | null;
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  is_estimated: boolean;
  confidence: string;
  created_at: string;
  updated_at: string;
}

export interface NutritionTotals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
}

export interface GoalProgress {
  calories_pct: number;
  protein_pct: number;
  carbs_pct: number;
  fat_pct: number;
}

export interface DailyLogResponse {
  date: string;
  entries: FoodLogEntry[];
  by_meal: Record<MealType, FoodLogEntry[]>;
  totals: NutritionTotals;
  goals: Goals | null;
  progress: GoalProgress;
}

export interface DayAnalytics {
  date: string;
  day_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  logged: boolean;
  goal_calories: number | null;
  calorie_progress_pct: number;
}

export interface WeeklyAnalyticsResponse {
  start_date: string;
  end_date: string;
  days: DayAnalytics[];
  totals: NutritionTotals;
  averages: NutritionTotals;
  logged_days_count: number;
  goals: Goals | null;
  goal_comparison: Record<string, { actual_avg: number; target: number; pct: number }>;
}

export interface FoodLogCreatePayload {
  meal_type: MealType;
  food_name: string;
  servings?: number;
  quantity?: number;
  unit?: string;
  date?: string;
}

export interface FoodLogUpdatePayload {
  meal_type?: MealType;
  food_name?: string;
  servings?: number;
  quantity?: number;
  unit?: string;
  date?: string;
}
