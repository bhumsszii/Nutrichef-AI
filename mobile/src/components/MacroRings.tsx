import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { ProgressRing } from './ui/ProgressRing';

/** The NutriChef brand mark: four concentric rings (calories, protein, carbs, fat).
 *  Decorative on the Welcome screen; on Home it shows real progress via `progress`. */
export function MacroRings({ size = 240, progress = [0.82, 0.64, 0.9, 0.46] }: { size?: number; progress?: number[] }) {
  const { colors } = useTheme();
  const stroke = size * 0.07;
  const gap = size * 0.015;
  const rings = [
    { color: colors.calories, progress: progress[0] ?? 0 },
    { color: colors.protein, progress: progress[1] ?? 0 },
    { color: colors.carbs, progress: progress[2] ?? 0 },
    { color: colors.fat, progress: progress[3] ?? 0 },
  ];
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rings.map((ring, i) => {
        const s = size - i * 2 * (stroke + gap);
        return (
          <ProgressRing
            key={ring.color}
            size={s}
            stroke={stroke}
            progress={ring.progress}
            color={ring.color}
            delay={250 + i * 160}
            style={{ position: 'absolute', top: i * (stroke + gap), left: i * (stroke + gap) }}
          />
        );
      })}
    </View>
  );
}
