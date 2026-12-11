import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { PantryItem, pantryStorage } from '../../services/pantryStorage';
import { fonts, radius } from '../../theme/tokens';
import { RecipeRequest } from '../../types/recipe';

const CATEGORIES: PantryItem['category'][] = [
  'Vegetables',
  'Dairy & Protein',
  'Grains & Pulses',
  'Spices & Staples',
  'Other',
];

const QUICK_SUGGESTIONS = [
  { name: 'Potato', category: 'Vegetables' },
  { name: 'Spinach', category: 'Vegetables' },
  { name: 'Curd / Yogurt', category: 'Dairy & Protein' },
  { name: 'Chicken', category: 'Dairy & Protein' },
  { name: 'Moong Dal', category: 'Grains & Pulses' },
  { name: 'Poha', category: 'Grains & Pulses' },
  { name: 'Garam Masala', category: 'Spices & Staples' },
  { name: 'Mustard Seeds', category: 'Spices & Staples' },
];

export function PantryStashScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'PantryStash'>) {
  const { colors } = useTheme();
  const { user } = useAuth();

  const [items, setItems] = useState<PantryItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [newText, setNewText] = useState('');
  const [activeCategory, setActiveCategory] = useState<PantryItem['category']>('Vegetables');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    pantryStorage.getStash().then((res) => {
      setItems(res);
      // Pre-select all available items by default so user can cook immediately
      setSelectedIds(new Set(res.map((i) => i.id)));
      setLoading(false);
    });
  }, []);

  const persist = (updated: PantryItem[]) => {
    setItems(updated);
    pantryStorage.saveStash(updated);
  };

  const handleAddItem = (name: string, category: PantryItem['category']) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (items.some((i) => i.name.toLowerCase() === trimmed.toLowerCase())) {
      Alert.alert('Already in Kitchen', `"${trimmed}" is already in your kitchen pantry stash.`);
      return;
    }
    const newItem: PantryItem = {
      id: Date.now().toString(),
      name: trimmed,
      category,
    };
    const updated = [newItem, ...items];
    persist(updated);
    setSelectedIds((prev) => new Set([...prev, newItem.id]));
    setNewText('');
  };

  const handleDeleteItem = (id: string) => {
    const updated = items.filter((i) => i.id !== id);
    persist(updated);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(items.map((i) => i.id)));
  const clearSelection = () => setSelectedIds(new Set());

  const handleFindDishes = () => {
    const selectedItems = items.filter((i) => selectedIds.has(i.id));
    if (selectedItems.length === 0) {
      Alert.alert('No Ingredients Selected', 'Please tap at least 1-2 items from your kitchen stash to find dishes.');
      return;
    }

    const prefs = user?.preferences;
    const request: RecipeRequest = {
      ingredients: selectedItems.map((i) => i.name),
      servings: 2,
      diet_type: prefs?.diet_type ?? null,
      cuisine: null,
      allergies: prefs?.allergies ?? [],
      targets: null,
    };

    navigation.navigate('RecipeSuggestions', { request });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          paddingVertical: 12,
        }}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <AppText variant="heading">Kitchen Pantry Stash 🥗</AppText>
        <View style={{ minWidth: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100, gap: 16 }}
      >
        <Animated.View entering={FadeInDown.duration(350)} style={{ gap: 4 }}>
          <AppText variant="title">What's in Your Kitchen?</AppText>
          <AppText color="muted">
            Manage your kitchen inventory. Tap items you want to cook with today, and AI will suggest dishes!
          </AppText>
        </Animated.View>

        {/* Add ingredient box */}
        <Card style={{ gap: 12, padding: 16 }}>
          <AppText variant="label">Add ingredient to kitchen</AppText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View
              style={{
                flex: 1,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: colors.border,
                backgroundColor: colors.bg,
                paddingHorizontal: 12,
                justifyContent: 'center',
              }}
            >
              <TextInput
                value={newText}
                onChangeText={setNewText}
                placeholder="e.g. paneer, bell pepper..."
                placeholderTextColor={colors.muted}
                onSubmitEditing={() => handleAddItem(newText, activeCategory)}
                style={{
                  minHeight: 46,
                  fontFamily: fonts.medium,
                  fontSize: 15,
                  color: colors.text,
                }}
              />
            </View>
            <Pressable
              onPress={() => handleAddItem(newText, activeCategory)}
              style={{
                width: 48,
                height: 48,
                borderRadius: radius.md,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="add" size={26} color={colors.onPrimary} />
            </Pressable>
          </View>

          {/* Category picker for adding */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                label={cat}
                selected={activeCategory === cat}
                onPress={() => setActiveCategory(cat)}
              />
            ))}
          </ScrollView>
        </Card>

        {/* Quick Add Suggestions */}
        <View style={{ gap: 8 }}>
          <AppText variant="caption" color="muted">
            Quick tap to add staples:
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {QUICK_SUGGESTIONS.filter(
              (qs) => !items.some((i) => i.name.toLowerCase() === qs.name.toLowerCase())
            ).map((qs) => (
              <Pressable
                key={qs.name}
                onPress={() => handleAddItem(qs.name, qs.category as PantryItem['category'])}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: radius.pill,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <AppText variant="caption" style={{ color: colors.text, fontWeight: '600' }}>
                  + {qs.name}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Selection bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          <AppText variant="heading">
            Your Stash ({selectedIds.size} of {items.length} selected)
          </AppText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={selectAll}>
              <AppText variant="caption" style={{ color: colors.primary, fontWeight: '700' }}>
                Select all
              </AppText>
            </Pressable>
            <AppText variant="caption" color="muted">
              •
            </AppText>
            <Pressable onPress={clearSelection}>
              <AppText variant="caption" color="muted" style={{ fontWeight: '600' }}>
                Clear
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Items grouped by category */}
        {CATEGORIES.map((cat) => {
          const group = items.filter((i) => i.category === cat);
          if (group.length === 0) return null;
          return (
            <Card key={cat} style={{ gap: 10, padding: 14 }}>
              <AppText variant="label" color="muted">
                {cat} ({group.length})
              </AppText>
              <Animated.View layout={LinearTransition.duration(200)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {group.map((item) => {
                  const isSelected = selectedIds.has(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => toggleSelect(item.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingVertical: 7,
                        paddingHorizontal: 12,
                        borderRadius: radius.pill,
                        backgroundColor: isSelected ? colors.primarySoft : colors.surfaceAlt,
                        borderWidth: 1.5,
                        borderColor: isSelected ? colors.primary : colors.border,
                      }}
                    >
                      <Ionicons
                        name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={isSelected ? colors.primary : colors.muted}
                      />
                      <AppText
                        variant="label"
                        style={{
                          color: isSelected ? colors.primary : colors.text,
                          fontSize: 13,
                        }}
                      >
                        {item.name}
                      </AppText>
                      <Pressable
                        onPress={() => handleDeleteItem(item.id)}
                        hitSlop={8}
                        style={{ marginLeft: 2 }}
                      >
                        <Ionicons name="close" size={14} color={colors.muted} />
                      </Pressable>
                    </Pressable>
                  );
                })}
              </Animated.View>
            </Card>
          );
        })}
      </ScrollView>

      {/* Floating cook button */}
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          padding: 16,
          backgroundColor: colors.bg,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <Button
          label={`Cook with ${selectedIds.size} Selected Items ✨`}
          onPress={handleFindDishes}
          disabled={selectedIds.size === 0}
        />
      </View>
    </SafeAreaView>
  );
}
