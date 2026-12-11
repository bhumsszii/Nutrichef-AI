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
import { isEmail, passwordProblem } from '../../utils/validation';

export function RegisterScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Register'>) {
  const { signUp } = useAuth();
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const next = {
      email: isEmail(email) ? undefined : 'Enter a valid email address.',
      password: passwordProblem(password) ?? undefined,
    };
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await signUp(email, password, name);
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ paddingVertical: 16, alignSelf: 'flex-start' }}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <View style={{ gap: 6, marginBottom: 24 }}>
        <AppText variant="title">Create your account</AppText>
        <AppText color="muted">It takes a minute. You can set your goals next.</AppText>
      </View>
      <View style={{ gap: 16 }}>
        {formError ? <Banner message={formError} /> : null}
        <TextField label="Name (optional)" value={name} onChangeText={setName} autoComplete="name" textContentType="givenName" placeholder="What should we call you?" maxLength={80} />
        <TextField label="Email" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
        <TextField label="Password" value={password} onChangeText={setPassword} error={errors.password} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" hint="At least 8 characters, with a letter and a number." onSubmitEditing={submit} />
        <Button label="Create account" onPress={submit} loading={busy} />
        <Button label="I already have an account" variant="ghost" onPress={() => navigation.replace('Login')} />
      </View>
    </Screen>
  );
}
