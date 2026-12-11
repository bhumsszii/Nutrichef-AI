import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { MacroRings } from '../../components/MacroRings';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { foodLogService } from '../../services/foodLogService';
import { radius } from '../../theme/tokens';
import {
  DailyLogResponse,
  DayAnalytics,
  FoodLogEntry,
  MealType,
  WeeklyAnalyticsResponse,
} from '../../types/foodLog';

const MEALS: { type: MealType; label: string; emoji: string }[] = [
  { type: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { type: 'lunch', label: 'Lunch', emoji: '☀️' },
  { type: 'dinner', label: 'Dinner', emoji: '🌙' },
  { type: 'snack', label: 'Snacks', emoji: '🍎' },
];

const QUICK_FOODS = [
  '2 rotis',
  '1 bowl dal',
  '1 cup cooked rice',
  'poha',
  '2 idli',
  'dosa',
  'upma',
  '100g paneer',
  '1 apple',
  '1 boiled egg',
];

import { getLocalDateString } from '../../utils/date';

function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const today = new Date();
  const todayY = today.getFullYear();
  const todayM = today.getMonth();
  const todayD = today.getDate();

  if (todayY === y && todayM === m - 1 && todayD === d) return 'Today';

  const yesterday = new Date(todayY, todayM, todayD - 1);
  if (yesterday.getFullYear() === y && yesterday.getMonth() === m - 1 && yesterday.getDate() === d) return 'Yesterday';

  const tomorrow = new Date(todayY, todayM, todayD + 1);
  if (tomorrow.getFullYear() === y && tomorrow.getMonth() === m - 1 && tomorrow.getDate() === d) return 'Tomorrow';

  return dt.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
}

function getShiftedDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateString(dt);
}

export function LogScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();

  const [activeTab, setActiveTab] = useState<'diary' | 'weekly'>('diary');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString());

  const [dailyData, setDailyData] = useState<DailyLogResponse | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMeal, setModalMeal] = useState<MealType>('breakfast');
  const [modalFoodInput, setModalFoodInput] = useState('');
  const [modalServings, setModalServings] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FoodLogEntry | null>(null);

  // Goals edit modal state
  const [goalsModalVisible, setGoalsModalVisible] = useState(false);
  const [goalCalories, setGoalCalories] = useState('');
  const [goalProtein, setGoalProtein] = useState('');
  const [goalCarbs, setGoalCarbs] = useState('');
  const [goalFat, setGoalFat] = useState('');
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [goalsSaving, setGoalsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setErrorMessage(null);
    try {
      if (activeTab === 'diary') {
        const res = await foodLogService.getDailyLog(selectedDate);
        setDailyData(res);
      } else {
        const res = await foodLogService.getWeeklyAnalytics(selectedDate);
        setWeeklyData(res);
      }
    } catch (e: any) {
      setErrorMessage(e?.message ?? 'Failed to load food log data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, selectedDate]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleOpenAddModal = (meal: MealType) => {
    setEditingEntry(null);
    setModalMeal(meal);
    setModalFoodInput('');
    setModalServings('');
    setModalError(null);
    setModalVisible(true);
  };

  const handleOpenEditModal = (entry: FoodLogEntry) => {
    setEditingEntry(entry);
    setModalMeal(entry.meal_type);
    setModalFoodInput(entry.food_name);
    setModalServings(entry.servings > 0 ? String(entry.servings) : '');
    setModalError(null);
    setModalVisible(true);
  };

  const handleSaveEntry = async () => {
    if (!modalFoodInput.trim()) {
      setModalError('Please enter a food description.');
      return;
    }
    setModalSubmitting(true);
    setModalError(null);
    try {
      const srv = modalServings.trim() ? parseFloat(modalServings) : undefined;
      if (editingEntry) {
        await foodLogService.updateEntry(editingEntry.id, {
          meal_type: modalMeal,
          food_name: modalFoodInput.trim(),
          servings: srv && srv > 0 ? srv : undefined,
          date: selectedDate,
        });
      } else {
        await foodLogService.createEntry({
          meal_type: modalMeal,
          food_name: modalFoodInput.trim(),
          servings: srv && srv > 0 ? srv : undefined,
          date: selectedDate,
        });
      }
      setModalVisible(false);
      loadData();
    } catch (e: any) {
      if (e instanceof ApiError && e.code === 'food_not_recognized') {
        setModalError(e.message);
      } else {
        setModalError(e?.message ?? 'Could not save food entry.');
      }
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleDeleteEntry = (entry: FoodLogEntry) => {
    Alert.alert('Delete Food Entry', `Delete "${entry.food_name}" from your diary?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await foodLogService.deleteEntry(entry.id);
            loadData();
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Could not delete entry.');
          }
        },
      },
    ]);
  };

  const handleOpenGoalsModal = () => {
    const g = dailyData?.goals || user?.goals;
    setGoalCalories(g ? String(g.calories) : '2000');
    setGoalProtein(g ? String(g.protein_g) : '75');
    setGoalCarbs(g ? String(g.carbs_g) : '275');
    setGoalFat(g ? String(g.fat_g) : '65');
    setGoalsError(null);
    setGoalsModalVisible(true);
  };

  const handleSaveGoals = async () => {
    const c = parseInt(goalCalories, 10);
    const p = parseInt(goalProtein, 10);
    const cb = parseInt(goalCarbs, 10);
    const f = parseInt(goalFat, 10);
    if (!c || c < 800 || c > 6000) {
      setGoalsError('Calories must be between 800 and 6000 kcal.');
      return;
    }
    setGoalsSaving(true);
    setGoalsError(null);
    try {
      await foodLogService.updateGoals({
        calories: c,
        protein_g: p || 0,
        carbs_g: cb || 0,
        fat_g: f || 0,
        fibre_g: 28,
      });
      setGoalsModalVisible(false);
      loadData();
    } catch (e: any) {
      setGoalsError(e?.message ?? 'Failed to update nutrition goals.');
    } finally {
      setGoalsSaving(false);
    }
  };

  // Safe percentage helper
  const safePct = (act: number, tgt: number | null | undefined) => {
    if (!tgt || tgt <= 0) return 0;
    return Math.min(Math.round((act / tgt) * 100), 100);
  };

  const goals = dailyData?.goals || user?.goals;
  const totals = dailyData?.totals;

  return (
    <Screen
      contentStyle={{ paddingTop: 16, paddingBottom: 40 }}
      scroll={false}
    >
      <ScrollView
        contentContainerStyle={{ gap: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="title">Food Diary</AppText>
            <AppText color="muted">Track your meals & nutrition</AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Update daily goals"
            onPress={handleOpenGoalsModal}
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
            <AppText variant="caption" style={{ color: colors.text, fontWeight: '600' }}>
              🎯 Goals
            </AppText>
          </Pressable>
        </View>

        {/* View Switcher: Diary vs Weekly */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: colors.surfaceAlt,
            borderRadius: radius.md,
            padding: 4,
          }}
        >
          <Pressable
            onPress={() => setActiveTab('diary')}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              borderRadius: radius.sm,
              backgroundColor: activeTab === 'diary' ? colors.surface : 'transparent',
            }}
          >
            <AppText variant="label" style={{ color: activeTab === 'diary' ? colors.primary : colors.muted }}>
              Daily Diary
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('weekly')}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              borderRadius: radius.sm,
              backgroundColor: activeTab === 'weekly' ? colors.surface : 'transparent',
            }}
          >
            <AppText variant="label" style={{ color: activeTab === 'weekly' ? colors.primary : colors.muted }}>
              Weekly Analytics
            </AppText>
          </Pressable>
        </View>

        {/* Date Selector */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            onPress={() => setSelectedDate((d) => getShiftedDate(d, -1))}
            hitSlop={12}
            style={{ padding: 4 }}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <AppText variant="bodyStrong">{formatDateDisplay(selectedDate)}</AppText>
            <AppText variant="caption" color="muted">{selectedDate}</AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next day"
            onPress={() => setSelectedDate((d) => getShiftedDate(d, 1))}
            hitSlop={12}
            style={{ padding: 4 }}
          >
            <Ionicons name="chevron-forward" size={22} color={colors.text} />
          </Pressable>
        </View>

        {errorMessage ? <Banner message={errorMessage} /> : null}

        {loading ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : activeTab === 'diary' ? (
          <>
            {/* Daily Nutrition Summary Card */}
            <Card style={{ borderRadius: radius.xl, padding: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                <MacroRings
                  size={120}
                  progress={[
                    goals?.calories ? (totals?.calories || 0) / goals.calories : 0,
                    goals?.protein_g ? (totals?.protein_g || 0) / goals.protein_g : 0,
                    goals?.carbs_g ? (totals?.carbs_g || 0) / goals.carbs_g : 0,
                    goals?.fat_g ? (totals?.fat_g || 0) / goals.fat_g : 0,
                  ]}
                />
                <View style={{ flex: 1, gap: 8 }}>
                  <View>
                    <AppText variant="heading" style={{ fontSize: 24, lineHeight: 28 }}>
                      {Math.round(totals?.calories || 0)}
                      <AppText variant="caption" color="muted"> / {goals?.calories || 2000} kcal</AppText>
                    </AppText>
                    <AppText variant="caption" color="muted">
                      {Math.max((goals?.calories || 2000) - Math.round(totals?.calories || 0), 0)} kcal left
                    </AppText>
                  </View>
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText variant="caption" style={{ color: colors.protein }}>Protein</AppText>
                      <AppText variant="caption">{Math.round(totals?.protein_g || 0)} / {goals?.protein_g || 75}g</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText variant="caption" style={{ color: colors.carbs }}>Carbs</AppText>
                      <AppText variant="caption">{Math.round(totals?.carbs_g || 0)} / {goals?.carbs_g || 275}g</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText variant="caption" style={{ color: colors.fat }}>Fat</AppText>
                      <AppText variant="caption">{Math.round(totals?.fat_g || 0)} / {goals?.fat_g || 65}g</AppText>
                    </View>
                  </View>
                </View>
              </View>
            </Card>

            {/* Meals Sections */}
            <View style={{ gap: 16 }}>
              {MEALS.map((meal) => {
                const entries = dailyData?.by_meal?.[meal.type] || [];
                const mealCalories = Math.round(
                  entries.reduce((acc, curr) => acc + curr.calories, 0)
                );

                return (
                  <Card key={meal.type} style={{ padding: 16, gap: 12 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <AppText style={{ fontSize: 20 }}>{meal.emoji}</AppText>
                        <AppText variant="bodyStrong">{meal.label}</AppText>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        {mealCalories > 0 ? (
                          <AppText variant="caption" color="muted">
                            {mealCalories} kcal
                          </AppText>
                        ) : null}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Add food to ${meal.label}`}
                          onPress={() => handleOpenAddModal(meal.type)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: radius.sm,
                            backgroundColor: colors.primarySoft,
                          }}
                        >
                          <AppText variant="caption" style={{ color: colors.primary, fontWeight: '700' }}>
                            + Add
                          </AppText>
                        </Pressable>
                      </View>
                    </View>

                    {entries.length === 0 ? (
                      <AppText variant="caption" color="muted" style={{ fontStyle: 'italic', paddingVertical: 4 }}>
                        No foods logged for {meal.label.toLowerCase()} yet.
                      </AppText>
                    ) : (
                      <View style={{ gap: 10 }}>
                        {entries.map((item) => (
                          <View
                            key={item.id}
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingVertical: 8,
                              borderTopWidth: 1,
                              borderTopColor: colors.border,
                            }}
                          >
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <AppText variant="bodyStrong">{item.food_name}</AppText>
                              <AppText variant="caption" color="muted">
                                {Math.round(item.calories)} kcal • {item.protein_g}g P • {item.carbs_g}g C • {item.fat_g}g F
                                {item.grams > 0 ? ` (${Math.round(item.grams)}g)` : ''}
                              </AppText>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Edit ${item.food_name}`}
                                onPress={() => handleOpenEditModal(item)}
                                hitSlop={10}
                              >
                                <Ionicons name="pencil-outline" size={18} color={colors.muted} />
                              </Pressable>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${item.food_name}`}
                                onPress={() => handleDeleteEntry(item)}
                                hitSlop={10}
                              >
                                <Ionicons name="trash-outline" size={18} color={colors.danger} />
                              </Pressable>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </Card>
                );
              })}
            </View>
          </>
        ) : (
          /* Weekly Analytics Tab */
          <View style={{ gap: 20 }}>
            {weeklyData ? (
              <>
                {/* 7-Day Calorie Bar Chart */}
                <Card style={{ padding: 18, gap: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <AppText variant="heading">7-Day Calorie Intake</AppText>
                    <AppText variant="caption" color="muted">
                      {weeklyData.start_date} to {weeklyData.end_date}
                    </AppText>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                      height: 140,
                      paddingTop: 16,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    {weeklyData.days.map((day: DayAnalytics) => {
                      const maxTarget = Math.max(
                        weeklyData.goals?.calories || 2000,
                        ...weeklyData.days.map((d) => d.calories)
                      );
                      const barHeight = maxTarget > 0 ? Math.max((day.calories / maxTarget) * 100, 4) : 4;
                      const isTargetMet = day.goal_calories && day.calories >= day.goal_calories * 0.9;

                      return (
                        <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                          <AppText variant="caption" style={{ fontSize: 10, color: colors.muted }}>
                            {day.logged ? Math.round(day.calories) : '0'}
                          </AppText>
                          <View
                            style={{
                              width: 18,
                              height: barHeight,
                              backgroundColor: day.logged
                                ? (isTargetMet ? colors.primary : colors.calories)
                                : colors.surfaceAlt,
                              borderRadius: 4,
                            }}
                          />
                          <AppText variant="caption" style={{ fontWeight: day.date === selectedDate ? '700' : '400' }}>
                            {day.day_name}
                          </AppText>
                        </View>
                      );
                    })}
                  </View>
                  <AppText variant="caption" color="muted">
                    Logged days: {weeklyData.logged_days_count} of 7. Missing days are recorded as 0 kcal.
                  </AppText>
                </Card>

                {/* Daily Averages */}
                <Card style={{ padding: 18, gap: 14 }}>
                  <AppText variant="heading">Daily Averages</AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                    <View style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                      <AppText variant="caption" color="muted">Avg Calories</AppText>
                      <AppText variant="heading" style={{ color: colors.calories }}>
                        {Math.round(weeklyData.averages.calories)} kcal
                      </AppText>
                      <AppText variant="caption" color="muted">Target: {weeklyData.goals?.calories || 2000} kcal</AppText>
                    </View>
                    <View style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                      <AppText variant="caption" color="muted">Avg Protein</AppText>
                      <AppText variant="heading" style={{ color: colors.protein }}>
                        {Math.round(weeklyData.averages.protein_g)} g
                      </AppText>
                      <AppText variant="caption" color="muted">Target: {weeklyData.goals?.protein_g || 75} g</AppText>
                    </View>
                    <View style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                      <AppText variant="caption" color="muted">Avg Carbs</AppText>
                      <AppText variant="heading" style={{ color: colors.carbs }}>
                        {Math.round(weeklyData.averages.carbs_g)} g
                      </AppText>
                      <AppText variant="caption" color="muted">Target: {weeklyData.goals?.carbs_g || 275} g</AppText>
                    </View>
                    <View style={{ flexBasis: '47%', flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                      <AppText variant="caption" color="muted">Avg Fat</AppText>
                      <AppText variant="heading" style={{ color: colors.fat }}>
                        {Math.round(weeklyData.averages.fat_g)} g
                      </AppText>
                      <AppText variant="caption" color="muted">Target: {weeklyData.goals?.fat_g || 65} g</AppText>
                    </View>
                  </View>
                </Card>

                {/* Weekly Totals */}
                <Card style={{ padding: 18, gap: 10 }}>
                  <AppText variant="heading">Total 7-Day Intake</AppText>
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText color="muted">Total Calories</AppText>
                      <AppText variant="bodyStrong">{Math.round(weeklyData.totals.calories)} kcal</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText color="muted">Total Protein</AppText>
                      <AppText variant="bodyStrong">{Math.round(weeklyData.totals.protein_g)} g</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText color="muted">Total Carbs</AppText>
                      <AppText variant="bodyStrong">{Math.round(weeklyData.totals.carbs_g)} g</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText color="muted">Total Fat</AppText>
                      <AppText variant="bodyStrong">{Math.round(weeklyData.totals.fat_g)} g</AppText>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText color="muted">Total Fibre</AppText>
                      <AppText variant="bodyStrong">{Math.round(weeklyData.totals.fibre_g)} g</AppText>
                    </View>
                  </View>
                </Card>
              </>
            ) : (
              <EmptyState emoji="📊" title="No weekly data" message="Start logging meals to see your weekly trends." />
            )}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Food Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              padding: 24,
              maxHeight: '90%',
              gap: 16,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="title">{editingEntry ? 'Edit Food' : 'Log Food'}</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close modal"
                onPress={() => setModalVisible(false)}
                hitSlop={12}
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            {/* Meal selector chips */}
            <View style={{ gap: 6 }}>
              <AppText variant="label" color="muted">Meal Type</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MEALS.map((m) => (
                  <Chip
                    key={m.type}
                    label={`${m.emoji} ${m.label}`}
                    selected={modalMeal === m.type}
                    onPress={() => setModalMeal(m.type)}
                  />
                ))}
              </View>
            </View>

            {/* Food input */}
            <TextField
              label="Food description"
              placeholder="e.g. 2 rotis, 1 bowl dal, 100g paneer"
              value={modalFoodInput}
              onChangeText={setModalFoodInput}
              autoFocus
            />

            {/* Quick food chips */}
            <View style={{ gap: 6 }}>
              <AppText variant="caption" color="muted">Quick picks:</AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {QUICK_FOODS.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setModalFoodInput(f)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <AppText variant="caption">{f}</AppText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Optional Servings */}
            <TextField
              label="Servings or quantity (optional)"
              placeholder="e.g. 1 or 2"
              value={modalServings}
              onChangeText={setModalServings}
              keyboardType="numeric"
              hint="Leave blank if quantity is already in your description."
            />

            {modalError ? <Banner message={modalError} /> : null}

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={() => setModalVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                label={editingEntry ? 'Update' : 'Add Food'}
                onPress={handleSaveEntry}
                loading={modalSubmitting}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Goals Modal */}
      <Modal
        visible={goalsModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setGoalsModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.xl,
              padding: 22,
              gap: 16,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="title">Daily Goals</AppText>
              <Pressable onPress={() => setGoalsModalVisible(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <TextField
              label="Calories (kcal)"
              placeholder="2000"
              value={goalCalories}
              onChangeText={setGoalCalories}
              keyboardType="numeric"
            />
            <TextField
              label="Protein (g)"
              placeholder="75"
              value={goalProtein}
              onChangeText={setGoalProtein}
              keyboardType="numeric"
            />
            <TextField
              label="Carbohydrates (g)"
              placeholder="275"
              value={goalCarbs}
              onChangeText={setGoalCarbs}
              keyboardType="numeric"
            />
            <TextField
              label="Fat (g)"
              placeholder="65"
              value={goalFat}
              onChangeText={setGoalFat}
              keyboardType="numeric"
            />

            {goalsError ? <Banner message={goalsError} /> : null}

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={() => setGoalsModalVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                label="Save Goals"
                onPress={handleSaveGoals}
                loading={goalsSaving}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
