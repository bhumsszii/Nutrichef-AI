import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { radius } from '../../theme/tokens';
import { AppText } from './AppText';

export function Banner({ message, tone = 'error' }: { message: string; tone?: 'error' | 'info' }) {
  const { colors } = useTheme();
  const isError = tone === 'error';
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md,
        backgroundColor: isError ? colors.dangerSoft : colors.primarySoft,
      }}
    >
      <Ionicons name={isError ? 'alert-circle' : 'information-circle'} size={20} color={isError ? colors.danger : colors.primary} />
      <AppText variant="caption" style={{ flex: 1, color: isError ? colors.danger : colors.text }}>{message}</AppText>
    </View>
  );
}
