import { Ionicons } from '@expo/vector-icons';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { foodLogService } from '../../services/foodLogService';
import { radius } from '../../theme/tokens';
import { RecipeRequest, Suggestion } from '../../types/recipe';
import { getLocalDateString } from '../../utils/date';

interface CuratedRecipe {
  id: string;
  emoji: string;
  title: string;
  description: string;
  cuisine: string;
  category: string;
  cookTime: number;
  difficulty: 'Easy' | 'Medium';
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  ingredients: string[];
}

const CURATED_RECIPES: CuratedRecipe[] = [
  {
    id: 'c1',
    emoji: '🥘',
    title: 'Palak Paneer with Roti',
    description: 'Fresh cottage cheese cubes in a spiced vibrant spinach gravy served with hot rotis.',
    cuisine: 'North Indian',
    category: 'High Protein',
    cookTime: 25,
    difficulty: 'Easy',
    calories: 460,
    protein_g: 24,
    carbs_g: 52,
    fat_g: 18,
    ingredients: ['paneer', 'spinach', 'onion', 'tomato', 'garlic', 'whole wheat flour'],
  },
  {
    id: 'c2',
    emoji: '🍛',
    title: 'Rajma Masala with Steamed Rice',
    description: 'Slow-cooked red kidney beans in thick onion-tomato gravy paired with fluffy basmati rice.',
    cuisine: 'North Indian',
    category: 'Comfort Food',
    cookTime: 35,
    difficulty: 'Medium',
    calories: 520,
    protein_g: 21,
    carbs_g: 82,
    fat_g: 10,
    ingredients: ['rajma', 'rice', 'onion', 'tomato', 'ginger', 'garlic'],
  },
  {
    id: 'c3',
    emoji: '🌯',
    title: 'Paneer Bhurji Whole Wheat Wrap',
    description: 'Scrambled paneer tossed with capsicum and spices rolled into a soft warm wrap.',
    cuisine: 'North Indian',
    category: 'High Protein',
    cookTime: 15,
    difficulty: 'Easy',
    calories: 420,
    protein_g: 26,
    carbs_g: 44,
    fat_g: 16,
    ingredients: ['paneer', 'capsicum', 'onion', 'roti', 'green chilli'],
  },
  {
    id: 'c4',
    emoji: '🥞',
    title: 'Steamed Idli with Sambar & Chutney',
    description: 'Fermented lentil and rice cakes with a rich vegetable stew and fresh coconut dip.',
    cuisine: 'South Indian',
    category: 'Under 400 kcal',
    cookTime: 20,
    difficulty: 'Easy',
    calories: 320,
    protein_g: 11,
    carbs_g: 58,
    fat_g: 6,
    ingredients: ['idli', 'toor dal', 'mixed vegetables', 'coconut', 'mustard seeds'],
  },
  {
    id: 'c5',
    emoji: '🍲',
    title: 'Moong Dal Khichdi with Curd',
    description: 'Healing one-pot dish of yellow moong lentils, rice, mild cumin tadka, and cooling dahi.',
    cuisine: 'North Indian',
    category: 'Under 400 kcal',
    cookTime: 25,
    difficulty: 'Easy',
    calories: 380,
    protein_g: 15,
    carbs_g: 64,
    fat_g: 8,
    ingredients: ['moong dal', 'rice', 'ghee', 'cumin', 'curd'],
  },
  {
    id: 'c6',
    emoji: '🥣',
    title: 'Indori Poha with Peanuts & Sev',
    description: 'Light flattened rice tempered with mustard seeds, crunchy peanuts, and lemon.',
    cuisine: 'Gujarati',
    category: 'Quick & Easy',
    cookTime: 12,
    difficulty: 'Easy',
    calories: 310,
    protein_g: 8,
    carbs_g: 54,
    fat_g: 8,
    ingredients: ['poha', 'peanuts', 'onion', 'green chilli', 'mustard seeds', 'lemon'],
  },
  {
    id: 'c7',
    emoji: '🥗',
    title: 'Sprouted Moong & Pomegranate Salad',
    description: 'Protein-packed live sprouts with ruby pomegranate pearls, lemon, and chaat masala.',
    cuisine: 'Continental',
    category: 'Under 400 kcal',
    cookTime: 10,
    difficulty: 'Easy',
    calories: 190,
    protein_g: 12,
    carbs_g: 32,
    fat_g: 2,
    ingredients: ['sprouted moong', 'pomegranate', 'cucumber', 'lemon', 'chaat masala'],
  },
  {
    id: 'c8',
    emoji: '🫓',
    title: 'Aloo Gobi Matar with Phulka',
    description: 'Homestyle spiced potatoes, cauliflower florets, and green peas with 2 soft phulkas.',
    cuisine: 'Punjabi',
    category: 'Comfort Food',
    cookTime: 25,
    difficulty: 'Medium',
    calories: 440,
    protein_g: 14,
    carbs_g: 68,
    fat_g: 12,
    ingredients: ['cauliflower', 'potato', 'green peas', 'roti', 'tomato', 'ginger'],
  },
];

const CATEGORIES = ['All', 'High Protein', 'Under 400 kcal', 'Quick & Easy', 'Comfort Food'];
const CUISINES = ['All', 'North Indian', 'South Indian', 'Punjabi', 'Gujarati'];

export function DiscoverScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [loggingId, setLoggingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return CURATED_RECIPES.filter((r) => {
      const matchQuery =
        !query.trim() ||
        r.title.toLowerCase().includes(query.toLowerCase()) ||
        r.ingredients.some((ing) => ing.toLowerCase().includes(query.toLowerCase()));
      const matchCat = selectedCategory === 'All' || r.category === selectedCategory;
      const matchCuisine = selectedCuisine === 'All' || r.cuisine === selectedCuisine;
      return matchQuery && matchCat && matchCuisine;
    });
  }, [query, selectedCategory, selectedCuisine]);

  const handleQuickLog = async (recipe: CuratedRecipe) => {
    setLoggingId(recipe.id);
    try {
      const today = getLocalDateString();
      await foodLogService.createEntry({
        food_name: recipe.title,
        meal_type: 'lunch',
        servings: 1.0,
        date: today,
      });
      Alert.alert('Logged! 🍽️', `"${recipe.title}" (${recipe.calories} kcal) added to your Food Diary.`);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not log meal.');
    } finally {
      setLoggingId(null);
    }
  };

  const handleCookRecipe = (recipe: CuratedRecipe) => {
    const prefs = user?.preferences;
    const request: RecipeRequest = {
      ingredients: recipe.ingredients,
      servings: 2,
      diet_type: prefs?.diet_type ?? null,
      cuisine: recipe.cuisine === 'All' ? null : recipe.cuisine,
      allergies: prefs?.allergies ?? [],
      targets: null,
    };

    const suggestion: Suggestion = {
      name: recipe.title,
      description: recipe.description,
      cook_time_minutes: recipe.cookTime,
      difficulty: recipe.difficulty,
      main_ingredients: recipe.ingredients.slice(0, 4),
      components: recipe.ingredients.slice(0, 3).map((ing) => ({
        name: ing,
        grams_per_serving: 75,
      })),
      nutrition: {
        calories: recipe.calories,
        protein_g: recipe.protein_g,
        carbs_g: recipe.carbs_g,
        fat_g: recipe.fat_g,
      },
      confidence: 'good',
    };

    navigation.navigate('RecipeDetail', { request, suggestion });
  };

  return (
    <Screen contentStyle={{ paddingTop: 16, paddingBottom: 40 }} scroll={false}>
      <ScrollView contentContainerStyle={{ gap: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="title">Discover Recipes 🔎</AppText>
            <AppText color="muted">Explore healthy Indian & global dishes</AppText>
          </View>
          <Pressable
            onPress={() => navigation.navigate('SavedRecipes')}
            style={{
              flexShrink: 0,
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <AppText variant="caption" style={{ color: colors.protein, fontWeight: '700' }}>
              ❤️ Saved
            </AppText>
          </Pressable>
        </View>

        {/* Search Bar */}
        <TextField
          label="Search Recipes"
          placeholder="Search recipes, paneer, dal, rice..."
          value={query}
          onChangeText={setQuery}
        />

        {/* Filter categories */}
        <View style={{ gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                label={cat}
                selected={selectedCategory === cat}
                onPress={() => setSelectedCategory(cat)}
              />
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CUISINES.map((c) => (
              <Chip
                key={c}
                label={c === 'All' ? 'All Cuisines' : c}
                selected={selectedCuisine === c}
                onPress={() => setSelectedCuisine(c)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Results Counter */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="label" color="muted">
            {filtered.length} recipe{filtered.length === 1 ? '' : 's'} available
          </AppText>
        </View>

        {/* Recipe Cards List */}
        <View style={{ gap: 16 }}>
          {filtered.map((recipe) => {
            const isLogging = loggingId === recipe.id;
            return (
              <Card key={recipe.id} style={{ padding: 18, gap: 12 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AppText style={{ fontSize: 28 }}>{recipe.emoji}</AppText>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="bodyStrong" style={{ fontSize: 16 }}>
                      {recipe.title}
                    </AppText>
                    <AppText variant="caption" color="muted" numberOfLines={2}>
                      {recipe.description}
                    </AppText>
                  </View>
                </View>

                {/* Macro Pills */}
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                    <AppText variant="caption" style={{ fontWeight: '700' }}>
                      🔥 {recipe.calories} kcal
                    </AppText>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                    <AppText variant="caption" style={{ color: colors.protein, fontWeight: '700' }}>
                      🥩 {recipe.protein_g}g Protein
                    </AppText>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                    <AppText variant="caption" style={{ color: colors.carbs, fontWeight: '600' }}>
                      🌾 {recipe.carbs_g}g Carbs
                    </AppText>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                    <AppText variant="caption" color="muted">
                      ⏱️ {recipe.cookTime}m • {recipe.difficulty}
                    </AppText>
                  </View>
                </View>

                {/* Ingredients snippet */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {recipe.ingredients.slice(0, 4).map((ing, idx) => (
                    <View key={idx} style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                      <AppText variant="caption" style={{ fontSize: 11 }} color="muted">
                        {ing}
                      </AppText>
                    </View>
                  ))}
                  {recipe.ingredients.length > 4 && (
                    <AppText variant="caption" color="muted" style={{ alignSelf: 'center', fontSize: 11 }}>
                      +{recipe.ingredients.length - 4} more
                    </AppText>
                  )}
                </View>

                {/* Action buttons */}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <Pressable
                    onPress={() => handleCookRecipe(recipe)}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: colors.primary,
                    }}
                  >
                    <AppText variant="label" style={{ color: colors.onPrimary, fontSize: 13 }}>
                      View & Cook Recipe 🍳
                    </AppText>
                  </Pressable>

                  <Pressable
                    onPress={() => handleQuickLog(recipe)}
                    disabled={isLogging}
                    style={{
                      paddingVertical: 9,
                      paddingHorizontal: 14,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <AppText variant="label" style={{ color: colors.text, fontSize: 13 }}>
                      {isLogging ? 'Logging...' : 'Log as Meal 🍽️'}
                    </AppText>
                  </Pressable>
                </View>
              </Card>
            );
          })}

          {filtered.length === 0 && (
            <EmptyState
              emoji="🔎"
              title="No recipes found"
              message={`Try clearing your search query "${query}" or selecting another cuisine.`}
            />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
