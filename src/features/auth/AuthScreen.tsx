import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { ShieldCheck, Info } from 'lucide-react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { AikoVectorRig } from '../mascot/components/AikoVectorRig';
import { AIKO_MOMENT_TEXTS } from '../mascot/services/aikoRiveMapper';
import { AikoSpeechBubble } from '../mascot/moments/AikoSpeechBubble';
import { useReducedMotion } from '../mascot/moments/useReducedMotion';
import { store, useAppDispatch, useAppSelector } from '../../store/store';
import { selectIsEffectiveOffline } from '../network/networkSlice';
import { useAppTheme } from '../../shared/theme/appTheme';
import { setAuthenticatedUser } from './authSlice';
import { recordDailyActivity, setUserProfile } from '../user/userSlice';
import { setSubjects, setSchedules, setExams } from '../schedule/scheduleSlice';
import { setTasks } from '../tasks/taskSlice';
import { setNotes } from '../notes/noteSlice';
import { LocalDataRepository } from '../../db/repository';
import { GoogleAuthButton } from './components/GoogleAuthButton';
import { GoogleOAuthFlow, GoogleOAuthResult } from './services/googleOAuthFlow';
import { GoogleIntegrationService } from './services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../storage/services/googleDriveSyncOrchestrator';

export const AuthScreen: React.FC = () => {
  const layout = useScreenLayoutMetrics();
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const isOffline = useAppSelector(selectIsEffectiveOffline);

  const hasInitialWebOAuthCallback = GoogleOAuthFlow.hasPendingWebRedirect();
  const skipIntro = reducedMotion || hasInitialWebOAuthCallback;

  const [welcomePokeNonce, setWelcomePokeNonce] = useState(0);
  const [googleLoading, setGoogleLoading] = useState<boolean>(hasInitialWebOAuthCallback);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [existingAccountEmail, setExistingAccountEmail] = useState<string>('');
  const [showSwitchAccountAction, setShowSwitchAccountAction] = useState<boolean>(false);

  const welcomeEntrancePlayedRef = useRef(false);
  const titleOpacity = useRef(new Animated.Value(skipIntro ? 1 : 0)).current;
  const titleY = useRef(new Animated.Value(skipIntro ? 0 : 12)).current;
  const taglineOpacity = useRef(new Animated.Value(skipIntro ? 1 : 0)).current;
  const taglineY = useRef(new Animated.Value(skipIntro ? 0 : 10)).current;
  const ctaOpacity = useRef(new Animated.Value(skipIntro ? 1 : 0)).current;
  const ctaY = useRef(new Animated.Value(skipIntro ? 0 : 16)).current;

  useEffect(() => {
    const firstAcc = LocalDataRepository.getFirstAccount();
    setExistingAccountEmail(firstAcc?.email || '');
  }, []);

  // Entrance choreography: Aiko liquid morph completes -> wordmark, tagline, then Google button
  useEffect(() => {
    if (welcomeEntrancePlayedRef.current) return;
    welcomeEntrancePlayedRef.current = true;
    if (skipIntro) {
      titleOpacity.setValue(1);
      titleY.setValue(0);
      taglineOpacity.setValue(1);
      taglineY.setValue(0);
      ctaOpacity.setValue(1);
      ctaY.setValue(0);
      return;
    }

    const anim = Animated.parallel([
      Animated.sequence([
        Animated.delay(2080),
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(titleY, {
            toValue: 0,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(2180),
        Animated.parallel([
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(taglineY, {
            toValue: 0,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(2300),
        Animated.parallel([
          Animated.timing(ctaOpacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ctaY, {
            toValue: 0,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [skipIntro, titleOpacity, titleY, taglineOpacity, taglineY, ctaOpacity, ctaY]);

  const hydrateLocalDomainToStore = useCallback(
    (opts?: { forceOnboardingComplete?: boolean; fallbackName?: string }) => {
      const loadedSchedules = LocalDataRepository.loadSchedules();
      const loadedTasks = LocalDataRepository.loadTasks();
      const loadedExams = LocalDataRepository.loadExams();
      const loadedNotes = LocalDataRepository.loadNotes();
      const savedProfile = LocalDataRepository.loadUserProfile();

      const inferredCompleted = Boolean(
        opts?.forceOnboardingComplete ||
          savedProfile?.hasCompletedOnboarding ||
          loadedSchedules.length > 0 ||
          loadedTasks.length > 0 ||
          loadedExams.length > 0
      );

      if (savedProfile) {
        const normalizedProfile = {
          ...savedProfile,
          name: savedProfile.name || opts?.fallbackName || 'Siswa',
          hasCompletedOnboarding: inferredCompleted,
        };
        if (inferredCompleted && !savedProfile.hasCompletedOnboarding) {
          LocalDataRepository.saveUserProfile(normalizedProfile, 'user');
        }
        dispatch(setUserProfile(normalizedProfile));
      } else if (opts?.forceOnboardingComplete) {
        const fallbackProfile = {
          name: opts.fallbackName || 'Siswa',
          username: '',
          school: '',
          grade: '',
          currentLevel: 1,
          levelTitle: 'Pelajar Baru',
          currentExp: 0,
          maxExp: 100,
          streakDays: 0,
          lastActiveDate: '',
          hasCompletedOnboarding: true,
        };
        LocalDataRepository.saveUserProfile(fallbackProfile, 'user');
        dispatch(setUserProfile(fallbackProfile));
      }

      // Start/continue today's daily login streak immediately on entering Beranda
      if (inferredCompleted) {
        const prevStreak = store.getState().user.streakDays;
        const prevDate = store.getState().user.lastActiveDate;
        dispatch(recordDailyActivity());
        const updatedUser = store.getState().user;
        if (updatedUser.streakDays !== prevStreak || updatedUser.lastActiveDate !== prevDate) {
          LocalDataRepository.saveUserProfile(updatedUser, 'user');
        }
      }

      dispatch(setSubjects(LocalDataRepository.loadSubjects()));
      dispatch(setSchedules(loadedSchedules));
      dispatch(setTasks(loadedTasks));
      dispatch(setExams(loadedExams));
      dispatch(setNotes(loadedNotes));
    },
    [dispatch]
  );

  const finalizeGoogleAuthResult = useCallback(
    async (oauthRes: GoogleOAuthResult) => {
      if (oauthRes.cancelled || oauthRes.redirecting) {
        return;
      }

      if (!oauthRes.ok || !oauthRes.user) {
        setGoogleError(oauthRes.error || 'Gagal masuk menggunakan akun Google.');
        return;
      }

      const localRes = await LocalDataRepository.registerOrLoginWithGoogle({
        name: oauthRes.user.name,
        email: oauthRes.user.email,
        avatarUrl: oauthRes.user.avatarUrl,
      });

      if (!localRes.ok || !localRes.user) {
        await GoogleIntegrationService.disconnect();
        const errMsg = localRes.error || 'Gagal menghubungkan akun Google di perangkat ini.';
        setGoogleError(errMsg);
        if (LocalDataRepository.hasExistingAccount()) {
          const acc = LocalDataRepository.getFirstAccount();
          setExistingAccountEmail(acc?.email || '');
          setShowSwitchAccountAction(true);
        }
        return;
      }

      setShowSwitchAccountAction(false);

      // Sync with user's personal Google Drive storage (appDataFolder)
      let restoredFromDrive = false;
      if (oauthRes.hasDriveAccess) {
        const syncRes = await GoogleDriveSyncOrchestrator.syncNow({ forceMerge: true });
        if (syncRes.ok && syncRes.hadRemoteData) {
          restoredFromDrive = true;
        }
      }

      const shouldGoStraightToHome = !localRes.isNewAccount || restoredFromDrive;

      hydrateLocalDomainToStore({
        forceOnboardingComplete: shouldGoStraightToHome,
        fallbackName: localRes.user.name,
      });

      dispatch(
        setAuthenticatedUser({
          id: localRes.user.id,
          name: localRes.user.name,
          email: localRes.user.email,
          needsCredentials: false,
          authProvider: 'google',
          avatarUrl: localRes.user.avatarUrl,
          createdAt: localRes.user.createdAt,
        })
      );

      if (restoredFromDrive) {
        Alert.alert(
          'Data Dipulihkan dari Google Drive',
          `Selamat datang kembali, ${localRes.user.name}! Jadwal dan tugas dari Google Drive akunmu berhasil disinkronkan.`,
          [{ text: 'Lanjut Belajar', style: 'default' }]
        );
      }
    },
    [dispatch, hydrateLocalDomainToStore]
  );

  // On Web, automatically complete Google OAuth when redirected back with ?code= or #access_token=
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const webRes = await GoogleOAuthFlow.completeWebRedirectIfPresent();
        if (!active || !webRes) return;
        setGoogleLoading(true);
        await finalizeGoogleAuthResult(webRes);
      } catch {
        if (active) {
          setGoogleError('Gagal menyelesaikan sesi redirect Google.');
        }
      } finally {
        if (active) setGoogleLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [finalizeGoogleAuthResult]);

  const handleGoogleAuth = useCallback(async () => {
    if (googleLoading) return;
    if (isOffline) {
      setGoogleError('Sambungkan internet terlebih dahulu untuk masuk dengan akun Google.');
      return;
    }

    setGoogleError(null);
    setShowSwitchAccountAction(false);
    setGoogleLoading(true);

    try {
      const oauthRes = await GoogleOAuthFlow.signInWithGoogle();
      if (oauthRes.redirecting) {
        return;
      }
      await finalizeGoogleAuthResult(oauthRes);
    } catch {
      setGoogleError('Terjadi kendala saat menghubungkan akun Google. Silakan coba lagi.');
    } finally {
      setGoogleLoading(false);
    }
  }, [googleLoading, isOffline, finalizeGoogleAuthResult]);

  const handleResetDeviceAccount = useCallback(async () => {
    await LocalDataRepository.resetDeviceAccount();
    setExistingAccountEmail('');
    setShowSwitchAccountAction(false);
    setGoogleError(null);
  }, []);

  const { s, fs } = layout;
  const avatarSize = s(layout.isCompactHeight ? 136 : 156);

  return (
    <View style={[styles.welcomeViewport, { backgroundColor: theme.canvas }]}>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.welcomeRoot,
          {
            maxWidth: layout.contentFrameStyle.maxWidth,
            paddingHorizontal: s(layout.isCompactWidth ? 20 : 24),
            paddingTop: layout.getTopPadding(s(4)),
            paddingBottom: Math.max(layout.safeBottom + s(20), s(32)),
          },
        ]}
      >
        {/* Top breathing space */}
        <View style={[styles.welcomeTopSpacer, { minHeight: s(16) }]} />

        {/* Center: Aiko sky-high raindrop -> splash -> morph -> wave + brand */}
        <View style={styles.welcomeCenter}>
          <AikoSpeechBubble
            text="Hai, aku Aiko!"
            delayMs={skipIntro ? 0 : 1950}
            popDurationMs={250}
            initialScale={0}
            tailPosition="bottom"
            onDark={theme.dark}
            backgroundColor={theme.surface}
            borderColor={theme.borderStrong}
            textColor={theme.text}
            reducedMotion={skipIntro}
            style={{ marginBottom: s(8) }}
          />

          <AikoVectorRig
            size={avatarSize}
            onDark={theme.dark}
            pose="senang"
            mood="happy"
            stateId="menyapa"
            momentTrigger={skipIntro ? undefined : 'greet'}
            actionClip="waveHello"
            impulseNonce={welcomePokeNonce}
            onPress={() => setWelcomePokeNonce((n) => n + 1)}
            accessibilityLabel="Aiko, Maskot MyAsisten"
          />

          <Animated.Text
            style={[
              styles.welcomeWordmark,
              {
                color: theme.text,
                fontSize: fs(30),
                marginTop: s(12),
                opacity: titleOpacity,
                transform: [{ translateY: titleY }],
              },
            ]}
          >
            MyAsisten
          </Animated.Text>

          <Animated.Text
            style={[
              styles.welcomeTagline,
              {
                color: theme.textSub,
                fontSize: fs(15),
                lineHeight: s(22),
                marginTop: s(8),
                maxWidth: s(300),
                opacity: taglineOpacity,
                transform: [{ translateY: taglineY }],
              },
            ]}
          >
            {AIKO_MOMENT_TEXTS.m1Tagline}
          </Animated.Text>
        </View>

        {/* Bottom: Google-only sign-in CTA + error recovery + security badge */}
        <Animated.View
          style={[
            styles.welcomeBottomActions,
            {
              maxWidth: s(420),
              gap: s(12),
              paddingTop: s(12),
              opacity: ctaOpacity,
              transform: [{ translateY: ctaY }],
            },
          ]}
        >
          {googleError ? (
            <View
              style={[
                styles.errorCard,
                {
                  backgroundColor: theme.dangerBg,
                  borderColor: theme.dangerBorder,
                  borderRadius: s(14),
                  padding: s(12),
                  gap: s(10),
                },
              ]}
            >
              <View style={[styles.errorHeader, { gap: s(8) }]}>
                <Info size={s(15)} color={theme.dangerText} />
                <Text
                  style={[
                    styles.errorText,
                    { color: theme.dangerText, fontSize: fs(12.5), lineHeight: s(18) },
                  ]}
                >
                  {googleError}
                </Text>
              </View>
              {showSwitchAccountAction ? (
                <TouchableOpacity
                  style={[
                    styles.switchAccountBtn,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.borderStrong,
                      borderRadius: s(10),
                      paddingVertical: s(9),
                      paddingHorizontal: s(12),
                    },
                  ]}
                  onPress={handleResetDeviceAccount}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[
                      styles.switchAccountBtnText,
                      { color: theme.text, fontSize: fs(12) },
                    ]}
                  >
                    Lepas akun lama ({existingAccountEmail || 'lokal'}) &amp; ganti Google
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <GoogleAuthButton
            mode="continue"
            loading={googleLoading}
            disabled={googleLoading}
            onPress={handleGoogleAuth}
          />

          <View style={[styles.footerSecurityBadge, { paddingTop: s(2) }]}>
            <ShieldCheck size={s(14)} color="#059669" style={{ marginRight: s(6) }} />
            <Text
              style={[
                styles.footerSecurityText,
                { color: theme.textMuted, fontSize: fs(12) },
              ]}
            >
              Masuk aman khusus dengan Akun Google
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  welcomeViewport: {
    flex: 1,
  },
  welcomeRoot: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    justifyContent: 'space-between',
    overflow: 'visible',
  },
  welcomeTopSpacer: {
    flex: 0.45,
    minHeight: 16,
  },
  welcomeCenter: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  welcomeWordmark: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: 12,
    includeFontPadding: false,
  },
  welcomeTagline: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 8,
    maxWidth: 300,
    includeFontPadding: false,
  },
  welcomeBottomActions: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: 12,
    paddingTop: 12,
  },
  errorCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  switchAccountBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  switchAccountBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerSecurityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  footerSecurityText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
