import React from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';
import { AppText } from './AppText';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

export function Chip({ label, selected, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      style={{
        minHeight: 42,
        paddingHorizontal: 16,
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.primary : colors.surface,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : colors.border,
      }}
    >
      <AppText variant="label" style={{ color: selected ? colors.onPrimary : colors.text }}>{label}</AppText>
    </Pressable>
  );
}
