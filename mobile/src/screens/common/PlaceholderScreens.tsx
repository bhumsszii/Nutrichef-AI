import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';

function TabPlaceholder({ title, emoji, heading, message }: { title: string; emoji: string; heading: string; message: string }) {
  return (
    <Screen contentStyle={{ paddingTop: 16 }}>
      <AppText variant="title">{title}</AppText>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState emoji={emoji} title={heading} message={message} />
      </View>
    </Screen>
  );
}

export const DiscoverScreen = () => (
  <TabPlaceholder title="Discover" emoji="🔎" heading="Recipe search is on the way" message="Search by ingredient, calories or meal type. Arrives with the recipe engine (Phase 2)." />
);
export const LogScreen = () => (
  <TabPlaceholder title="Food log" emoji="🍽️" heading="You haven't logged anything today" message="Tell NutriChef what you ate and it will work out the nutrition. Arrives in Phase 3." />
);
export const PlannerScreen = () => (
  <TabPlaceholder title="Meal planner" emoji="📅" heading="Create your first AI meal plan" message="3, 7 or 14-day plans with a grocery list. Arrives in Phase 5." />
);

export function ComingSoonScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'ComingSoon'>) {
  const { colors } = useTheme();
  const { title, emoji, phase, description } = route.params;
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ paddingVertical: 16, alignSelf: 'flex-start' }}>
        <Ionicons name="close" size={26} color={colors.text} />
      </Pressable>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState emoji={emoji} title={title} message={`${description}\n\nPlanned for ${phase}.`} />
      </View>
      <Button label="Back to home" variant="secondary" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
