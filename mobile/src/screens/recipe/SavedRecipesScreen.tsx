import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeVisual } from '../../components/recipe/RecipeVisual';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { recipeService } from '../../services/recipeService';
import { radius } from '../../theme/tokens';
import { RecipeSummary } from '../../types/recipe';

export function SavedRecipesScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'SavedRecipes'>) {
  const { colors } = useTheme();
  const [items, setItems] = useState<RecipeSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      setItems(await recipeService.favorites());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  // reload whenever we come back (e.g. after un-saving a recipe on its detail screen)
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 20, paddingVertical: 10 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <AppText variant="title">Saved recipes</AppText>
      </View>

      {items === null && !error ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} height={84} radius={radius.lg} />)}
        </View>
      ) : error && items === null ? (
        <View style={{ paddingHorizontal: 20, gap: 8 }}>
          <EmptyState emoji="📡" title="Couldn't load your recipes" message={error} />
          <Button label="Try again" onPress={() => load()} />
        </View>
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}>
              <EmptyState emoji="❤️" title="Your favourite recipes will appear here" message="Tap the heart on any recipe to save it." />
              <Button label="Create a recipe" onPress={() => navigation.replace('CreateRecipe')} />
            </View>
          }
          renderItem={({ item, index }) => (
            <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 60).duration(350)}>
              <Pressable
                onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.id })}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${Math.round(item.calories)} calories per serving`}
                style={({ pressed }) => ({ flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.primarySoft : colors.surface, alignItems: 'center' })}
              >
                <RecipeVisual name={item.title} height={64} radius={radius.md} emojiSize={30} style={{ width: 64 }} />
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText variant="bodyStrong" numberOfLines={2}>{item.title}</AppText>
                  <AppText variant="caption" color="muted">
                    {Math.round(item.calories)} kcal · {Math.round(item.protein_g)} g protein · {item.total_minutes} min
                  </AppText>
                </View>
                <Ionicons name="heart" size={20} color={colors.protein} />
              </Pressable>
            </Animated.View>
          )}
        />
      )}
    </SafeAreaView>
  );
}
