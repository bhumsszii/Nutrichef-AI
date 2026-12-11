import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SuggestionCard, SuggestionSkeletonCard } from '../../components/recipe/SuggestionCard';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { recipeService } from '../../services/recipeService';
import { radius } from '../../theme/tokens';
import { SuggestionsResponse } from '../../types/recipe';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string; fixable: boolean }
  | { status: 'ready'; data: SuggestionsResponse };

const LOADING_LINES = ['🤖 Finding dishes…', '🥗 Balancing the nutrition…', '👨‍🍳 Picking the best ideas…'];

export function RecipeSuggestionsScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'RecipeSuggestions'>) {
  const { request } = route.params;
  const { colors } = useTheme();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [line, setLine] = useState(0);
  const runId = useRef(0);

  const load = useCallback(async () => {
    const id = ++runId.current; // ignore results from an older request (retry, unmount)
    setState({ status: 'loading' });
    try {
      const data = await recipeService.suggestions(request);
      if (id === runId.current) setState({ status: 'ready', data });
    } catch (e) {
      if (id !== runId.current) return;
      const err = e instanceof ApiError ? e : null;
      setState({
        status: 'error',
        message: err?.message ?? 'Something went wrong. Please try again.',
        fixable: err?.code === 'ingredient_conflict' || err?.code === 'no_suggestions' || err?.code === 'validation_error',
      });
    }
  }, [request]);

  useEffect(() => {
    load();
    return () => { runId.current++; };
  }, [load]);

  useEffect(() => {
    if (state.status !== 'loading') return;
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 2400);
    return () => clearInterval(t);
  }, [state.status]);

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 14 }}>
        <View style={{ gap: 6 }}>
          <AppText variant="title">{state.status === 'ready' ? 'Pick a dish' : 'Finding dishes'}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {request.ingredients.map((i) => (
              <View key={i} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
                <AppText variant="caption" style={{ color: colors.text }}>{i}</AppText>
              </View>
            ))}
          </View>
        </View>

        {state.status === 'loading' && (
          <View style={{ gap: 14 }} accessibilityLiveRegion="polite" accessibilityLabel="Finding dishes">
            <Animated.View key={line} entering={FadeIn.duration(350)}>
              <AppText variant="bodyStrong" color="primary">{LOADING_LINES[line]}</AppText>
            </Animated.View>
            {[0, 1, 2].map((i) => <SuggestionSkeletonCard key={i} />)}
          </View>
        )}

        {state.status === 'error' && (
          <Animated.View entering={FadeInDown.duration(350)} style={{ gap: 8 }}>
            <EmptyState emoji="🍳" title="We couldn't find dishes" message={state.message} />
            {!state.fixable ? <Button label="Try again" onPress={load} /> : null}
            <Button label="Edit ingredients" variant={state.fixable ? 'primary' : 'secondary'} onPress={() => navigation.goBack()} />
          </Animated.View>
        )}

        {state.status === 'ready' && (
          <View style={{ gap: 14 }}>
            {state.data.source === 'mock' ? (
              <Banner tone="info" message="Demo mode: these dishes come from a built-in generator, not the AI. The server needs a Gemini API key for real suggestions." />
            ) : null}
            {state.data.suggestions.map((s, i) => (
              <SuggestionCard key={s.name} suggestion={s} index={i} onPress={() => navigation.navigate('RecipeDetail', { request, suggestion: s })} />
            ))}
            <AppText variant="caption" color="muted" style={{ textAlign: 'center' }}>{state.data.disclaimer}</AppText>
            <Button label="Show different ideas" variant="secondary" icon="refresh" onPress={load} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
