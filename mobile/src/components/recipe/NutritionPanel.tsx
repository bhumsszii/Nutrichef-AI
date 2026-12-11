import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';
import { Goals } from '../../types';
import { NutritionBlock } from '../../types/recipe';
import { fmtNum } from '../../utils/recipeVisual';
import { AppText } from '../ui/AppText';
import { Card } from '../ui/Card';
import { ProgressRing } from '../ui/ProgressRing';

interface Props {
  nutrition: NutritionBlock;
  target: Record<string, { target: number; actual: number }> | null;
  goals: Goals | null;
  servings: number;
}

const TARGET_LABELS: Record<string, [string, string]> = {
  calories: ['Calories', 'kcal'],
  protein_g: ['Protein', 'g'],
  carbs_g: ['Carbs', 'g'],
  fat_g: ['Fat', 'g'],
};

export function NutritionPanel({ nutrition, target, goals, servings }: Props) {
  const { colors } = useTheme();
  const n = nutrition.per_serving;
  const macros = [
    { label: 'Protein', value: n.protein_g, goal: goals?.protein_g, color: colors.protein },
    { label: 'Carbs', value: n.carbs_g, goal: goals?.carbs_g, color: colors.carbs },
    { label: 'Fat', value: n.fat_g, goal: goals?.fat_g, color: colors.fat },
  ];
  const confidenceColor = nutrition.confidence === 'good' ? colors.primary : colors.carbs;

  return (
    <Card style={{ gap: 16, borderRadius: radius.xl }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="heading">Nutrition per serving</AppText>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt }}>
          <AppText variant="caption" style={{ color: confidenceColor }}>Estimate</AppText>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }} accessible accessibilityLabel={`${fmtNum(n.calories)} calories per serving`}>
        <AppText variant="display" style={{ color: colors.calories }}>{fmtNum(n.calories)}</AppText>
        <AppText variant="bodyStrong" color="muted">kcal</AppText>
      </View>

      {target ? (
        <View style={{ gap: 4, padding: 12, borderRadius: radius.md, backgroundColor: colors.primarySoft }}>
          {Object.entries(target).map(([k, v]) => {
            const [lbl, unit] = TARGET_LABELS[k] ?? [k, ''];
            return (
              <AppText key={k} variant="caption" style={{ color: colors.text }}>
                {lbl}: target {fmtNum(v.target)} {unit} · this recipe {fmtNum(v.actual)} {unit}
              </AppText>
            );
          })}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {macros.map((m) => (
          <View key={m.label} style={{ alignItems: 'center', gap: 6, flex: 1 }} accessible accessibilityLabel={`${m.label}: ${Math.round(m.value)} grams${m.goal ? `, ${Math.round((m.value / m.goal) * 100)} percent of your daily target` : ''}`}>
            <ProgressRing size={76} stroke={8} progress={m.goal ? m.value / m.goal : 0} color={m.color}>
              <AppText variant="label">{Math.round(m.value)}g</AppText>
            </ProgressRing>
            <AppText variant="caption" color="muted">{m.label}</AppText>
            {m.goal ? <AppText variant="caption" color="muted" style={{ marginTop: -4 }}>{Math.round((m.value / m.goal) * 100)}% of day</AppText> : null}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[
          { k: 'Fibre', v: `${n.fibre_g.toFixed(1)} g` },
          { k: 'Sugar', v: `${n.sugar_g.toFixed(1)} g` },
          { k: 'Sodium', v: `${fmtNum(n.sodium_mg)} mg` },
        ].map((x) => (
          <View key={x.k} style={{ flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 2 }}>
            <AppText variant="caption" color="muted">{x.k}</AppText>
            <AppText variant="bodyStrong">{x.v}</AppText>
          </View>
        ))}
      </View>

      <View style={{ gap: 4 }}>
        <AppText variant="caption" color="muted">
          Whole recipe ({servings} {servings === 1 ? 'serving' : 'servings'}): {fmtNum(nutrition.total.calories)} kcal · {Math.round(nutrition.total.protein_g)} g protein
        </AppText>
        <AppText variant="caption" color="muted">{nutrition.label}. Real values vary with brands, portions and cooking.</AppText>
        {nutrition.notes.map((note) => <AppText key={note} variant="caption" style={{ color: colors.carbs }}>{note}</AppText>)}
      </View>
    </Card>
  );
}
