import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';
import { AppText } from '../ui/AppText';

interface Props {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

/** kcal + P / C / F, colour-coded with the same macro colours as the Home rings. */
export function MacroPills({ calories, protein_g, carbs_g, fat_g }: Props) {
  const { colors } = useTheme();
  const items = [
    { k: 'kcal', v: Math.round(calories), c: colors.calories },
    { k: 'protein', v: `${Math.round(protein_g)}g`, c: colors.protein },
    { k: 'carbs', v: `${Math.round(carbs_g)}g`, c: colors.carbs },
    { k: 'fat', v: `${Math.round(fat_g)}g`, c: colors.fat },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }} accessible accessibilityLabel={`${Math.round(calories)} calories, ${Math.round(protein_g)} grams protein, ${Math.round(carbs_g)} grams carbs, ${Math.round(fat_g)} grams fat per serving`}>
      {items.map((it) => (
        <View key={it.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: it.c }} />
          <AppText variant="caption" style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>{it.v}</AppText>
          <AppText variant="caption" color="muted">{it.k}</AppText>
        </View>
      ))}
    </View>
  );
}
