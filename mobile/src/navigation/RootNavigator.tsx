import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AppText } from '../components/ui/AppText';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/tokens';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { ComingSoonScreen } from '../screens/common/PlaceholderScreens';
import { DiscoverScreen } from '../screens/discover/DiscoverScreen';
import { LogScreen } from '../screens/log/LogScreen';
import { PlannerScreen } from '../screens/planner/PlannerScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { CookingModeScreen } from '../screens/recipe/CookingModeScreen';
import { CreateRecipeScreen } from '../screens/recipe/CreateRecipeScreen';
import { RecipeDetailScreen } from '../screens/recipe/RecipeDetailScreen';
import { RecipeSuggestionsScreen } from '../screens/recipe/RecipeSuggestionsScreen';
import { PantryStashScreen } from '../screens/kitchen/PantryStashScreen';
import { RecipeVideoScreen } from '../screens/recipe/RecipeVideoScreen';
import { SavedRecipesScreen } from '../screens/recipe/SavedRecipesScreen';
import { AuthStackParamList, RootStackParamList, TabParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const TAB_ICONS: Record<keyof TabParamList, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  Home: ['home', 'home-outline'],
  Discover: ['search', 'search-outline'],
  Log: ['restaurant', 'restaurant-outline'],
  Planner: ['calendar', 'calendar-outline'],
  Profile: ['person', 'person-outline'],
};

function Tabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={TAB_ICONS[route.name][focused ? 0 : 1]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Discover" component={DiscoverScreen} />
      <Tab.Screen name="Log" component={LogScreen} options={{ title: 'Food log' }} />
      <Tab.Screen name="Planner" component={PlannerScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function Splash({ offline, onRetry }: { offline?: boolean; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      <AppText variant="title">NutriChef AI</AppText>
      {offline ? (
        <>
          <AppText color="muted" style={{ textAlign: 'center' }}>
            Can't reach NutriChef. Check your internet connection and try again.
          </AppText>
          <Button label="Try again" onPress={onRetry!} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

export function RootNavigator() {
  const { status, user, retryBoot } = useAuth();
  const { colors, isDark } = useTheme();

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary },
  };

  let content: React.ReactNode;
  if (status === 'loading') {
    content = <Splash />;
  } else if (status === 'offline') {
    content = <Splash offline onRetry={retryBoot} />;
  } else if (status === 'signedOut' || !user) {
    content = (
      <AuthStack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
        <AuthStack.Screen name="Login" component={LoginScreen} />
        <AuthStack.Screen name="Register" component={RegisterScreen} />
        <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      </AuthStack.Navigator>
    );
  } else if (!user.preferences?.onboarding_completed) {
    content = (
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
      </RootStack.Navigator>
    );
  } else {
    content = (
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="Tabs" component={Tabs} />
        <RootStack.Screen name="Onboarding" component={OnboardingScreen} options={{ presentation: 'modal' }} />
        <RootStack.Screen name="ComingSoon" component={ComingSoonScreen} options={{ animation: 'slide_from_bottom' }} />
        <RootStack.Screen name="CreateRecipe" component={CreateRecipeScreen} />
        <RootStack.Screen name="RecipeSuggestions" component={RecipeSuggestionsScreen} />
        <RootStack.Screen name="RecipeDetail" component={RecipeDetailScreen} />
        <RootStack.Screen name="CookingMode" component={CookingModeScreen} options={{ animation: 'fade', gestureEnabled: false }} />
        <RootStack.Screen name="SavedRecipes" component={SavedRecipesScreen} />
        <RootStack.Screen name="PantryStash" component={PantryStashScreen} />
        <RootStack.Screen name="RecipeVideo" component={RecipeVideoScreen} options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
      </RootStack.Navigator>
    );
  }

  return <NavigationContainer theme={navTheme}>{content}</NavigationContainer>;
}
