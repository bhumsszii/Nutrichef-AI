import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { fonts, radius } from '../../theme/tokens';
import { DietType } from '../../types';
import { RecipeRequest, RecipeTargets } from '../../types/recipe';
import { ALLERGEN_OPTIONS, label } from '../../utils/options';

const MAX_INGREDIENTS = 15;
const EXAMPLE = ['Paneer', 'Spinach', 'Tomato', 'Onion'];
const DIETS: { value: DietType; label: string }[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'eggetarian', label: 'Eggetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'non_vegetarian', label: 'Non-vegetarian' },
];
const CUISINES = ['Any', 'Indian', 'North Indian', 'South Indian', 'Gujarati', 'Punjabi', 'Chinese', 'Italian', 'Continental'];
const BAD_CHARS = /[<>{}[\]\\|;:@#$%^*+=~`"!?_]/;
const TARGET_FIELDS: { key: keyof RecipeTargets; label: string; unit: string; min: number; max: number }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal', min: 100, max: 3000 },
  { key: 'protein_g', label: 'Protein', unit: 'g', min: 0, max: 250 },
  { key: 'carbs_g', label: 'Carbs', unit: 'g', min: 0, max: 500 },
  { key: 'fat_g', label: 'Fat', unit: 'g', min: 0, max: 200 },
];

function Section({ title, hint, index, children }: { title: string; hint?: string; index: number; children: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 70).duration(420)}>
      <Card style={{ gap: 12, padding: 16 }}>
        <View style={{ gap: 2 }}>
          <AppText variant="heading">{title}</AppText>
          {hint ? <AppText variant="caption" color="muted">{hint}</AppText> : null}
        </View>
        {children}
      </Card>
    </Animated.View>
  );
}

const Wrap = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

function NumberBox({ label: lbl, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, gap: 4 }}>
      <AppText variant="caption" color="muted">{lbl}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg, paddingHorizontal: 12 }}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="Any"
          placeholderTextColor={colors.muted}
          accessibilityLabel={`${lbl} target per serving`}
          style={{ flex: 1, minHeight: 48, fontFamily: fonts.semibold, fontSize: 16, color: colors.text }}
        />
        <AppText variant="caption" color="muted">{unit}</AppText>
      </View>
    </View>
  );
}

export function CreateRecipeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'CreateRecipe'>) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const prefs = user?.preferences;

  const [ingredients, setIngredients] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [ingError, setIngError] = useState<string | null>(null);
  const [servings, setServings] = useState(2);
  const [diet, setDiet] = useState<DietType | null>(prefs?.diet_type ?? null);
  const [cuisine, setCuisine] = useState('Any');
  const [allergies, setAllergies] = useState<string[]>(prefs?.allergies ?? []);
  const [targets, setTargets] = useState<Record<keyof RecipeTargets, string>>({ calories: '', protein_g: '', carbs_g: '', fat_g: '' });
  const [formError, setFormError] = useState<string | null>(null);

  const addIngredients = (raw: string) => {
    const parts = raw.split(/[,\n]/).map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (!parts.length) return;
    const next = [...ingredients];
    for (const p of parts) {
      if (p.length > 40) return setIngError('Ingredient names must be 40 characters or fewer.');
      if (BAD_CHARS.test(p)) return setIngError(`"${p.slice(0, 20)}" has characters we can't use. Use plain names like "paneer".`);
      if (next.some((x) => x.toLowerCase() === p.toLowerCase())) continue;
      if (next.length >= MAX_INGREDIENTS) return setIngError(`You can add up to ${MAX_INGREDIENTS} ingredients.`);
      next.push(p);
    }
    setIngredients(next);
    setDraft('');
    setIngError(null);
    setFormError(null);
  };

  const toggleAllergy = (a: string) => setAllergies((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));
  const allergyChips = Array.from(new Set([...ALLERGEN_OPTIONS, ...allergies]));

  const fillFromDailyTargets = () => {
    const g = user?.goals;
    if (!g) return;
    const meals = Math.max(prefs?.meals_per_day ?? 3, 1);
    setTargets({
      calories: String(Math.round(g.calories / meals / 10) * 10),
      protein_g: String(Math.round(g.protein_g / meals)),
      carbs_g: String(Math.round(g.carbs_g / meals)),
      fat_g: String(Math.round(g.fat_g / meals)),
    });
  };

  const submit = () => {
    const pending = draft.trim();
    const finalList = pending ? Array.from(new Set([...ingredients, ...pending.split(',').map((p) => p.trim()).filter(Boolean)])) : ingredients;
    if (finalList.length === 0) return setFormError('Add at least one ingredient to get started.');
    if (finalList.length > MAX_INGREDIENTS) return setFormError(`You can add up to ${MAX_INGREDIENTS} ingredients.`);
    if (finalList.some((i) => i.length > 40 || BAD_CHARS.test(i))) return setFormError('One of your ingredients has unsupported characters.');

    const parsed: RecipeTargets = {};
    for (const f of TARGET_FIELDS) {
      const raw = targets[f.key];
      if (!raw) continue;
      const n = Number(raw);
      if (n < f.min || n > f.max) return setFormError(`${f.label} should be between ${f.min} and ${f.max} ${f.unit}.`);
      parsed[f.key] = n;
    }
    const request: RecipeRequest = {
      ingredients: finalList,
      servings,
      diet_type: diet,
      cuisine: cuisine === 'Any' ? null : cuisine,
      allergies,
      targets: Object.keys(parsed).length ? parsed : null,
    };
    setFormError(null);
    navigation.navigate('RecipeSuggestions', { request });
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <AppText variant="heading">Create recipe</AppText>
        <Pressable onPress={() => navigation.navigate('SavedRecipes')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Saved recipes" style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' }}>
          <Ionicons name="heart-outline" size={24} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 14 }}>
        <Animated.View entering={FadeInDown.duration(400)} style={{ gap: 4, paddingBottom: 4 }}>
          <AppText variant="title">What's in your kitchen?</AppText>
          <AppText color="muted">Add what you have. We'll suggest dishes and work out the nutrition.</AppText>
        </Animated.View>

        <Section index={1} title="Ingredients" hint={`Add up to ${MAX_INGREDIENTS}. Separate several with commas.`}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1, borderRadius: radius.md, borderWidth: 1.5, borderColor: ingError ? colors.danger : colors.border, backgroundColor: colors.bg, paddingHorizontal: 14 }}>
              <TextInput
                value={draft}
                onChangeText={(t) => { setDraft(t); if (ingError) setIngError(null); }}
                onSubmitEditing={() => addIngredients(draft)}
                blurOnSubmit={false}
                returnKeyType="done"
                placeholder="e.g. paneer, spinach"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Add an ingredient"
                maxLength={120}
                style={{ minHeight: 50, fontFamily: fonts.medium, fontSize: 16, color: colors.text }}
              />
            </View>
            <Pressable
              onPress={() => addIngredients(draft)}
              accessibilityRole="button"
              accessibilityLabel="Add ingredient"
              style={{ width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="add" size={26} color={colors.onPrimary} />
            </Pressable>
          </View>
          {ingError ? <AppText variant="caption" color="danger">{ingError}</AppText> : null}

          {ingredients.length === 0 ? (
            <Pressable onPress={() => addIngredients(EXAMPLE.join(','))} accessibilityRole="button" accessibilityLabel="Use example ingredients" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
              <AppText variant="caption" color="muted">Try:</AppText>
              <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
                <AppText variant="caption" color="primary">{EXAMPLE.join(', ')}</AppText>
              </View>
            </Pressable>
          ) : (
            <Animated.View layout={LinearTransition.duration(220)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ingredients.map((ing) => (
                <Animated.View key={ing} entering={ZoomIn.springify().damping(14)} exiting={ZoomOut.duration(160)} layout={LinearTransition.duration(220)}>
                  <Pressable
                    onPress={() => setIngredients((cur) => cur.filter((x) => x !== ing))}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${ing}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingLeft: 14, paddingRight: 10, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}
                  >
                    <AppText variant="label" style={{ color: colors.text }}>{ing}</AppText>
                    <Ionicons name="close-circle" size={18} color={colors.primary} />
                  </Pressable>
                </Animated.View>
              ))}
            </Animated.View>
          )}
        </Section>

        <Section index={2} title="Servings">
          <Wrap>
            {[1, 2, 3, 4].map((n) => <Chip key={n} label={String(n)} selected={servings === n} onPress={() => setServings(n)} />)}
            <Chip label="5+" selected={servings >= 5} onPress={() => setServings(Math.max(servings, 5))} />
          </Wrap>
          {servings >= 5 ? (
            <Animated.View entering={FadeInDown.duration(250)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Pressable onPress={() => setServings(Math.max(5, servings - 1))} accessibilityRole="button" accessibilityLabel="Fewer servings" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="remove" size={22} color={colors.text} />
              </Pressable>
              <AppText variant="heading" accessibilityLabel={`${servings} servings`}>{servings} servings</AppText>
              <Pressable onPress={() => setServings(Math.min(12, servings + 1))} accessibilityRole="button" accessibilityLabel="More servings" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="add" size={22} color={colors.text} />
              </Pressable>
            </Animated.View>
          ) : null}
        </Section>

        <Section index={3} title="Diet" hint={prefs?.diet_type ? 'Filled in from your profile.' : undefined}>
          <Wrap>{DIETS.map((d) => <Chip key={d.value} label={d.label} selected={diet === d.value} onPress={() => setDiet(diet === d.value ? null : d.value)} />)}</Wrap>
        </Section>

        <Section index={4} title="Cuisine">
          <Wrap>{CUISINES.map((c) => <Chip key={c} label={c} selected={cuisine === c} onPress={() => setCuisine(c)} />)}</Wrap>
        </Section>

        <Section index={5} title="Nutrition goal" hint="Optional. Per serving. We aim close to these, not exactly.">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {TARGET_FIELDS.map((f) => (
              <NumberBox key={f.key} label={f.label} unit={f.unit} value={targets[f.key]} onChange={(v) => setTargets((t) => ({ ...t, [f.key]: v }))} />
            ))}
          </View>
          {user?.goals ? <Button label="Use my daily targets, split per meal" variant="ghost" icon="flash-outline" onPress={fillFromDailyTargets} /> : null}
        </Section>

        <Section index={6} title="Allergies" hint="Dishes with these are filtered out. Always double-check labels if an allergy is serious.">
          <Wrap>
            <Chip label="None" selected={allergies.length === 0} onPress={() => setAllergies([])} />
            {allergyChips.map((a) => <Chip key={a} label={label(a)} selected={allergies.includes(a)} onPress={() => toggleAllergy(a)} />)}
          </Wrap>
        </Section>
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 8, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border }}>
        {formError ? <Banner message={formError} /> : null}
        <Button label="Generate Recipes ✨" onPress={submit} disabled={ingredients.length === 0 && draft.trim() === ''} />
      </View>
    </SafeAreaView>
  );
}
