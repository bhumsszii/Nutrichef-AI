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
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { mealPlanService } from '../../services/mealPlanService';
import { radius } from '../../theme/tokens';
import { GroceryItem, GroceryList, MealPlan, PlannedDay, PlannedMeal } from '../../types/mealPlan';

const MEAL_EMOJIS: Record<string, string> = {
  breakfast: '🍳',
  lunch: '☀️',
  snack: '🍎',
  dinner: '🌙',
};

const CATEGORIES = ['Produce', 'Dairy', 'Pantry & Grains', 'Spices', 'Protein', 'Other'];

export function PlannerScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'plan' | 'grocery'>('plan');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Meal Plan State
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [selectedDayNum, setSelectedDayNum] = useState<number>(1);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // New Plan Modal State
  const [newPlanModalVisible, setNewPlanModalVisible] = useState(false);
  const [planDuration, setPlanDuration] = useState<number>(7);
  const [creatingPlan, setCreatingPlan] = useState(false);

  // Grocery State
  const [groceryList, setGroceryList] = useState<GroceryList | null>(null);
  const [addItemModalVisible, setAddItemModalVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('1');
  const [newItemUnit, setNewItemUnit] = useState('item');
  const [newItemCat, setNewItemCat] = useState('Produce');
  const [addingItem, setAddingItem] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [fetchedPlan, fetchedGroceries] = await Promise.all([
        mealPlanService.getActivePlan(),
        mealPlanService.getGroceryList(),
      ]);
      setPlan(fetchedPlan);
      setGroceryList(fetchedGroceries);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load meal planner.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleCreatePlan = async () => {
    setCreatingPlan(true);
    try {
      const newPlan = await mealPlanService.createPlan(planDuration);
      setPlan(newPlan);
      setSelectedDayNum(1);
      const groceries = await mealPlanService.getGroceryList();
      setGroceryList(groceries);
      setNewPlanModalVisible(false);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not create meal plan.');
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleLogMeal = async (meal: PlannedMeal) => {
    setActionLoadingId(meal.id);
    try {
      await mealPlanService.logPlannedMeal(selectedDayNum, meal.id);
      // Mark meal as logged locally
      if (plan) {
        const updatedDays = plan.days.map((d) => {
          if (d.day_number === selectedDayNum) {
            return {
              ...d,
              meals: d.meals.map((m) => (m.id === meal.id ? { ...m, logged: true } : m)),
            };
          }
          return d;
        });
        setPlan({ ...plan, days: updatedDays });
      }
      Alert.alert('Logged! 🍽️', `"${meal.dish_name}" was recorded in your Food Diary.`);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to log meal.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSwapMeal = async (meal: PlannedMeal) => {
    setActionLoadingId(meal.id);
    try {
      const updatedPlan = await mealPlanService.swapMeal(selectedDayNum, meal.id);
      setPlan(updatedPlan);
      const updatedGroceries = await mealPlanService.getGroceryList();
      setGroceryList(updatedGroceries);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not swap meal.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleToggleGrocery = async (item: GroceryItem) => {
    try {
      const updated = await mealPlanService.updateGroceryItem(item.id, !item.checked);
      setGroceryList(updated);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to update item.');
    }
  };

  const handleAddGroceryItem = async () => {
    if (!newItemName.trim()) return;
    setAddingItem(true);
    try {
      const updated = await mealPlanService.addGroceryItem(
        newItemName.trim(),
        parseFloat(newItemQty) || 1,
        newItemUnit.trim(),
        newItemCat
      );
      setGroceryList(updated);
      setNewItemName('');
      setNewItemQty('1');
      setAddItemModalVisible(false);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not add item.');
    } finally {
      setAddingItem(false);
    }
  };

  const handleClearCompletedGroceries = async () => {
    try {
      const updated = await mealPlanService.clearCompletedGroceries();
      setGroceryList(updated);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to clear completed items.');
    }
  };

  const currentDay: PlannedDay | undefined = plan?.days.find((d) => d.day_number === selectedDayNum);

  return (
    <Screen contentStyle={{ paddingTop: 16, paddingBottom: 40 }} scroll={false}>
      <ScrollView
        contentContainerStyle={{ gap: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="title">Meal Planner 📅</AppText>
            <AppText color="muted">AI Plans & Smart Grocery Checklist</AppText>
          </View>
          {activeTab === 'plan' && (
            <Pressable
              onPress={() => setNewPlanModalVisible(true)}
              style={{
                flexShrink: 0,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: radius.md,
                backgroundColor: colors.primarySoft,
                borderWidth: 1,
                borderColor: colors.primary,
              }}
            >
              <AppText variant="caption" style={{ color: colors.primary, fontWeight: '700' }}>
                ✨ New Plan
              </AppText>
            </Pressable>
          )}
          {activeTab === 'grocery' && (
            <Pressable
              onPress={() => setAddItemModalVisible(true)}
              style={{
                flexShrink: 0,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: radius.md,
                backgroundColor: colors.primarySoft,
                borderWidth: 1,
                borderColor: colors.primary,
              }}
            >
              <AppText variant="caption" style={{ color: colors.primary, fontWeight: '700' }}>
                + Add Item
              </AppText>
            </Pressable>
          )}
        </View>

        {/* Tab Switcher */}
        <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4 }}>
          <Pressable
            onPress={() => setActiveTab('plan')}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              borderRadius: radius.sm,
              backgroundColor: activeTab === 'plan' ? colors.surface : 'transparent',
            }}
          >
            <AppText variant="label" style={{ color: activeTab === 'plan' ? colors.primary : colors.muted }}>
              📅 Meal Plan
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('grocery')}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              borderRadius: radius.sm,
              backgroundColor: activeTab === 'grocery' ? colors.surface : 'transparent',
            }}
          >
            <AppText variant="label" style={{ color: activeTab === 'grocery' ? colors.primary : colors.muted }}>
              🛒 Grocery List ({groceryList?.total_items || 0})
            </AppText>
          </Pressable>
        </View>

        {error ? <Banner message={error} /> : null}

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : null}

        {/* TAB 1: MEAL PLAN */}
        {!loading && activeTab === 'plan' && plan && (
          <View style={{ gap: 16 }}>
            {/* Days Horizontal Carousel */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              {plan.days.map((d) => {
                const isSelected = d.day_number === selectedDayNum;
                return (
                  <Pressable
                    key={d.day_number}
                    onPress={() => setSelectedDayNum(d.day_number)}
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 16,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: isSelected ? colors.primary : colors.surface,
                      borderWidth: 1,
                      borderColor: isSelected ? colors.primary : colors.border,
                      minWidth: 78,
                    }}
                  >
                    <AppText
                      variant="label"
                      style={{ color: isSelected ? colors.onPrimary : colors.text, fontWeight: '700' }}
                    >
                      Day {d.day_number}
                    </AppText>
                    <AppText
                      variant="caption"
                      style={{ color: isSelected ? colors.onPrimary : colors.muted, fontSize: 11 }}
                    >
                      {Math.round(d.total_calories)} kcal
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Daily Nutrition Card */}
            {currentDay && (
              <Card style={{ padding: 16, gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AppText variant="heading">{currentDay.day_name} Planned Nutrition</AppText>
                  <AppText variant="caption" color="muted">Target: {Math.round(plan.daily_calorie_target)} kcal</AppText>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 10, backgroundColor: colors.surfaceAlt, borderRadius: radius.md }}>
                  <View style={{ alignItems: 'center' }}>
                    <AppText variant="bodyStrong">{Math.round(currentDay.total_calories)}</AppText>
                    <AppText variant="caption" color="muted">kcal</AppText>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <AppText variant="bodyStrong" style={{ color: colors.protein }}>{Math.round(currentDay.total_protein_g)}g</AppText>
                    <AppText variant="caption" color="muted">Protein</AppText>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <AppText variant="bodyStrong" style={{ color: colors.carbs }}>{Math.round(currentDay.total_carbs_g)}g</AppText>
                    <AppText variant="caption" color="muted">Carbs</AppText>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <AppText variant="bodyStrong" style={{ color: colors.fat }}>{Math.round(currentDay.total_fat_g)}g</AppText>
                    <AppText variant="caption" color="muted">Fat</AppText>
                  </View>
                </View>
              </Card>
            )}

            {/* Meals List */}
            {currentDay?.meals.map((meal) => {
              const isActionLoading = actionLoadingId === meal.id;
              return (
                <Card key={meal.id} style={{ padding: 16, gap: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flexDirection: 'row', gap: 10, flex: 1, alignItems: 'center' }}>
                      <AppText style={{ fontSize: 24 }}>{MEAL_EMOJIS[meal.meal_type] || '🍽️'}</AppText>
                      <View style={{ flex: 1 }}>
                        <AppText variant="caption" color="muted" style={{ textTransform: 'uppercase', fontWeight: '700' }}>
                          {meal.meal_type}
                        </AppText>
                        <AppText variant="bodyStrong" style={{ fontSize: 16 }}>{meal.dish_name}</AppText>
                      </View>
                    </View>
                    {meal.logged ? (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.primarySoft }}>
                        <AppText variant="caption" style={{ color: colors.primary, fontWeight: '700' }}>Logged ✓</AppText>
                      </View>
                    ) : null}
                  </View>

                  {/* Macros info */}
                  <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                    <AppText variant="caption" color="muted">🔥 {Math.round(meal.calories)} kcal</AppText>
                    <AppText variant="caption" style={{ color: colors.protein }}>🥩 {Math.round(meal.protein_g)}g P</AppText>
                    <AppText variant="caption" style={{ color: colors.carbs }}>🌾 {Math.round(meal.carbs_g)}g C</AppText>
                    <AppText variant="caption" style={{ color: colors.fat }}>🥑 {Math.round(meal.fat_g)}g F</AppText>
                  </View>

                  {/* Ingredients chips */}
                  {meal.ingredients.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {meal.ingredients.map((ing, idx) => (
                        <View key={idx} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                          <AppText variant="caption" style={{ fontSize: 11 }}>{ing.name}</AppText>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Action buttons */}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <Pressable
                      onPress={() => handleLogMeal(meal)}
                      disabled={isActionLoading || meal.logged}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        backgroundColor: meal.logged ? colors.surfaceAlt : colors.primary,
                        opacity: meal.logged ? 0.6 : 1,
                      }}
                    >
                      <AppText variant="label" style={{ color: meal.logged ? colors.muted : colors.onPrimary, fontSize: 13 }}>
                        {meal.logged ? 'Logged in Diary ✓' : 'Log as Eaten 🍽️'}
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => handleSwapMeal(meal)}
                      disabled={isActionLoading}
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
                        Swap 🔄
                      </AppText>
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {/* TAB 2: GROCERY LIST */}
        {!loading && activeTab === 'grocery' && groceryList && (
          <View style={{ gap: 16 }}>
            {/* Progress Card */}
            <Card style={{ padding: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="heading">{groceryList.title}</AppText>
                <AppText variant="caption" color="muted">
                  {groceryList.completed_items}/{groceryList.total_items} items
                </AppText>
              </View>

              {/* Progress track */}
              <View style={{ height: 8, backgroundColor: colors.surfaceAlt, borderRadius: 4, overflow: 'hidden' }}>
                <View
                  style={{
                    height: '100%',
                    borderRadius: 4,
                    backgroundColor: colors.primary,
                    width: `${groceryList.total_items ? (groceryList.completed_items / groceryList.total_items) * 100 : 0}%`,
                  }}
                />
              </View>

              {groceryList.completed_items > 0 && (
                <Pressable
                  onPress={handleClearCompletedGroceries}
                  style={{ alignSelf: 'flex-end', marginTop: 4 }}
                >
                  <AppText variant="caption" style={{ color: colors.primary, fontWeight: '600' }}>
                    Clear completed items
                  </AppText>
                </Pressable>
              )}
            </Card>

            {/* Categorized Items */}
            {CATEGORIES.map((cat) => {
              const catItems = groceryList.items.filter((x) => x.category === cat);
              if (catItems.length === 0) return null;

              return (
                <Card key={cat} style={{ padding: 16, gap: 10 }}>
                  <AppText variant="label" style={{ color: colors.primary, fontWeight: '700' }}>
                    {cat} ({catItems.length})
                  </AppText>

                  <View style={{ gap: 8 }}>
                    {catItems.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => handleToggleGrocery(item)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 8,
                          paddingHorizontal: 10,
                          borderRadius: radius.sm,
                          backgroundColor: item.checked ? colors.surfaceAlt : colors.surface,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          <Ionicons
                            name={item.checked ? 'checkbox' : 'square-outline'}
                            size={22}
                            color={item.checked ? colors.primary : colors.muted}
                          />
                          <AppText
                            variant="body"
                            style={{
                              textDecorationLine: item.checked ? 'line-through' : 'none',
                              color: item.checked ? colors.muted : colors.text,
                              fontWeight: item.checked ? '400' : '500',
                            }}
                          >
                            {item.name}
                          </AppText>
                        </View>
                        <AppText variant="caption" color="muted">
                          {item.quantity} {item.unit}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </Card>
              );
            })}

            {groceryList.items.length === 0 && (
              <EmptyState
                emoji="🛒"
                title="Your cart is empty"
                message="Generate a meal plan to build your shopping list automatically or tap + Add Item."
              />
            )}
          </View>
        )}

        {/* MODAL: NEW MEAL PLAN */}
        <Modal visible={newPlanModalVisible} transparent animationType="slide" onRequestClose={() => setNewPlanModalVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="heading">Create AI Meal Plan ✨</AppText>
                <Pressable onPress={() => setNewPlanModalVisible(false)} hitSlop={12}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <AppText variant="caption" color="muted">
                NutriChef will design a balanced Indian meal plan matching your targets ({Math.round(user?.goals?.calories || 2000)} kcal, {Math.round(user?.goals?.protein_g || 75)}g protein).
              </AppText>

              <View style={{ gap: 8 }}>
                <AppText variant="label">Plan Duration</AppText>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {[3, 7, 14].map((d) => (
                    <Chip
                      key={d}
                      label={`${d} Days`}
                      selected={planDuration === d}
                      onPress={() => setPlanDuration(d)}
                    />
                  ))}
                </View>
              </View>

              <Button
                label="Generate Plan 🪄"
                onPress={handleCreatePlan}
                loading={creatingPlan}
                style={{ marginTop: 8 }}
              />
            </View>
          </View>
        </Modal>

        {/* MODAL: ADD GROCERY ITEM */}
        <Modal visible={addItemModalVisible} transparent animationType="slide" onRequestClose={() => setAddItemModalVisible(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 20, gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="heading">Add Grocery Item 🛒</AppText>
                <Pressable onPress={() => setAddItemModalVisible(false)} hitSlop={12}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>

              <TextField
                label="Item Name"
                placeholder="e.g. Green Tea or Ghee"
                value={newItemName}
                onChangeText={setNewItemName}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <TextField
                    label="Quantity"
                    placeholder="1"
                    keyboardType="numeric"
                    value={newItemQty}
                    onChangeText={setNewItemQty}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    label="Unit"
                    placeholder="box, kg, bottle"
                    value={newItemUnit}
                    onChangeText={setNewItemUnit}
                  />
                </View>
              </View>

              <View style={{ gap: 6 }}>
                <AppText variant="label">Category</AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((cat) => (
                    <Chip
                      key={cat}
                      label={cat}
                      selected={newItemCat === cat}
                      onPress={() => setNewItemCat(cat)}
                    />
                  ))}
                </View>
              </View>

              <Button
                label="Add to Checklist 🛒"
                onPress={handleAddGroceryItem}
                loading={addingItem}
                style={{ marginTop: 8 }}
              />
            </View>
          </View>
        </Modal>
      </ScrollView>
    </Screen>
  );
}
