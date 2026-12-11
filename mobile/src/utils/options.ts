import { ActivityLevel, DietType, Goal, Sex } from '../types';

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'unspecified', label: 'Prefer not to say' },
];
export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; hint: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting', hint: 'Desk job, little exercise' },
  { value: 'light', label: 'Lightly active', hint: 'Walks or exercise 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', hint: 'Exercise 3–5 days a week' },
  { value: 'active', label: 'Very active', hint: 'Hard exercise 6–7 days a week' },
  { value: 'very_active', label: 'Athlete', hint: 'Physical job or twice-a-day training' },
];
export const GOAL_OPTIONS: { value: Goal; label: string }[] = [
  { value: 'healthy', label: 'Eat healthier' },
  { value: 'maintain', label: 'Maintain weight' },
  { value: 'weight_loss', label: 'Lose weight' },
  { value: 'weight_gain', label: 'Gain weight' },
  { value: 'high_protein', label: 'High protein' },
];
export const DIET_OPTIONS: { value: DietType; label: string }[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'eggetarian', label: 'Eggetarian' },
  { value: 'non_vegetarian', label: 'Non-vegetarian' },
  { value: 'vegan', label: 'Vegan' },
];
export const ALLERGEN_OPTIONS = ['peanuts', 'tree nuts', 'dairy', 'gluten', 'soy', 'eggs'];
export const CUISINE_OPTIONS = ['North Indian', 'South Indian', 'Gujarati', 'Bengali', 'Maharashtrian', 'Punjabi', 'Chinese', 'Italian', 'Continental'];

export const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
