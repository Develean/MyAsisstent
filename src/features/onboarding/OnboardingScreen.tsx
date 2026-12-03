import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { completeOnboarding } from '../user/userSlice';
import { deriveFallbackUsername, setUsername } from '../settings/settingsSlice';
import { LocalDataRepository } from '../../db/repository';
import { getDateOnlyString } from '../../shared/utils/dateUtils';
import { ArrowRight } from 'lucide-react-native';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { AikoMood, AikoPose } from '../mascot/services/aikoBrain';

const slides: Array<{
  id: number;
  title: string;
  desc: string;
  pose: AikoPose;
  mood: AikoMood;
}> = [
  {
    id: 1,
    title: 'Kenalan dengan Aiko, pendamping belajarmu',
    desc: 'Tahan tombol mikrofon untuk atur jadwal kelas, hitung mundur ujian, dan cicil tugas dengan tenang.',
    pose: 'senang',
    mood: 'normal',
  },
  {
    id: 2,
    title: 'Ritme belajar jernih setiap hari',
    desc: 'Aiko hadir duluan saat ujian semakin dekat dan menemani sesi fokusmu sampai tuntas.',
    pose: 'semangat',
    mood: 'sparkle',
  },
];

export const OnboardingScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const existingName = useAppSelector((s) => s.user.name || s.auth.user?.name || '');
  const authEmail = useAppSelector((s) => s.auth.user?.email || '');
  const [activeSlide, setActiveSlide] = useState(0);
  const [name, setName] = useState(existingName);
  const [grade, setGrade] = useState('');
  const [school, setSchool] = useState('');

  const isFormSlide = activeSlide >= slides.length;
  const isNameValid = name.trim().length > 0;
  const isButtonDisabled = isFormSlide && !isNameValid;

  const handleNext = () => {
    if (!isFormSlide) {
      setActiveSlide(activeSlide + 1);
    } else {
      handleFinish();
    }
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

  const insets = useSafeAreaInsets();
  const topPadding =
    Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0, 20) + 10;

  return (
    <View style={[styles.root, { paddingTop: topPadding }]}>
      {/* Deep Clear Ocean Background Gradient */}
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="oceanOnboardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#0F234A" />
            <Stop offset="100%" stopColor="#0B162C" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#oceanOnboardGrad)" />
      </Svg>

      <View style={[styles.container, { paddingBottom: Math.max(insets.bottom + 18, 28) }]}>
        {/* Top Row: Quiet Skip */}
        <View style={styles.headerRow}>
          <View style={styles.dotsRow}>
            {[0, 1, 2].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  activeSlide === idx ? styles.dotActive : styles.dotInactive,
                ]}
              />
            ))}
          </View>
          {!isFormSlide ? (
            <TouchableOpacity
              onPress={() => setActiveSlide(slides.length)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.skipText}>Lewati</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {!isFormSlide ? (
          <View style={styles.carouselContainer}>
            {/* Centered Translucent Water-Droplet Aiko with Concentric Ripple Rings */}
            <View style={styles.rippleStage}>
              <Svg
                style={StyleSheet.absoluteFill}
                width="100%"
                height="100%"
                viewBox="0 0 220 220"
                pointerEvents="none"
              >
                <Circle cx={110} cy={110} r={66} fill="none" stroke="rgba(125,211,252,0.18)" strokeWidth={1.1} />
                <Circle cx={110} cy={110} r={96} fill="none" stroke="rgba(125,211,252,0.10)" strokeWidth={1.0} />
              </Svg>
              <AikoLiveAvatar
                size={156}
                onDark
                pose={slides[activeSlide].pose}
                mood={slides[activeSlide].mood}
              />
            </View>

            <Text style={styles.slideTitle}>{slides[activeSlide].title}</Text>
            <Text style={styles.slideDesc}>{slides[activeSlide].desc}</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formContainer}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formHero}>
              <AikoLiveAvatar size={112} onDark pose="merayakan" mood="sparkle" />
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

        {/* Quiet Off-White Primary Button (Unslop Dark-Theme Standard — Zero Neon) */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            onPress={handleNext}
            disabled={isButtonDisabled}
            style={[styles.ctaButton, isButtonDisabled && styles.ctaButtonDisabled]}
            activeOpacity={0.86}
          >
            <Text style={styles.ctaButtonText}>
              {!isFormSlide
                ? 'Lanjut'
                : isNameValid
                  ? 'Mulai belajar'
                  : 'Isi nama panggilan dahulu'}
            </Text>
            {(!isFormSlide || isNameValid) ? (
              <ArrowRight size={17} color="#0E1B33" strokeWidth={2.2} />
            ) : null}
          </TouchableOpacity>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 24,
    backgroundColor: '#56C4FF',
  },
  dotInactive: {
    width: 6,
    backgroundColor: 'rgba(226, 242, 255, 0.24)',
  },
  skipText: {
    color: '#9EB2D0',
    fontWeight: '600',
    fontSize: 13.5,
  },
  carouselContainer: {
    alignItems: 'center',
    marginVertical: 'auto',
  },
  rippleStage: {
    width: 216,
    height: 216,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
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
  ctaButton: {
    borderRadius: 14,
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaButtonDisabled: {
    opacity: 0.45,
  },
  ctaButtonText: {
    color: '#0E1B33',
    fontWeight: '700',
    fontSize: 14.5,
  },
});

export default OnboardingScreen;
