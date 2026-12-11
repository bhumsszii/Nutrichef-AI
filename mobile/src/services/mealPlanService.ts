import { request } from './api';
import { FoodLogEntry } from '../types/foodLog';
import { GroceryList, MealPlan } from '../types/mealPlan';

export const mealPlanService = {
  getActivePlan(): Promise<MealPlan> {
    return request<MealPlan>('/meal-plans/active');
  },

  createPlan(durationDays: number, targetCalories?: number, targetProteinG?: number): Promise<MealPlan> {
    return request<MealPlan>('/meal-plans', {
      method: 'POST',
      body: {
        duration_days: durationDays,
        target_calories: targetCalories,
        target_protein_g: targetProteinG,
      },
    });
  },

  logPlannedMeal(dayNumber: number, mealId: string, date?: string): Promise<FoodLogEntry> {
    return request<FoodLogEntry>('/meal-plans/log-meal', {
      method: 'POST',
      body: { day_number: dayNumber, meal_id: mealId, date },
    });
  },

  swapMeal(dayNumber: number, mealId: string): Promise<MealPlan> {
    return request<MealPlan>('/meal-plans/swap-meal', {
      method: 'POST',
      body: { day_number: dayNumber, meal_id: mealId },
    });
  },

  getGroceryList(): Promise<GroceryList> {
    return request<GroceryList>('/groceries');
  },

  updateGroceryItem(itemId: string, checked?: boolean, quantity?: number): Promise<GroceryList> {
    return request<GroceryList>(`/groceries/items/${itemId}`, {
      method: 'PATCH',
      body: { checked, quantity },
    });
  },

  addGroceryItem(name: string, quantity: number = 1, unit: string = 'item', category: string = 'Other'): Promise<GroceryList> {
    return request<GroceryList>('/groceries/items', {
      method: 'POST',
      body: { name, quantity, unit, category },
    });
  },

  clearCompletedGroceries(): Promise<GroceryList> {
    return request<GroceryList>('/groceries/clear-completed', {
      method: 'POST',
    });
  },
};
