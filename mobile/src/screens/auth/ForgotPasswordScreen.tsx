import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useTheme } from '../../context/ThemeContext';
import { AuthStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { authService } from '../../services/authService';
import { isEmail, passwordProblem } from '../../utils/validation';

export function ForgotPasswordScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>) {
  const { colors } = useTheme();
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      if (!isEmail(email)) throw new ApiError(0, 'validation', 'Enter a valid email address.');
      await authService.forgotPassword(email.trim());
      setStep('reset');
    });

  const resetPassword = () =>
    run(async () => {
      if (!code.trim()) throw new ApiError(0, 'validation', 'Enter the reset code.');
      const problem = passwordProblem(password);
      if (problem) throw new ApiError(0, 'validation', problem);
      await authService.resetPassword(code.trim(), password);
      setStep('done');
    });

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ paddingVertical: 16, alignSelf: 'flex-start' }}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>

      {step === 'email' && (
        <View style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <AppText variant="title">Reset your password</AppText>
            <AppText color="muted">Enter your account email and we'll send you a reset code.</AppText>
          </View>
          {error ? <Banner message={error} /> : null}
          <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" />
          <Button label="Send reset code" onPress={sendCode} loading={busy} />
        </View>
      )}

      {step === 'reset' && (
        <View style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <AppText variant="title">Enter your code</AppText>
            <AppText color="muted">If an account exists for {email.trim()}, a code is on its way. It expires in 30 minutes.</AppText>
          </View>
          {error ? <Banner message={error} /> : null}
          <TextField label="Reset code" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
          <TextField label="New password" value={password} onChangeText={setPassword} secure autoCapitalize="none" hint="At least 8 characters, with a letter and a number." />
          <Button label="Update password" onPress={resetPassword} loading={busy} />
        </View>
      )}

      {step === 'done' && (
        <View style={{ gap: 16 }}>
          <AppText variant="title">Password updated</AppText>
          <AppText color="muted">Sign in with your new password. Any other devices have been signed out.</AppText>
          <Button label="Go to sign in" onPress={() => navigation.replace('Login')} />
        </View>
      )}
    </Screen>
  );
}
