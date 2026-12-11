import { NavigationProp, useNavigation } from '@react-navigation/native';
import React from 'react';
import { Alert, View } from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { Screen } from '../../components/ui/Screen';
import { useAuth } from '../../context/AuthContext';
import { ThemeMode, useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { radius } from '../../theme/tokens';
import { ACTIVITY_OPTIONS, DIET_OPTIONS, GOAL_OPTIONS, label } from '../../utils/options';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <AppText color="muted">{k}</AppText>
      <AppText variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</AppText>
    </View>
  );
}

export function ProfileScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  if (!user) return null;

  const p = user.preferences;
  const g = user.goals;
  const initial = (user.name ?? user.email).charAt(0).toUpperCase();
  const goalLabel = GOAL_OPTIONS.find((o) => o.value === p?.goal)?.label;
  const activityLabel = ACTIVITY_OPTIONS.find((o) => o.value === p?.activity_level)?.label;
  const dietLabel = DIET_OPTIONS.find((o) => o.value === p?.diet_type)?.label;

  const confirmSignOut = () =>
    Alert.alert('Sign out?', "You'll need to sign in again to see your data.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: () => signOut() },
    ]);

  const confirmDelete = () =>
    Alert.alert('Delete your account?', 'This permanently removes your account, goals and preferences. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account', style: 'destructive',
        onPress: () => deleteAccount().catch(() => Alert.alert("Couldn't delete account", 'Please check your connection and try again.')),
      },
    ]);

  return (
    <Screen contentStyle={{ paddingTop: 16, gap: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="title" style={{ color: colors.onPrimary }}>{initial}</AppText>
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="heading">{user.name ?? 'Your profile'}</AppText>
          <AppText variant="caption" color="muted">{user.email}</AppText>
        </View>
        <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
          <AppText variant="caption" color="primary">{user.plan === 'pro' ? 'Pro' : 'Free plan'}</AppText>
        </View>
      </View>

      <Card style={{ gap: 12 }}>
        <AppText variant="heading">Daily targets</AppText>
        {g ? (
          <>
            <Row k="Calories" v={`${g.calories.toLocaleString('en-IN')} kcal`} />
            <Row k="Protein" v={`${g.protein_g} g`} />
            <Row k="Carbs" v={`${g.carbs_g} g`} />
            <Row k="Fat" v={`${g.fat_g} g`} />
            <Row k="Fibre" v={`${g.fibre_g} g`} />
            <AppText variant="caption" color="muted">
              {g.source === 'calculated'
                ? 'Estimated from your details. This is general guidance, not medical advice.'
                : g.source === 'custom'
                ? 'Set by you.'
                : 'Standard targets. Add your details to personalise them.'}
            </AppText>
          </>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <AppText variant="heading">About you</AppText>
        <Row k="Goal" v={goalLabel ?? 'Not set'} />
        <Row k="Activity" v={activityLabel ?? 'Not set'} />
        <Row k="Diet" v={dietLabel ?? 'Not set'} />
        <Row k="Allergies" v={p?.allergies.length ? p.allergies.map(label).join(', ') : 'None'} />
        <Row k="Cuisines" v={p?.cuisines.length ? p.cuisines.map((c) => c.replace(/\b\w/g, (m) => m.toUpperCase())).join(', ') : 'Not set'} />
        <Button label="Edit details" variant="secondary" icon="create-outline" onPress={() => nav.navigate('Onboarding', { edit: true })} />
      </Card>

      <Button label="Saved recipes" variant="secondary" icon="heart-outline" onPress={() => nav.navigate('SavedRecipes')} />

      <Card style={{ gap: 12 }}>
        <AppText variant="heading">Appearance</AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {THEME_OPTIONS.map((o) => <Chip key={o.value} label={o.label} selected={mode === o.value} onPress={() => setMode(o.value)} />)}
        </View>
      </Card>

      <View style={{ gap: 10 }}>
        <Button label="Sign out" variant="secondary" icon="log-out-outline" onPress={confirmSignOut} />
        <Button label="Delete account" variant="danger" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}
