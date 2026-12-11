import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppText } from '../../components/ui/AppText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import { ApiError } from '../../services/api';
import { userService } from '../../services/userService';
import { ActivityLevel, DietType, Goal, PreferencesPatch, Sex } from '../../types';
import {
  ACTIVITY_OPTIONS, ALLERGEN_OPTIONS, CUISINE_OPTIONS, DIET_OPTIONS, GOAL_OPTIONS, SEX_OPTIONS, label,
} from '../../utils/options';

const STEPS = 3;

const parseNum = (v: string): number | null => {
  const n = Number(v.replace(',', '.').trim());
  return v.trim() === '' || Number.isNaN(n) ? null : n;
};
const inRange = (v: string, min: number, max: number) => v.trim() === '' || (parseNum(v) !== null && parseNum(v)! >= min && parseNum(v)! <= max);
const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        {hint ? <AppText variant="caption" color="muted">{hint}</AppText> : null}
      </View>
      {children}
    </View>
  );
}
const Wrap = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

export function OnboardingScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Onboarding'>) {
  const isEdit = !!route.params?.edit;
  const { user, applyUser } = useAuth();
  const { colors } = useTheme();
  const p = user?.preferences;

  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.name ?? '');
  const [age, setAge] = useState(p?.age?.toString() ?? '');
  const [sex, setSex] = useState<Sex | null>(p?.sex ?? null);
  const [height, setHeight] = useState(p?.height_cm?.toString() ?? '');
  const [weight, setWeight] = useState(p?.weight_kg?.toString() ?? '');
  const [activity, setActivity] = useState<ActivityLevel | null>(p?.activity_level ?? null);
  const [goal, setGoal] = useState<Goal | null>(p?.goal ?? null);
  const [diet, setDiet] = useState<DietType | null>(p?.diet_type ?? null);
  const [allergies, setAllergies] = useState<string[]>(p?.allergies ?? []);
  const [cuisines, setCuisines] = useState<string[]>(p?.cuisines ?? []);
  const [meals, setMeals] = useState(p?.meals_per_day ?? 3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const progress = useSharedValue(1 / STEPS);
  useEffect(() => { progress.value = withTiming((step + 1) / STEPS, { duration: 350 }); }, [step, progress]);
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const bodyErrors = {
    age: inRange(age, 13, 100) ? undefined : 'Enter an age between 13 and 100.',
    height: inRange(height, 50, 250) ? undefined : 'Enter a height between 50 and 250 cm.',
    weight: inRange(weight, 20, 400) ? undefined : 'Enter a weight between 20 and 400 kg.',
  };
  const stepBlocked = step === 0 && !!(bodyErrors.age || bodyErrors.height || bodyErrors.weight);

  const save = async (patch: PreferencesPatch, newName?: string) => {
    setError(null);
    setBusy(true);
    try {
      let me = await userService.updatePreferences({ ...patch, onboarding_completed: true });
      if (newName !== undefined && newName !== (user?.name ?? '')) me = await userService.updateName(newName);
      applyUser(me); // first-time flow: the navigator swaps to the main app automatically
      if (isEdit) navigation.goBack();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  const finish = () =>
    save(
      {
        age: parseNum(age) === null ? null : Math.round(parseNum(age)!),
        sex, height_cm: parseNum(height), weight_kg: parseNum(weight),
        activity_level: activity, goal, diet_type: diet, allergies, cuisines, meals_per_day: meals,
      },
      name.trim(),
    );

  const next = () => (step < STEPS - 1 ? setStep(step + 1) : finish());

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
        <AppText variant="caption" color="muted">Step {step + 1} of {STEPS}</AppText>
        {isEdit ? (
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.text} /></Pressable>
        ) : (
          <Pressable onPress={() => save({})} hitSlop={12} disabled={busy} accessibilityRole="button"><AppText variant="label" color="primary">Skip for now</AppText></Pressable>
        )}
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden', marginBottom: 24 }}>
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.primary }, barStyle]} />
      </View>

      <Animated.View key={step} entering={FadeIn.duration(300)} style={{ gap: 22 }}>
        {error ? <Banner message={error} /> : null}

        {step === 0 && (
          <>
            <View style={{ gap: 6 }}>
              <AppText variant="title">About you</AppText>
              <AppText color="muted">Everything here is optional. We use it to estimate your daily targets, and you can change them later.</AppText>
            </View>
            <TextField label="Name" value={name} onChangeText={setName} placeholder="What should we call you?" maxLength={80} />
            <TextField label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" error={bodyErrors.age} maxLength={3} />
            <Section title="Sex" hint="Used only in the calorie formula.">
              <Wrap>{SEX_OPTIONS.map((o) => <Chip key={o.value} label={o.label} selected={sex === o.value} onPress={() => setSex(sex === o.value ? null : o.value)} />)}</Wrap>
            </Section>
            <TextField label="Height (cm)" value={height} onChangeText={setHeight} keyboardType="decimal-pad" error={bodyErrors.height} maxLength={5} />
            <TextField label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" error={bodyErrors.weight} maxLength={5} />
          </>
        )}

        {step === 1 && (
          <>
            <View style={{ gap: 6 }}>
              <AppText variant="title">Your goal</AppText>
              <AppText color="muted">Pick what fits best right now.</AppText>
            </View>
            <Section title="What are you aiming for?">
              <Wrap>{GOAL_OPTIONS.map((o) => <Chip key={o.value} label={o.label} selected={goal === o.value} onPress={() => setGoal(goal === o.value ? null : o.value)} />)}</Wrap>
            </Section>
            <Section title="How active are you?">
              <View style={{ gap: 8 }}>
                {ACTIVITY_OPTIONS.map((o) => {
                  const sel = activity === o.value;
                  return (
                    <Pressable
                      key={o.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      onPress={() => setActivity(sel ? null : o.value)}
                      style={{ padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: sel ? colors.primary : colors.border, backgroundColor: sel ? colors.primarySoft : colors.surface }}
                    >
                      <AppText variant="bodyStrong">{o.label}</AppText>
                      <AppText variant="caption" color="muted">{o.hint}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            </Section>
          </>
        )}

        {step === 2 && (
          <>
            <View style={{ gap: 6 }}>
              <AppText variant="title">Your food</AppText>
              <AppText color="muted">Recipes will respect these.</AppText>
            </View>
            <Section title="Diet">
              <Wrap>{DIET_OPTIONS.map((o) => <Chip key={o.value} label={o.label} selected={diet === o.value} onPress={() => setDiet(diet === o.value ? null : o.value)} />)}</Wrap>
            </Section>
            <Section title="Allergies" hint="Treated as strict exclusions where possible. If an allergy is serious, always check ingredients yourself.">
              <Wrap>{ALLERGEN_OPTIONS.map((a) => <Chip key={a} label={label(a)} selected={allergies.includes(a)} onPress={() => setAllergies(toggle(allergies, a))} />)}</Wrap>
            </Section>
            <Section title="Favourite cuisines">
              <Wrap>{CUISINE_OPTIONS.map((c) => <Chip key={c} label={c} selected={cuisines.includes(c.toLowerCase())} onPress={() => setCuisines(toggle(cuisines, c.toLowerCase()))} />)}</Wrap>
            </Section>
            <Section title="Meals per day">
              <Wrap>{[2, 3, 4, 5].map((n) => <Chip key={n} label={String(n)} selected={meals === n} onPress={() => setMeals(n)} />)}</Wrap>
            </Section>
          </>
        )}
      </Animated.View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 28 }}>
        {step > 0 ? <Button label="Back" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} disabled={busy} /> : null}
        <Button label={step === STEPS - 1 ? (isEdit ? 'Save' : 'Finish') : 'Next'} onPress={next} loading={busy} disabled={stepBlocked} style={{ flex: 2 }} />
      </View>
    </Screen>
  );
}
