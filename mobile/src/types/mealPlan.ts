import { MealType } from './foodLog';

export interface PlannedIngredient {
  name: string;
  quantity: number;
  unit: string;
  category?: string;
  food_key?: string | null;
}

export interface PlannedMeal {
  id: string;
  meal_type: MealType;
  dish_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  ingredients: PlannedIngredient[];
  logged: boolean;
}

export interface PlannedDay {
  day_number: number;
  day_name: string;
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  meals: PlannedMeal[];
}

export interface MealPlan {
  id: number;
  title: string;
  duration_days: number;
  daily_calorie_target: number;
  daily_protein_target: number;
  daily_carbs_target: number;
  daily_fat_target: number;
  days: PlannedDay[];
  is_active: boolean;
  created_at: string;
}

export interface GroceryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  checked: boolean;
}

export interface GroceryList {
  id: number;
  title: string;
  meal_plan_id?: number | null;
  items: GroceryItem[];
  total_items: number;
  completed_items: number;
  updated_at: string;
}
