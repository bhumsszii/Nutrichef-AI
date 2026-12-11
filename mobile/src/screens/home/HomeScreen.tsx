import { NavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { MacroRings } from '../../components/MacroRings';
import { AppText } from '../../components/ui/AppText';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { foodLogService } from '../../services/foodLogService';
import { radius } from '../../theme/tokens';
import { getLocalDateString } from '../../utils/date';
import { greeting } from '../../utils/greeting';

type Action = { emoji: string; label: string; phase: string; description: string; route?: 'CreateRecipe' | 'PantryStash'; tab?: 'Log' | 'Planner' | 'Discover' };
const ACTIONS: Action[] = [
  { emoji: '🍳', label: 'Create Recipe', phase: 'Phase 2', route: 'CreateRecipe', description: 'Set calories, protein and servings and get a recipe with the quantities worked out.' },
  { emoji: '🥗', label: "What's in My Kitchen?", phase: 'Phase 2', route: 'PantryStash', description: 'Manage your pantry stash and find instant dishes with ingredients you already have.' },
  { emoji: '🍽', label: 'What Did I Eat?', phase: 'Phase 3', tab: 'Log', description: 'Type a meal like "2 rotis and dal" and get its estimated nutrition.' },
  { emoji: '🔎', label: 'Discover Recipes', phase: 'Phase 2', tab: 'Discover', description: 'Explore healthy curated Indian and global dishes.' },
  { emoji: '📅', label: 'Meal Planner', phase: 'Phase 5', tab: 'Planner', description: 'Generate a 3, 7 or 14-day plan that fits your targets.' },
  { emoji: '🛒', label: 'Grocery List', phase: 'Phase 5', tab: 'Planner', description: 'A shopping list built automatically from your meal plan.' },
];

const fmt = (n: number) => n.toLocaleString('en-IN');

export function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const goals = user?.goals;
  const firstName = user?.name?.split(' ')[0];

  const [consumed, setConsumed] = useState({ calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      foodLogService
        .getDailyLog(getLocalDateString())
        .then((res) => {
          if (active && res?.totals) {
            setConsumed({
              calories: Math.round(res.totals.calories),
              protein_g: Math.round(res.totals.protein_g),
              carbs_g: Math.round(res.totals.carbs_g),
              fat_g: Math.round(res.totals.fat_g),
            });
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  const rows = goals
    ? [
        { label: 'Calories', color: colors.calories, value: consumed.calories, target: goals.calories, unit: 'kcal' },
        { label: 'Protein', color: colors.protein, value: consumed.protein_g, target: goals.protein_g, unit: 'g' },
        { label: 'Carbs', color: colors.carbs, value: consumed.carbs_g, target: goals.carbs_g, unit: 'g' },
        { label: 'Fat', color: colors.fat, value: consumed.fat_g, target: goals.fat_g, unit: 'g' },
      ]
    : [];

  const enter = (i: number) => FadeInDown.delay(i * 90).duration(450);

  return (
    <Screen contentStyle={{ paddingTop: 16, gap: 28 }}>
      <Animated.View entering={enter(0)} style={{ gap: 4 }}>
        <AppText variant="title">{greeting()}{firstName ? `, ${firstName}` : ''} 👋</AppText>
        <AppText color="muted">What are we cooking today?</AppText>
      </Animated.View>

      <Animated.View entering={enter(1)} style={{ gap: 12 }}>
        <AppText variant="heading">Today's nutrition</AppText>
        <Card style={{ borderRadius: radius.xl, padding: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <MacroRings size={128} progress={rows.map((r) => (r.target ? r.value / r.target : 0))} />
            <View style={{ flex: 1, gap: 10 }}>
              {rows.map((r) => (
                <View key={r.label} accessible accessibilityLabel={`${r.label}: ${r.value} of ${r.target} ${r.unit}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: r.color }} />
                  <AppText variant="label" style={{ width: 58 }}>{r.label}</AppText>
                  <AppText variant="caption" color="muted">{fmt(r.value)} / {fmt(r.target)} {r.unit}</AppText>
                </View>
              ))}
            </View>
          </View>
          <AppText variant="caption" color="muted" style={{ marginTop: 16 }}>
            {goals?.source === 'default'
              ? "Using standard targets. Add your height, weight and goal in Profile for personal ones."
              : consumed.calories > 0
              ? `${Math.round(consumed.calories)} kcal logged today.`
              : "You haven't logged anything today."}
          </AppText>
        </Card>
      </Animated.View>

      <Animated.View entering={enter(2)} style={{ gap: 12 }}>
        <AppText variant="heading">Quick actions</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {ACTIONS.map((a) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              onPress={() => {
                if (a.route) {
                  nav.navigate(a.route);
                } else if (a.tab) {
                  nav.navigate('Tabs', { screen: a.tab });
                } else {
                  nav.navigate('ComingSoon', { title: a.label, emoji: a.emoji, phase: a.phase, description: a.description });
                }
              }}
              style={({ pressed }) => ({
                flexBasis: '47%', flexGrow: 1, minHeight: 88, padding: 14, gap: 8, justifyContent: 'space-between',
                borderRadius: radius.md, backgroundColor: pressed ? colors.primarySoft : colors.surface,
                borderWidth: 1, borderColor: colors.border,
              })}
            >
              <AppText style={{ fontSize: 26, lineHeight: 32 }}>{a.emoji}</AppText>
              <AppText variant="label">{a.label}</AppText>
            </Pressable>
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={enter(3)} style={{ gap: 8 }}>
        <AppText variant="heading">Recommended for you</AppText>
        <Card><EmptyState emoji="✨" title="Picks will appear here" message="Once recipes are live, you'll see ideas based on your goals and what you like." /></Card>
      </Animated.View>

      <Animated.View entering={enter(4)} style={{ gap: 8 }}>
        <AppText variant="heading">Recent recipes</AppText>
        <Card><EmptyState emoji="📖" title="No recipes yet" message="Recipes you create or open will show up here." /></Card>
      </Animated.View>
    </Screen>
  );
}
