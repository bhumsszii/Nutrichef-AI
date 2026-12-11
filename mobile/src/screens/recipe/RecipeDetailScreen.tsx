import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NutritionPanel } from '../../components/recipe/NutritionPanel';
import { RecipeVisual } from '../../components/recipe/RecipeVisual';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { recipeService } from '../../services/recipeService';
import { radius } from '../../theme/tokens';
import { Recipe } from '../../types/recipe';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; recipe: Recipe };
const LOADING_LINES = ['👨‍🍳 Creating your recipe…', '🥗 Calculating nutrition…', '📏 Measuring the ingredients…'];

function Stat({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
      <Ionicons name={icon} size={18} color={colors.primary} />
      <AppText variant="caption" color="muted">{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

export function RecipeDetailScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'RecipeDetail'>) {
  const { recipeId, request, suggestion } = route.params;
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [state, setState] = useState<State>({ status: 'loading' });
  const [servings, setServings] = useState<number | null>(null);
  const [scaling, setScaling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [line, setLine] = useState(0);
  const runId = useRef(0);
  const scaleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scaleId = useRef(0);

  const load = useCallback(async () => {
    const id = ++runId.current;
    setState({ status: 'loading' });
    try {
      let recipe: Recipe;
      if (recipeId) recipe = await recipeService.get(recipeId);
      else if (request && suggestion) recipe = await recipeService.generate(request, suggestion);
      else throw new ApiError(0, 'bad_params', 'This recipe link is incomplete.');
      if (id !== runId.current) return;
      setServings(recipe.servings);
      setState({ status: 'ready', recipe });
      // after generate, pin the id so a retry/refresh re-opens the same saved recipe instead of generating a new one
      if (!recipeId) navigation.setParams({ recipeId: recipe.id });
    } catch (e) {
      if (id === runId.current) setState({ status: 'error', message: e instanceof ApiError ? e.message : 'Something went wrong. Please try again.' });
    }
  }, [recipeId, request, suggestion, navigation]);

  useEffect(() => {
    load();
    return () => {
      runId.current++;
      if (scaleTimer.current) clearTimeout(scaleTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.status !== 'loading') return;
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 2400);
    return () => clearInterval(t);
  }, [state.status]);

  const changeServings = (next: number) => {
    if (state.status !== 'ready' || next < 1 || next > 12) return;
    setServings(next);
    setNotice(null);
    if (scaleTimer.current) clearTimeout(scaleTimer.current);
    const id = ++scaleId.current;
    scaleTimer.current = setTimeout(async () => {
      setScaling(true);
      try {
        const scaled = await recipeService.get(state.recipe.id, next); // deterministic scaling on the server
        if (id === scaleId.current) setState({ status: 'ready', recipe: scaled });
      } catch (e) {
        if (id === scaleId.current) {
          setServings(state.recipe.servings);
          setNotice(e instanceof ApiError ? e.message : "Couldn't update servings. Please try again.");
        }
      } finally {
        if (id === scaleId.current) setScaling(false);
      }
    }, 350);
  };

  const toggleFavorite = async () => {
    if (state.status !== 'ready') return;
    const r = state.recipe;
    const want = !r.is_favorite;
    setState({ status: 'ready', recipe: { ...r, is_favorite: want } }); // optimistic
    try {
      want ? await recipeService.addFavorite(r.id) : await recipeService.removeFavorite(r.id);
    } catch (e) {
      setState((s) => (s.status === 'ready' ? { status: 'ready', recipe: { ...s.recipe, is_favorite: !want } } : s));
      setNotice(e instanceof ApiError ? e.message : "Couldn't update your saved recipes. Please try again.");
    }
  };

  const TopButton = ({ icon, onPress, label, active }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; active?: boolean }) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={22} color={active ? '#FF6B8A' : '#fff'} />
    </Pressable>
  );

  if (state.status !== 'ready') {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
        </View>
        {state.status === 'loading' ? (
          <View style={{ paddingHorizontal: 20, gap: 14 }} accessibilityLiveRegion="polite" accessibilityLabel="Creating your recipe">
            <Animated.View key={line} entering={FadeIn.duration(350)}><AppText variant="bodyStrong" color="primary">{LOADING_LINES[line]}</AppText></Animated.View>
            <Skeleton height={170} radius={radius.lg} />
            <Skeleton height={28} width="75%" />
            <Skeleton height={14} />
            <View style={{ flexDirection: 'row', gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={64} width="31%" radius={radius.md} />)}</View>
            <Skeleton height={190} radius={radius.xl} />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 8 }}>
            <EmptyState emoji="🍳" title="We couldn't create this recipe" message={state.message} />
            <Button label="Try again" onPress={load} />
            <Button label="Back to dishes" variant="secondary" onPress={() => navigation.goBack()} />
          </View>
        )}
      </SafeAreaView>
    );
  }

  const r = state.recipe;
  const shownServings = servings ?? r.servings;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <RecipeVisual name={r.title} height={210 + insets.top} radius={0} emojiSize={72}>
          <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
            <TopButton icon="chevron-back" label="Go back" onPress={() => navigation.goBack()} />
            <TopButton icon={r.is_favorite ? 'heart' : 'heart-outline'} active={r.is_favorite} label={r.is_favorite ? 'Remove from saved recipes' : 'Save recipe'} onPress={toggleFavorite} />
          </View>
        </RecipeVisual>

        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 16 }}>
          <Animated.View entering={FadeInDown.duration(380)} style={{ gap: 6 }}>
            <AppText variant="title">{r.title}</AppText>
            {r.description ? <AppText color="muted">{r.description}</AppText> : null}
          </Animated.View>

          {r.source === 'mock' ? <Banner tone="info" message="Demo recipe from the built-in generator, not the AI. Add a Gemini key on the server for real recipes." /> : null}
          {notice ? <Banner message={notice} /> : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat icon="cut-outline" label="Prep" value={`${r.prep_minutes} min`} />
            <Stat icon="flame-outline" label="Cook" value={`${r.cook_minutes} min`} />
            <Stat icon="speedometer-outline" label="Level" value={r.difficulty} />
          </View>

          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 }}>
            <View>
              <AppText variant="heading">Servings</AppText>
              <AppText variant="caption" color="muted">Quantities and nutrition update</AppText>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Pressable onPress={() => changeServings(shownServings - 1)} disabled={shownServings <= 1} accessibilityRole="button" accessibilityLabel="Fewer servings"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: shownServings <= 1 ? 0.4 : 1 }}>
                <Ionicons name="remove" size={22} color={colors.text} />
              </Pressable>
              <AppText variant="heading" style={{ minWidth: 28, textAlign: 'center' }} accessibilityLabel={`${shownServings} servings`}>{shownServings}</AppText>
              <Pressable onPress={() => changeServings(shownServings + 1)} disabled={shownServings >= 12} accessibilityRole="button" accessibilityLabel="More servings"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', opacity: shownServings >= 12 ? 0.4 : 1 }}>
                <Ionicons name="add" size={22} color={colors.text} />
              </Pressable>
            </View>
          </Card>

          <View style={{ opacity: scaling ? 0.55 : 1, gap: 16 }}>
            <NutritionPanel nutrition={r.nutrition} target={r.target} goals={user?.goals ?? null} servings={r.servings} />

            <Card style={{ gap: 4 }}>
              <AppText variant="heading" style={{ marginBottom: 6 }}>Ingredients</AppText>
              {r.ingredients.map((i, idx) => (
                <View key={`${i.name}-${idx}`} style={{ paddingVertical: 9, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.border, gap: 2 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <AppText variant="bodyStrong" style={{ flex: 1, textTransform: 'capitalize' }}>{i.name}</AppText>
                    <AppText color="muted" style={{ flexShrink: 1, textAlign: 'right' }}>{i.display}</AppText>
                  </View>
                  {i.note ? <AppText variant="caption" style={{ color: colors.carbs }}>{i.note}</AppText> : null}
                </View>
              ))}
            </Card>
          </View>

          <Card style={{ gap: 14 }}>
            <AppText variant="heading">Method</AppText>
            {r.steps.map((step, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                  <AppText variant="caption" color="primary">{idx + 1}</AppText>
                </View>
                <AppText style={{ flex: 1 }}>{step}</AppText>
              </View>
            ))}
          </Card>

          {r.tips.length > 0 && (
            <Card style={{ gap: 8 }}>
              <AppText variant="heading">Tips</AppText>
              {r.tips.map((t) => <AppText key={t} color="muted">💡 {t}</AppText>)}
            </Card>
          )}

          {r.substitutions.length > 0 && (
            <Card style={{ gap: 8 }}>
              <AppText variant="heading">Out of something?</AppText>
              {r.substitutions.map((s) => <AppText key={s} color="muted">🔁 {s.replace('->', '→')}</AppText>)}
            </Card>
          )}

          <AppText variant="caption" color="muted">{r.safety_note}</AppText>
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12), gap: 8, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Button label="Start cooking" icon="restaurant" onPress={() => navigation.navigate('CookingMode', { title: r.title, steps: r.steps })} />
        <Button
          label="Play AI Cooking Reel 🎬"
          variant="secondary"
          onPress={() =>
            navigation.navigate('RecipeVideo', {
              title: r.title,
              description: r.description,
              prepMinutes: r.prep_minutes,
              cookMinutes: r.cook_minutes,
              servings: r.servings,
              calories: Math.round(r.nutrition.per_serving.calories),
              protein_g: Math.round(r.nutrition.per_serving.protein_g),
              carbs_g: Math.round(r.nutrition.per_serving.carbs_g),
              fat_g: Math.round(r.nutrition.per_serving.fat_g),
              ingredients: r.ingredients.map((i) => ({ name: i.name, display: i.display })),
              steps: r.steps,
              tips: r.tips,
            })
          }
        />
      </View>
    </View>
  );
}
