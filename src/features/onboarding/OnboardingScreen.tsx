import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { completeOnboarding } from '../user/userSlice';
import { deriveFallbackUsername, setUsername } from '../settings/settingsSlice';
import { LocalDataRepository } from '../../db/repository';
import { getDateOnlyString } from '../../shared/utils/dateUtils';
import { ArrowRight } from 'lucide-react-native';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { AikoMood, AikoPose } from '../mascot/services/aikoBrain';
import { AikoRigStateId } from '../mascot/assets/aikoParametricRig';
import { AIKO_MOMENT_TEXTS } from '../mascot/services/aikoRiveMapper';
import { AikoSpeechBubble } from '../mascot/moments/AikoSpeechBubble';
import { AikoMomentPrimaryButton } from '../mascot/moments/AikoMomentButton';
import { AikoOnboardingProgressBar } from '../mascot/moments/AikoOnboardingProgressBar';
import { useReducedMotion } from '../mascot/moments/useReducedMotion';

const slides: Array<{
  id: number;
  title: string;
  desc: string;
  pose: AikoPose;
  mood: AikoMood;
  bubbleText: string;
}> = [
    {
      id: 1,
      title: 'Kenalan dengan Aiko, pendamping belajarmu',
      desc: 'Tahan tombol mikrofon untuk atur jadwal kelas, hitung mundur ujian, dan cicil tugas dengan tenang.',
      pose: 'senang',
      mood: 'normal',
      bubbleText: AIKO_MOMENT_TEXTS.m2Bubble,
    },
    {
      id: 2,
      title: 'Ritme belajar jernih setiap hari',
      desc: 'Aiko hadir duluan saat ujian semakin dekat dan menemani sesi fokusmu sampai tuntas.',
      pose: 'semangat',
      mood: 'sparkle',
      bubbleText: AIKO_MOMENT_TEXTS.m3Bubble,
    },
  ];

export const OnboardingScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const reducedMotion = useReducedMotion();
  const existingName = useAppSelector((s) => s.user.name || s.auth.user?.name || '');
  const authEmail = useAppSelector((s) => s.auth.user?.email || '');

  const [activeSlide, setActiveSlide] = useState(0);
  const [navDirection, setNavDirection] = useState<'forward' | 'back'>('forward');
  const [bubbleReplayKey, setBubbleReplayKey] = useState(0);
  const [waveNonce, setWaveNonce] = useState(0);
  const [m3StateId, setM3StateId] = useState<AikoRigStateId>('surprised');
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [name, setName] = useState(existingName);
  const [grade, setGrade] = useState('');
  const [school, setSchool] = useState('');

  // Slide entrance/exit animated values (RN Animated native driver — zero JS rAF SVG loops)
  const stageOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const stageY = useRef(new Animated.Value(reducedMotion ? 0 : 14)).current;
  const copyOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const copyY = useRef(new Animated.Value(reducedMotion ? 0 : 10)).current;

  const isFormSlide = activeSlide >= slides.length;
  const isNameValid = name.trim().length > 0;
  const isButtonDisabled = isFormSlide && !isNameValid;

  // Orchestrate M2 (slide 0) and M3 (slide 1) beats per Bab 6.3 & Bab 7.3
  useEffect(() => {
    if (isFormSlide) return;

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    setBubbleReplayKey((k) => k + 1);

    if (reducedMotion || navDirection === 'back') {
      // Returning from next slide: Aiko already in place, replay bubblePop only (Bab 6.1 & 7.1)
      stageOpacity.setValue(1);
      stageY.setValue(0);
      copyOpacity.setValue(1);
      copyY.setValue(0);
      if (activeSlide === 1) {
        setM3StateId('semangat');
      }
      return;
    }

    // Forward entrance choreography
    stageOpacity.setValue(0);
    stageY.setValue(14);
    copyOpacity.setValue(0);
    copyY.setValue(10);

    if (activeSlide === 0) {
      // M2 Beat 1 (0.00-0.40s): Aiko fade + rise 14u
      Animated.parallel([
        Animated.timing(stageOpacity, {
          toValue: 1,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stageY, {
          toValue: 0,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();

      // M2 Beat 2 (0.30s): fire waveHello clip
      timers.push(setTimeout(() => setWaveNonce((n) => n + 1), 300));

      // M2 Beat 4 (1.10-1.45s): title & desc fade + rise 10u
      Animated.sequence([
        Animated.delay(1100),
        Animated.parallel([
          Animated.timing(copyOpacity, {
            toValue: 1,
            duration: 350,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(copyY, {
            toValue: 0,
            duration: 350,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (activeSlide === 1) {
      // M3 Beat 1 (0.00-0.35s): enter as surprised
      setM3StateId('surprised');
      Animated.parallel([
        Animated.timing(stageOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(stageY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();

      // M3 Beat 3 (0.55s): blend surprised -> semangat (0.30s smooth blend in Rive)
      timers.push(setTimeout(() => setM3StateId('semangat'), 550));

      // M3 Beat 4 (0.90-1.35s): title & desc enter
      Animated.sequence([
        Animated.delay(900),
        Animated.parallel([
          Animated.timing(copyOpacity, {
            toValue: 1,
            duration: 400,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(copyY, {
            toValue: 0,
            duration: 400,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [activeSlide, isFormSlide, navDirection, reducedMotion, stageOpacity, stageY, copyOpacity, copyY]);

  const navigateSlide = (targetSlide: number, direction: 'forward' | 'back') => {
    if (isTransitioning) return;
    if (reducedMotion || direction === 'back') {
      setNavDirection(direction);
      setActiveSlide(targetSlide);
      return;
    }
    // Bab 4.6 quick exit (<= 0.18s) before switching slide
    setIsTransitioning(true);
    Animated.parallel([
      Animated.timing(stageOpacity, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(copyOpacity, {
        toValue: 0,
        duration: 120,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsTransitioning(false);
      setNavDirection(direction);
      setActiveSlide(targetSlide);
    });
  };

  const handleNext = () => {
    if (!isFormSlide) {
      navigateSlide(activeSlide + 1, 'forward');
    } else {
      handleFinish();
    }
  };

  const handleBack = () => {
    if (activeSlide > 0) {
      navigateSlide(activeSlide - 1, 'back');
    }
  };

  const handleSkip = () => {
    // Bab 7.4: Skip goes straight to form without playing M3
    setNavDirection('forward');
    setActiveSlide(slides.length);
  };

  const handleFinish = () => {
    if (!isNameValid) return;
    const trimmedName = name.trim();
    const trimmedGrade = grade.trim();
    const trimmedSchool = school.trim();
    const initialUsername = deriveFallbackUsername(trimmedName, authEmail);
    const today = getDateOnlyString();

    LocalDataRepository.saveUserProfile({
      name: trimmedName,
      username: initialUsername,
      grade: trimmedGrade,
      school: trimmedSchool,
      currentLevel: 1,
      levelTitle: 'Pelajar Baru',
      currentExp: 0,
      maxExp: 100,
      streakDays: 1,
      lastActiveDate: today,
      hasCompletedOnboarding: true,
    });

    dispatch(setUsername(initialUsername));
    dispatch(
      completeOnboarding({
        name: trimmedName,
        grade: trimmedGrade,
        school: trimmedSchool,
      })
    );
  };

  const layout = useScreenLayoutMetrics();
  const topPadding = layout.getTopPadding(10);

  const progressStep = Math.min(3, activeSlide + 1) as 1 | 2 | 3;
  const activeSlideConfig = !isFormSlide ? slides[activeSlide] : null;
  const activeAikoStateId: AikoRigStateId = activeSlide === 0 ? 'menyapa' : m3StateId;
  const bubbleDelayMs =
    navDirection === 'back' || reducedMotion ? 0 : activeSlide === 0 ? 850 : 250;
  const ctaDelayMs =
    navDirection === 'back' || reducedMotion || isFormSlide
      ? 0
      : activeSlide === 0
        ? 1450
        : 1250;

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      <View
        style={[
          styles.container,
          layout.contentFrameStyle,
          {
            paddingHorizontal: layout.isCompactWidth ? 20 : 26,
            paddingBottom: Math.max(layout.safeBottom + 18, 28),
          },
        ]}
      >
        {/* Top Row: Thin Progress Bar (1/3, 2/3, 3/3) + Back arrow from slide 2 + Quiet Skip (Bab 4.3) */}
        <AikoOnboardingProgressBar
          step={progressStep}
          totalSteps={3}
          showBack={activeSlide > 0}
          onBack={handleBack}
          showSkip={!isFormSlide}
          onSkip={handleSkip}
          accentColor="#56C4FF"
          reducedMotion={reducedMotion}
        />

        {!isFormSlide && activeSlideConfig ? (
          <View style={styles.carouselContainer}>
            {/* Speech Bubble above Aiko (Bab 4.1, M2: 0.85s, M3: 0.25s) */}
            <AikoSpeechBubble
              text={activeSlideConfig.bubbleText}
              popKey={`${activeSlide}-${bubbleReplayKey}`}
              delayMs={bubbleDelayMs}
              tailPosition="bottom"
              onDark
              reducedMotion={reducedMotion}
              style={styles.bubbleWrap}
            />

            {/* Centered Translucent Water-Droplet Aiko with Static Safe View Ripple Rings (Bab 6.1) */}
            <Animated.View
              style={[
                styles.rippleStage,
                {
                  opacity: stageOpacity,
                  transform: [{ translateY: stageY }],
                },
              ]}
            >
              <View pointerEvents="none" style={styles.rippleRingOuter} />
              <View pointerEvents="none" style={styles.rippleRingInner} />
              <AikoLiveAvatar
                size={156}
                onDark
                pose={activeSlideConfig.pose}
                mood={activeSlideConfig.mood}
                stateId={activeAikoStateId}
                actionClip={activeSlide === 0 ? 'waveHello' : undefined}
                impulseNonce={activeSlide === 0 ? waveNonce : 0}
                onPress={
                  activeSlide === 0 ? () => setWaveNonce((n) => n + 1) : undefined
                }
                accessibilityLabel="Aiko, pendamping belajarmu"
              />
            </Animated.View>

            <Animated.View
              style={{
                opacity: copyOpacity,
                transform: [{ translateY: copyY }],
                alignItems: 'center',
              }}
            >
              <Text style={styles.slideTitle}>{activeSlideConfig.title}</Text>
              <Text style={styles.slideDesc}>{activeSlideConfig.desc}</Text>
            </Animated.View>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formContainer}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formHero}>
              <AikoLiveAvatar size={116} onDark pose="merayakan" mood="sparkle" />
              <Text style={styles.formTitle}>Kenalan dulu yuk</Text>
              <Text style={styles.formSubtitle}>
                Tulis nama panggilanmu supaya Aiko bisa menyapamu setiap hari.
              </Text>
            </View>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>Nama panggilan (wajib)</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Misal: Raka"
                placeholderTextColor="#64799B"
                style={styles.textInputBold}
                autoFocus
              />
            </View>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>Kelas / jenjang (opsional)</Text>
              <TextInput
                value={grade}
                onChangeText={setGrade}
                placeholder="Misal: XI IPA 2 atau Mahasiswa"
                placeholderTextColor="#64799B"
                style={styles.textInputRegular}
              />
            </View>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>Sekolah / kampus (opsional)</Text>
              <TextInput
                value={school}
                onChangeText={setSchool}
                placeholder="Misal: SMA Negeri 3"
                placeholderTextColor="#64799B"
                style={styles.textInputRegular}
              />
            </View>
          </ScrollView>
        )}

        {/* Shared Primary CTA Button (Bab 4.2) */}
        <View style={styles.bottomBar}>
          <AikoMomentPrimaryButton
            key={`cta-${activeSlide}`}
            label={
              !isFormSlide
                ? AIKO_MOMENT_TEXTS.m2m3NextCta
                : isNameValid
                  ? 'Mulai belajar'
                  : 'Isi nama panggilan dahulu'
            }
            onPress={handleNext}
            disabled={isButtonDisabled}
            delayMs={ctaDelayMs}
            backgroundColor="#FFFFFF"
            textColor="#0E1B33"
            rightIcon={
              !isFormSlide || isNameValid ? (
                <ArrowRight size={17} color="#0E1B33" strokeWidth={2.2} />
              ) : undefined
            }
            reducedMotion={reducedMotion}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B162C',
  },
  container: {
    flex: 1,
    paddingHorizontal: 26,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  carouselContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleWrap: {
    marginBottom: 8,
  },
  rippleStage: {
    width: 216,
    height: 216,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  rippleRingOuter: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.12)',
  },
  rippleRingInner: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 1.1,
    borderColor: 'rgba(125, 211, 252, 0.20)',
  },
  slideTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 31,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  slideDesc: {
    color: '#A6B9D8',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    paddingHorizontal: 10,
  },
  formContainer: {
    paddingVertical: 14,
    gap: 12,
  },
  formHero: {
    alignItems: 'center',
    marginBottom: 8,
  },
  formTitle: {
    fontSize: 23,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 6,
  },
  formSubtitle: {
    color: '#A6B9D8',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 4,
    paddingHorizontal: 18,
    lineHeight: 19,
  },
  inputCard: {
    backgroundColor: 'rgba(21, 34, 56, 0.92)',
    borderRadius: 15,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(226, 242, 255, 0.12)',
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#9EB2D0',
    marginBottom: 5,
  },
  textInputBold: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#EEF4FF',
    paddingVertical: 2,
  },
  textInputRegular: {
    fontSize: 14,
    fontWeight: '500',
    color: '#EEF4FF',
    paddingVertical: 2,
  },
  bottomBar: {
    marginTop: 12,
  },
});

export default OnboardingScreen;
