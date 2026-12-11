import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { AuthStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { isEmail } from '../../utils/validation';

export function LoginScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Login'>) {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!isEmail(email)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ paddingVertical: 16, alignSelf: 'flex-start' }}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <View style={{ gap: 6, marginBottom: 24 }}>
        <AppText variant="title">Welcome back</AppText>
        <AppText color="muted">Sign in to see today's nutrition and your saved recipes.</AppText>
      </View>
      <View style={{ gap: 16 }}>
        {error ? <Banner message={error} /> : null}
        <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
        <TextField label="Password" value={password} onChangeText={setPassword} secure autoCapitalize="none" autoComplete="password" textContentType="password" onSubmitEditing={submit} />
        <Pressable onPress={() => navigation.navigate('ForgotPassword')} accessibilityRole="link" style={{ alignSelf: 'flex-end' }}>
          <AppText variant="label" color="primary">Forgot password?</AppText>
        </Pressable>
        <Button label="Sign in" onPress={submit} loading={busy} />
        <Button label="Create a new account" variant="ghost" onPress={() => navigation.replace('Register')} />
      </View>
    </Screen>
  );
}
