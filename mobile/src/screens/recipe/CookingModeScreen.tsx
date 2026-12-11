import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { radius } from '../../theme/tokens';

export function CookingModeScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'CookingMode'>) {
  const { title, steps } = route.params;
  const { colors } = useTheme();
  useKeepAwake(); // screen stays on while you cook
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Automatically read out step when changed if voice is enabled
  useEffect(() => {
    Speech.stop();
    if (voiceEnabled && !done && steps[i]) {
      Speech.speak(`Step ${i + 1}. ${steps[i]}`, {
        language: 'en-US',
        rate: 0.95,
      });
    }
    return () => {
      Speech.stop();
    };
  }, [i, done, voiceEnabled, steps]);

  const progress = useSharedValue(1 / steps.length);
  useEffect(() => {
    progress.value = withTiming(done ? 1 : (i + 1) / steps.length, { duration: 300 });
  }, [i, done, steps.length, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const last = i === steps.length - 1;

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 }}>
        <Pressable
          onPress={() => {
            Speech.stop();
            navigation.goBack();
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Exit cooking mode"
          style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}
        >
          <Ionicons name="close" size={28} color={colors.text} />
        </Pressable>
        <AppText variant="label" color="muted" numberOfLines={1} style={{ flex: 1, textAlign: 'center', marginHorizontal: 8 }}>{title}</AppText>
        <Pressable
          onPress={() => {
            if (voiceEnabled) Speech.stop();
            setVoiceEnabled(!voiceEnabled);
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Toggle voice"
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.pill,
          }}
        >
          <Ionicons name={voiceEnabled ? 'volume-high' : 'volume-mute'} size={24} color={voiceEnabled ? colors.primary : colors.muted} />
        </Pressable>
      </View>

      <View style={{ height: 6, marginHorizontal: 20, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.primary }, bar]} />
      </View>

      {done ? (
        <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
          <AppText style={{ fontSize: 64, lineHeight: 78 }}>🍽️</AppText>
          <AppText variant="title" style={{ textAlign: 'center' }}>Enjoy your meal!</AppText>
          <AppText color="muted" style={{ textAlign: 'center' }}>All {steps.length} steps done.</AppText>
          <Button label="Back to recipe" onPress={() => navigation.goBack()} style={{ alignSelf: 'stretch', marginTop: 12 }} />
        </Animated.View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 18 }} showsVerticalScrollIndicator={false}>
            <AppText variant="heading" color="primary" accessibilityLiveRegion="polite">Step {i + 1} of {steps.length}</AppText>
            <Animated.View key={i} entering={FadeInDown.duration(300)}>
              <AppText style={{ fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 28, lineHeight: 40, letterSpacing: -0.3 }}>{steps[i]}</AppText>
            </Animated.View>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 }}>
            <Button label="Previous" icon="arrow-back" variant="secondary" onPress={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} style={{ flex: 1 }} />
            <Button label={last ? 'Finish' : 'Next'} icon={last ? 'checkmark' : 'arrow-forward'} onPress={() => (last ? setDone(true) : setI((x) => x + 1))} style={{ flex: 1.4 }} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
