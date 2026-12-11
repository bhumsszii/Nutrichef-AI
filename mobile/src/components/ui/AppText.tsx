import React from 'react';
import { Text, TextProps } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { ThemeColors, typeScale, TypeVariant } from '../../theme/tokens';

interface Props extends TextProps {
  variant?: TypeVariant;
  color?: keyof ThemeColors;
}

export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return <Text {...rest} style={[typeScale[variant], { color: colors[color] }, style]} />;
}
