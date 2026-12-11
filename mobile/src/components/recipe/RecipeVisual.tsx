import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { AppText } from '../ui/AppText';
import { dishEmoji, dishGradient } from '../../utils/recipeVisual';

interface Props {
  name: string;
  height: number;
  radius?: number;
  emojiSize?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Placeholder food visual: deterministic gradient + emoji per dish. Children render on top (badges, buttons). */
export function RecipeVisual({ name, height, radius = 18, emojiSize = 56, style, children }: Props) {
  const colors = dishGradient(name);
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ height, borderRadius: radius, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ position: 'absolute', right: -height * 0.25, top: -height * 0.3, width: height * 0.9, height: height * 0.9, borderRadius: height, backgroundColor: 'rgba(255,255,255,0.14)' }} />
      <View style={{ position: 'absolute', left: -height * 0.2, bottom: -height * 0.35, width: height * 0.7, height: height * 0.7, borderRadius: height, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      <AppText style={{ fontSize: emojiSize, lineHeight: emojiSize * 1.2 }}>{dishEmoji(name)}</AppText>
      {children}
    </LinearGradient>
  );
}
