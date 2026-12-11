export type Sex = 'male' | 'female' | 'unspecified';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'maintain' | 'weight_loss' | 'weight_gain' | 'healthy' | 'high_protein';
export type DietType = 'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian';

export interface Preferences {
  age: number | null;
  sex: Sex | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: ActivityLevel | null;
  goal: Goal | null;
  diet_type: DietType | null;
  diet_filters: string[];
  allergies: string[];
  cuisines: string[];
  disliked_foods: string[];
  meals_per_day: number;
  language: 'en' | 'hi';
  onboarding_completed: boolean;
}

export type PreferencesPatch = Partial<Preferences>;

export interface Goals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  is_custom: boolean;
  source: 'default' | 'calculated' | 'custom';
}

export interface Me {
  id: number;
  email: string;
  name: string | null;
  role: 'user' | 'admin';
  plan: 'free' | 'pro';
  created_at: string;
  preferences: Preferences | null;
  goals: Goals | null;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: Me;
}
