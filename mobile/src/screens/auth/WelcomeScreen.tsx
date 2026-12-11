import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { MacroRings } from '../../components/MacroRings';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { AuthStackParamList } from '../../navigation/types';

export function WelcomeScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Welcome'>) {
  return (
    <Screen scroll={false} edges={['top', 'bottom', 'left', 'right']} contentStyle={{ justifyContent: 'space-between', paddingVertical: 24 }}>
      <View style={{ alignItems: 'center', paddingTop: 24 }}>
        <MacroRings size={240} />
      </View>

      <Animated.View entering={FadeInUp.delay(900).duration(500)} style={{ gap: 12 }}>
        <AppText variant="display">Cook smart.{'\n'}Eat better.</AppText>
        <AppText color="muted">
          Recipes from what's in your kitchen, with calories and protein worked out for you.
        </AppText>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(1100).duration(500)} style={{ gap: 10 }}>
        <Button label="Create account" onPress={() => navigation.navigate('Register')} />
        <Button label="I already have an account" variant="ghost" onPress={() => navigation.navigate('Login')} />
      </Animated.View>
    </Screen>
  );
}
