import { NavigatorScreenParams } from '@react-navigation/native';
import { RecipeRequest, Suggestion } from '../types/recipe';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type TabParamList = {
  Home: undefined;
  Discover: undefined;
  Log: undefined;
  Planner: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  Onboarding: { edit?: boolean } | undefined;
  ComingSoon: { title: string; emoji: string; phase: string; description: string };
  // Phase 2: recipe experience
  CreateRecipe: undefined;
  RecipeSuggestions: { request: RecipeRequest };
  /** Either open a saved recipe (recipeId) or generate one from a chosen suggestion (request + suggestion). */
  RecipeDetail: { recipeId?: number; request?: RecipeRequest; suggestion?: Suggestion };
  CookingMode: { title: string; steps: string[] };
  SavedRecipes: undefined;
  PantryStash: undefined;
  RecipeVideo: {
    title: string;
    description: string;
    prepMinutes: number;
    cookMinutes: number;
    servings: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    ingredients: { name: string; display: string }[];
    steps: string[];
    tips?: string[];
  };
};
