import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';
import { Suggestion } from '../../types/recipe';
import { AppText } from '../ui/AppText';
import { Skeleton } from '../ui/Skeleton';
import { MacroPills } from './MacroPills';
import { RecipeVisual } from './RecipeVisual';

interface Props {
  suggestion: Suggestion;
  index: number;
  onPress: () => void;
}

export function SuggestionCard({ suggestion: s, index, onPress }: Props) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View entering={FadeInDown.delay(index * 110).duration(450)}>
      <Animated.View style={anim}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${s.name}, ${Math.round(s.nutrition.calories)} calories, ${s.cook_time_minutes} minutes. View recipe`}
          onPress={onPress}
          onPressIn={() => (scale.value = withTiming(0.98, { duration: 90 }))}
          onPressOut={() => (scale.value = withTiming(1, { duration: 140 }))}
          style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 10, gap: 12 }}
        >
          <RecipeVisual name={s.name} height={116} radius={radius.md}>
            <View style={{ position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.38)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill }}>
                <Ionicons name="time-outline" size={13} color="#fff" />
                <AppText variant="caption" style={{ color: '#fff' }}>{s.cook_time_minutes} min</AppText>
              </View>
              <View style={{ backgroundColor: 'rgba(0,0,0,0.38)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill }}>
                <AppText variant="caption" style={{ color: '#fff' }}>{s.difficulty}</AppText>
              </View>
            </View>
          </RecipeVisual>

          <View style={{ paddingHorizontal: 4, gap: 8 }}>
            <AppText variant="heading">{s.name}</AppText>
            {s.description ? <AppText variant="caption" color="muted" numberOfLines={2}>{s.description}</AppText> : null}
            <MacroPills {...s.nutrition} />
            <AppText variant="caption" color="muted" numberOfLines={1}>
              {s.main_ingredients.slice(0, 5).join(' · ')}
            </AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
              <AppText variant="caption" color="muted">Per serving, estimated</AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <AppText variant="label" color="primary">View recipe</AppText>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </View>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export function SuggestionSkeletonCard() {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 10, gap: 12 }}>
      <Skeleton height={116} radius={radius.md} />
      <View style={{ paddingHorizontal: 4, gap: 10 }}>
        <Skeleton height={20} width="70%" />
        <Skeleton height={13} width="95%" />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Skeleton height={26} width={70} radius={13} />
          <Skeleton height={26} width={64} radius={13} />
          <Skeleton height={26} width={64} radius={13} />
        </View>
      </View>
    </View>
  );
}
