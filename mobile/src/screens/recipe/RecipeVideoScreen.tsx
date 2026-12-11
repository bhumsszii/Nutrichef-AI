import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useKeepAwake } from 'expo-keep-awake';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../context/ThemeContext';
import { RootStackParamList } from '../../navigation/types';
import LottieView from 'lottie-react-native';
import { fonts, radius } from '../../theme/tokens';

import { ActivityIndicator } from 'react-native';
import { videoService, TranslatedRecipe } from '../../services/videoService';

export function RecipeVideoScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'RecipeVideo'>) {
  const {
    title,
    description,
    prepMinutes,
    cookMinutes,
    servings,
    calories,
    protein_g,
    carbs_g,
    fat_g,
    ingredients,
    steps,
    tips = [],
  } = route.params;

  const { colors } = useTheme();
  useKeepAwake();

  const totalFrames = steps.length + 3;
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [language, setLanguage] = useState<'en' | 'hi'>('hi');
  const [speechRate, setSpeechRate] = useState<number>(0.92);
  const [hindiData, setHindiData] = useState<TranslatedRecipe | null>(null);
  const [translating, setTranslating] = useState(false);

  const progress = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [availableVoices, setAvailableVoices] = useState<Speech.Voice[]>([]);

  // Discover all voices supported natively on this user's device
  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((voices) => {
        setAvailableVoices(voices);
      })
      .catch((e) => {
        console.warn('Could not query voices', e);
      });
  }, []);

  // Pre-fetch Hindi translation as soon as user opens the screen
  useEffect(() => {
    setTranslating(true);
    videoService
      .translate(title, description, steps)
      .then((res) => {
        setHindiData(res);
      })
      .catch((e) => {
        console.warn('Hindi translation failed', e);
      })
      .finally(() => {
        setTranslating(false);
      });
  }, [title, description, steps]);

  useEffect(() => {
    progress.value = withTiming((currentFrame + 1) / totalFrames, { duration: 400 });
  }, [currentFrame, totalFrames, progress]);

  const progressBar = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  // Narration script calculation using real Hindi translation when active
  const getNarrationText = (frameIndex: number, lang: 'en' | 'hi'): string => {
    const activeTitle = lang === 'hi' && hindiData?.title ? hindiData.title : title;
    const activeSteps = lang === 'hi' && hindiData?.steps ? hindiData.steps : steps;

    if (frameIndex === 0) {
      if (lang === 'hi') {
        return `नमस्ते! आज हम बना रहे हैं ${activeTitle}। इसमें आपको मिलेंगे ${calories} कैलोरी और ${protein_g} ग्राम प्रोटीन। चलिए शुरू करते हैं!`;
      }
      return `Welcome to NutriChef AI! Today, we are making delicious ${title}. This gives you ${calories} calories and ${protein_g} grams of protein for ${servings} servings. Let's get cooking!`;
    }

    if (frameIndex === 1) {
      const ingList = ingredients.slice(0, 5).map((i) => i.name).join(', ');
      if (lang === 'hi') {
        return `सामग्री: हमें चाहिए ${ingList}। अपनी तैयारी पूरी रखें!`;
      }
      return `For ingredients, you will need: ${ingList}. Keep your kitchen prep ready!`;
    }

    const stepIndex = frameIndex - 2;
    if (stepIndex < activeSteps.length) {
      const stepText = activeSteps[stepIndex];
      if (lang === 'hi') {
        return `कदम ${stepIndex + 1}: ${stepText}`;
      }
      return `Step ${stepIndex + 1}: ${stepText}`;
    }

    // Outro Frame
    const tipText = tips[0] ? (lang === 'hi' ? `सुझाव: ${tips[0]}` : `Chef Tip: ${tips[0]}`) : '';
    if (lang === 'hi') {
      return `शाबाश! आपका ${activeTitle} तैयार है! आनंद लें और स्वस्थ रहें। ${tipText}`;
    }
    return `Congratulations! Your hot and fresh ${title} is ready to enjoy! Stay healthy and eat well. ${tipText}`;
  };

  const soundRef = useRef<Audio.Sound | null>(null);
  const currentPlayIdRef = useRef<number>(0);

  // Configure Audio Mode on component mount so audio plays cleanly through device speakers
  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      staysActiveInBackground: false,
    }).catch((e) => console.warn('Audio mode config error:', e));

    return () => {
      Speech.stop();
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  // Stop any active audio and speech
  const stopAllAudio = async () => {
    currentPlayIdRef.current += 1;
    Speech.stop();
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (soundRef.current) {
      const s = soundRef.current;
      soundRef.current = null;
      try {
        await s.stopAsync();
        await s.unloadAsync();
      } catch {
        // ignore unload errors
      }
    }
  };

  // Play narration whenever frame changes or language changes
  useEffect(() => {
    const playId = ++currentPlayIdRef.current;

    const playCurrentNarration = async () => {
      // Stop previous audio without bumping playId again
      Speech.stop();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (soundRef.current) {
        const s = soundRef.current;
        soundRef.current = null;
        try {
          await s.stopAsync();
          await s.unloadAsync();
        } catch {}
      }

      if (!isPlaying || playId !== currentPlayIdRef.current) return;

      const narration = getNarrationText(currentFrame, language);

      // Advance to next frame after narration finishes
      const onNarrationComplete = () => {
        if (playId !== currentPlayIdRef.current) return;
        if (isPlaying && currentFrame < totalFrames - 1) {
          timerRef.current = setTimeout(() => {
            if (playId === currentPlayIdRef.current) {
              setCurrentFrame((prev) => prev + 1);
            }
          }, 900);
        } else if (currentFrame === totalFrames - 1) {
          setIsPlaying(false);
        }
      };

      if (language === 'hi') {
        // Use ElevenLabs High-Fidelity Neural Hindi Voice
        try {
          const audioUrl = videoService.getSpeechStreamUrl(narration);
          let hasPlayed = false;

          const { sound, status } = await Audio.Sound.createAsync(
            { uri: audioUrl },
            { shouldPlay: true, volume: 1.0 },
            (playbackStatus) => {
              if (!playbackStatus.isLoaded) {
                if (playbackStatus.error) {
                  console.warn('Playback error encountered:', playbackStatus.error);
                  onNarrationComplete();
                }
                return;
              }
              if (playbackStatus.isPlaying) {
                hasPlayed = true;
              }
              if (playbackStatus.didJustFinish) {
                onNarrationComplete();
              }
            }
          );

          if (playId !== currentPlayIdRef.current) {
            sound.unloadAsync().catch(() => {});
            return;
          }

          soundRef.current = sound;
          await sound.playAsync().catch(() => {});
          return;
        } catch (err) {
          console.warn('ElevenLabs audio stream error, falling back to local speech:', err);
          if (playId !== currentPlayIdRef.current) return;
        }
      }

      // Local Speech fallback (or default English)
      const hindiVoice = availableVoices.find(
        (v) =>
          v.language.toLowerCase().startsWith('hi') ||
          v.identifier.toLowerCase().includes('hindi') ||
          v.identifier.toLowerCase().includes('hi-in')
      );

      const speakOptions: Speech.SpeechOptions = {
        rate: speechRate,
        pitch: 1.0,
        onError: () => {
          Speech.speak(narration, { rate: speechRate });
        },
        onDone: onNarrationComplete,
      };

      if (language === 'hi') {
        if (hindiVoice) {
          speakOptions.voice = hindiVoice.identifier;
          speakOptions.language = hindiVoice.language;
        } else {
          speakOptions.language = 'hi-IN';
        }
      } else {
        speakOptions.language = 'en-US';
      }

      if (playId === currentPlayIdRef.current) {
        Speech.speak(narration, speakOptions);
      }
    };

    playCurrentNarration();

    return () => {
      Speech.stop();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentFrame, isPlaying, language, speechRate, hindiData, availableVoices]);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      await stopAllAudio();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
  };

  const handleNext = async () => {
    if (currentFrame < totalFrames - 1) {
      await stopAllAudio();
      setCurrentFrame((prev) => prev + 1);
    }
  };

  const handlePrev = async () => {
    if (currentFrame > 0) {
      await stopAllAudio();
      setCurrentFrame((prev) => prev - 1);
    }
  };

  const handleLanguageToggle = async () => {
    await stopAllAudio();
    setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'));
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: '#0f172a' }}>
      <StatusBar barStyle="light-content" />

      {/* Top Video Story Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 18,
          paddingVertical: 10,
        }}
      >
        <Pressable
          onPress={() => {
            stopAllAudio();
            navigation.goBack();
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close video"
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: 'rgba(255,255,255,0.15)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="close" size={24} color="#ffffff" />
        </Pressable>

        <AppText variant="caption" style={{ color: '#94a3b8', fontWeight: '700', letterSpacing: 0.5 }}>
          AI COOKING REEL • {currentFrame + 1}/{totalFrames}
        </AppText>

        {/* Language switch button (English / Hindi) */}
        <Pressable
          onPress={handleLanguageToggle}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: radius.pill,
            backgroundColor: language === 'hi' ? '#ea580c' : '#2563eb',
          }}
        >
          <AppText variant="caption" style={{ color: '#ffffff', fontWeight: '800' }}>
            {language === 'hi' ? '🇮🇳 हिन्दी' : '🌐 EN'}
          </AppText>
        </Pressable>
      </View>

      {/* Segmented Story Progress Bar */}
      <View style={{ height: 4, marginHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 4, backgroundColor: '#38bdf8', borderRadius: 2 }, progressBar]} />
      </View>

      {/* Main Video Frame Visuals */}
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 16 }}>
        {/* Frame 0: Introduction Card */}
        {currentFrame === 0 && (
          <Animated.View
            key="frame-0"
            entering={FadeIn.duration(400)}
            style={{
              width: '100%',
              backgroundColor: '#1e293b',
              borderRadius: radius.xl,
              padding: 24,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <View
              style={{
                width: 90,
                height: 90,
                borderRadius: 45,
                backgroundColor: 'rgba(56, 189, 248, 0.15)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText style={{ fontSize: 50 }}>🥘</AppText>
            </View>

            <AppText variant="title" style={{ color: '#f8fafc', textAlign: 'center', fontSize: 24 }}>
              {language === 'hi' && hindiData?.title ? hindiData.title : title}
            </AppText>

            <AppText color="muted" style={{ textAlign: 'center', color: '#94a3b8', lineHeight: 22 }}>
              {language === 'hi' && hindiData?.description ? hindiData.description : description}
            </AppText>

            {/* Macro Stats */}
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md, backgroundColor: '#334155' }}>
                <AppText variant="caption" style={{ color: '#f59e0b', fontWeight: '700' }}>
                  🔥 {calories} kcal
                </AppText>
              </View>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md, backgroundColor: '#334155' }}>
                <AppText variant="caption" style={{ color: '#38bdf8', fontWeight: '700' }}>
                  🥩 {protein_g}g Protein
                </AppText>
              </View>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md, backgroundColor: '#334155' }}>
                <AppText variant="caption" style={{ color: '#94a3b8' }}>
                  ⏱️ {prepMinutes + cookMinutes} mins
                </AppText>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Frame 1: Ingredients Reel */}
        {currentFrame === 1 && (
          <Animated.View
            key="frame-1"
            entering={FadeIn.duration(400)}
            style={{
              width: '100%',
              backgroundColor: '#1e293b',
              borderRadius: radius.xl,
              padding: 22,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              gap: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AppText style={{ fontSize: 32 }}>🥗</AppText>
              <View>
                <AppText variant="heading" style={{ color: '#f8fafc' }}>
                  {language === 'hi' ? 'आवश्यक सामग्री' : 'Ingredients Needed'}
                </AppText>
                <AppText variant="caption" style={{ color: '#94a3b8' }}>
                  {servings} {language === 'hi' ? 'लोगों के लिए' : 'servings'}
                </AppText>
              </View>
            </View>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {ingredients.map((ing, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderRadius: radius.md,
                    backgroundColor: '#334155',
                  }}
                >
                  <AppText variant="bodyStrong" style={{ color: '#f8fafc', textTransform: 'capitalize' }}>
                    • {ing.name}
                  </AppText>
                  <AppText variant="caption" style={{ color: '#38bdf8', fontWeight: '600' }}>
                    {ing.display}
                  </AppText>
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* Frame 2..N: Step by Step Cooking Demonstration */}
        {currentFrame >= 2 && currentFrame < totalFrames - 1 && (
          <Animated.View
            key={`frame-step-${currentFrame}`}
            entering={FadeInDown.duration(350)}
            style={{
              width: '100%',
              backgroundColor: '#1e293b',
              borderRadius: radius.xl,
              padding: 24,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              alignItems: 'center',
              gap: 18,
            }}
          >
            {/* Dynamic Animated Culinary Cooking Reel */}
            <View
              style={{
                width: 130,
                height: 130,
                borderRadius: 65,
                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                borderWidth: 2,
                borderColor: 'rgba(56, 189, 248, 0.25)',
              }}
            >
              <LottieView
                autoPlay
                loop
                style={{ width: 110, height: 110 }}
                source={{
                  uri:
                    currentFrame % 2 === 0
                      ? 'https://lottie.host/5cfb6131-7e82-416b-a25b-ae8433a01090/pXf0p3dDcf.json' // Chef cooking pan
                      : 'https://lottie.host/8e6c46a6-9efd-4762-b912-4fb263ecb457/L7f5qfU6f8.json', // Boiling pot / ingredients
                }}
              />
            </View>

            <AppText variant="caption" style={{ color: '#38bdf8', letterSpacing: 1, fontWeight: '800' }}>
              {language === 'hi' ? `चरण ${currentFrame - 1} / ${steps.length}` : `STEP ${currentFrame - 1} OF ${steps.length}`}
            </AppText>

            <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
              <AppText
                style={{
                  fontFamily: fonts.semibold,
                  fontSize: 22,
                  lineHeight: 34,
                  color: '#f8fafc',
                  textAlign: 'center',
                }}
              >
                {language === 'hi' && hindiData?.steps && hindiData.steps[currentFrame - 2]
                  ? hindiData.steps[currentFrame - 2]
                  : steps[currentFrame - 2]}
              </AppText>
            </ScrollView>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="volume-medium" size={18} color="#38bdf8" />
              <AppText variant="caption" style={{ color: '#94a3b8' }}>
                {isPlaying ? (language === 'hi' ? 'आवाज़ चल रही है...' : 'Narrating...') : 'Paused'}
              </AppText>
            </View>
          </Animated.View>
        )}

        {/* Frame End: Finished Plate & Celebration */}
        {currentFrame === totalFrames - 1 && (
          <Animated.View
            key="frame-end"
            entering={FadeIn.duration(400)}
            style={{
              width: '100%',
              backgroundColor: '#1e293b',
              borderRadius: radius.xl,
              padding: 24,
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <AppText style={{ fontSize: 60 }}>🎉 🍽️</AppText>

            <AppText variant="title" style={{ color: '#f8fafc', textAlign: 'center' }}>
              {language === 'hi' ? 'स्वादिष्ट व्यंजन तैयार!' : 'Dish Complete!'}
            </AppText>

            <AppText color="muted" style={{ textAlign: 'center', color: '#94a3b8', lineHeight: 22 }}>
              {language === 'hi'
                ? `आपका ${title} परोसने के लिए तैयार है। पूरे परिवार के साथ आनंद लें!`
                : `Your freshly prepared ${title} is ready to serve. Enjoy your healthy meal!`}
            </AppText>

            {tips[0] && (
              <View style={{ padding: 12, borderRadius: radius.md, backgroundColor: '#334155', width: '100%' }}>
                <AppText variant="caption" style={{ color: '#f59e0b', fontWeight: '700' }}>
                  💡 {language === 'hi' ? 'शेफ टिप' : 'Chef Tip'}:
                </AppText>
                <AppText variant="caption" style={{ color: '#f8fafc', marginTop: 2 }}>
                  {tips[0]}
                </AppText>
              </View>
            )}

            <Button
              label={language === 'hi' ? 'रेसिपी पर वापस जाएं' : 'Back to Recipe'}
              onPress={() => {
                Speech.stop();
                navigation.goBack();
              }}
              style={{ width: '100%', marginTop: 8 }}
            />
          </Animated.View>
        )}
      </View>

      {/* Video Controls Bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 24,
          paddingVertical: 18,
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.1)',
        }}
      >
        <Pressable
          onPress={handlePrev}
          disabled={currentFrame === 0}
          style={{ opacity: currentFrame === 0 ? 0.3 : 1 }}
        >
          <Ionicons name="play-skip-back" size={28} color="#f8fafc" />
        </Pressable>

        {/* Play / Pause button */}
        <Pressable
          onPress={handleTogglePlay}
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: '#38bdf8',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={30} color="#0f172a" />
        </Pressable>

        <Pressable
          onPress={handleNext}
          disabled={currentFrame === totalFrames - 1}
          style={{ opacity: currentFrame === totalFrames - 1 ? 0.3 : 1 }}
        >
          <Ionicons name="play-skip-forward" size={28} color="#f8fafc" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
