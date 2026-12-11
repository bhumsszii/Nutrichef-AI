import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';
import { Button } from './Button';

interface Props {
  emoji: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ emoji, title, message, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 24 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <AppText style={{ fontSize: 30, lineHeight: 38 }}>{emoji}</AppText>
      </View>
      <AppText variant="heading" style={{ textAlign: 'center' }}>{title}</AppText>
      {message ? <AppText color="muted" style={{ textAlign: 'center' }}>{message}</AppText> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="secondary" style={{ marginTop: 6 }} /> : null}
    </View>
  );
}
