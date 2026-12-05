import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldCheck, Info, ArrowLeft } from 'lucide-react-native';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { AIKO_MOMENT_TEXTS } from '../mascot/services/aikoRiveMapper';
import { AikoSpeechBubble } from '../mascot/moments/AikoSpeechBubble';
import {
  AikoMomentPrimaryButton,
  AikoMomentSecondaryTextButton,
} from '../mascot/moments/AikoMomentButton';
import { useReducedMotion } from '../mascot/moments/useReducedMotion';
import { store, useAppDispatch, useAppSelector } from '../../store/store';
import { selectIsEffectiveOffline } from '../network/networkSlice';
import { useAppTheme } from '../../shared/theme/appTheme';
import { setAuthenticatedUser } from './authSlice';
import { recordDailyActivity, setUserProfile, updateProfile } from '../user/userSlice';
import { setSubjects, setSchedules, setExams } from '../schedule/scheduleSlice';
import { setTasks } from '../tasks/taskSlice';
import { setNotes } from '../notes/noteSlice';
import { LocalDataRepository } from '../../db/repository';
import { LoginForm } from './components/LoginForm';
import { RegisterForm } from './components/RegisterForm';
import { CompleteCredentialsModal } from './components/CompleteCredentialsModal';
import { VerifyOtpModal } from './components/VerifyOtpModal';
import { SupabaseAuthService, isSupabaseConfigured } from './services/supabaseAuth';
import { GoogleOAuthFlow, GoogleOAuthResult } from './services/googleOAuthFlow';
import { GoogleIntegrationService } from './services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from '../storage/services/googleDriveSyncOrchestrator';

export const AuthScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const isOffline = useAppSelector(selectIsEffectiveOffline);

  // M1 Welcome Gate (Bab 5): shown first before entering login/register form,
  // unless returning from a Web Google OAuth redirect (never replay Sambutan during callback!)
  const hasInitialWebOAuthCallback = GoogleOAuthFlow.hasPendingWebRedirect();
  const [authViewMode, setAuthViewMode] = useState<'welcome' | 'form'>(
    hasInitialWebOAuthCallback ? 'form' : 'welcome'
  );
  const [welcomePokeNonce, setWelcomePokeNonce] = useState(0);
  const welcomeEntrancePlayedRef = useRef(false);
  const isViewTransitioningRef = useRef(false);
  const viewOpacity = useRef(new Animated.Value(1)).current;
  const viewY = useRef(new Animated.Value(0)).current;
  const viewScale = useRef(new Animated.Value(1)).current;
  const tabOpacity = useRef(new Animated.Value(1)).current;
  const tabSlideX = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const titleY = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;
  const taglineOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const taglineY = useRef(new Animated.Value(reducedMotion ? 0 : 10)).current;

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const activeTabRef = useRef<'login' | 'register'>('login');
  activeTabRef.current = activeTab;
  const [hasExistingAccount, setHasExistingAccount] = useState<boolean>(false);
  const [existingAccountEmail, setExistingAccountEmail] = useState<string>('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [completeModalVisible, setCompleteModalVisible] = useState<boolean>(false);
  const [needsCredentialsUserId, setNeedsCredentialsUserId] = useState<number | null>(null);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState<number>(0);
  const [showOtpModal, setShowOtpModal] = useState<boolean>(false);
  const [googleLoading, setGoogleLoading] = useState<boolean>(hasInitialWebOAuthCallback);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [pendingRegistration, setPendingRegistration] = useState<{
    name: string;
    email: string;
    pass: string;
  } | null>(null);

  // Check if an account already exists on device
  useEffect(() => {
    const firstAcc = LocalDataRepository.getFirstAccount();
    const exists = Boolean(firstAcc);
    setHasExistingAccount(exists);
    setExistingAccountEmail(firstAcc?.email || '');
    // Default to login if account exists, otherwise to register
    setActiveTab(exists ? 'login' : 'register');
  }, []);

  // M1 Beat 4 (0.70-1.05s): wordmark + tagline entrance played ONCE per mount (Bab 5.1 & 5.3)
  useEffect(() => {
    if (welcomeEntrancePlayedRef.current) return;
    welcomeEntrancePlayedRef.current = true;
    if (reducedMotion) {
      titleOpacity.setValue(1);
      titleY.setValue(0);
      taglineOpacity.setValue(1);
      taglineY.setValue(0);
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
    ]);
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, titleOpacity, titleY, taglineOpacity, taglineY]);

  // Timer countdown for lockout
  useEffect(() => {
    if (lockoutSecondsLeft <= 0) return;
    const interval = setInterval(() => {
      setLockoutSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutSecondsLeft]);

  const handleTabPress = (tab: 'login' | 'register') => {
    setAuthNotice(null);
    if (tab === 'register' && hasExistingAccount) {
      const existingAccount = LocalDataRepository.getFirstAccount();
      if (existingAccount && existingAccount.needsCredentials) {
        setNeedsCredentialsUserId(existingAccount.id);
        setCompleteModalVisible(true);
        return;
      }
      // Always allow switching to the Register tab so Web/Mobile users can see the existing-account banner
      // and explicitly choose to register a new account on this device (Alert.alert is a no-op on Web).
    }
    if (tab === activeTab) return;
    setActiveTab(tab);
    if (reducedMotion) return;
    const fromX = tab === 'register' ? 18 : -18;
    tabOpacity.setValue(0.25);
    tabSlideX.setValue(fromX);
    Animated.parallel([
      Animated.timing(tabOpacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tabSlideX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleResetExistingAccountForNewSignup = useCallback(async () => {
    await LocalDataRepository.resetDeviceAccount();
    setHasExistingAccount(false);
    setExistingAccountEmail('');
    setAuthNotice('Akun lokal sebelumnya telah dilepas. Silakan isi form di bawah untuk mendaftar akun baru.');
    setActiveTab('register');
  }, []);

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

  const handleLogin = useCallback(
    async (email: string, pass: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        // If Supabase cloud auth is configured, verify online credentials
        if (isSupabaseConfigured) {
          const cloudLogin = await SupabaseAuthService.signIn(email, pass);
          if (cloudLogin.ok && cloudLogin.user) {
            // Cloud login successful -> sync to local device if not present
            if (!LocalDataRepository.hasExistingAccount()) {
              await LocalDataRepository.registerUser(
                cloudLogin.user.name,
                cloudLogin.user.email,
                pass
              );
            }
          }
        }

        // Local SQLite authentication with rate limiting & timing-safe compare
        const res = await LocalDataRepository.authenticateUser(email, pass);
        if (res.ok && res.user) {
          // Existing user logging in goes straight to Beranda (never loops back to Sambutan/Onboarding)
          hydrateLocalDomainToStore({
            forceOnboardingComplete: true,
            fallbackName: res.user.name,
          });
          dispatch(
            setAuthenticatedUser({
              id: res.user.id,
              name: res.user.name,
              email: res.user.email,
              needsCredentials: !!res.user.needsCredentials,
              createdAt: res.user.createdAt,
            })
          );
          return { ok: true };
        }

        if (res.user && res.user.needsCredentials) {
          setNeedsCredentialsUserId(res.user.id);
          setCompleteModalVisible(true);
          return {
            ok: false,
            error: res.error || 'Akun perlu dilengkapi dengan email dan kata sandi baru.',
          };
        }

        if (res.retryAfterSeconds && res.retryAfterSeconds > 0) {
          setLockoutSecondsLeft(res.retryAfterSeconds);
        }

        return { ok: false, error: res.error || 'Email atau kata sandi salah.' };
      } catch {
        return { ok: false, error: 'Terjadi kesalahan sistem saat mencoba masuk.' };
      }
    },
    [dispatch, hydrateLocalDomainToStore]
  );

  const completeLocalRegistration = useCallback(
    async (name: string, email: string, pass: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await LocalDataRepository.registerUser(name, email, pass);
      if (res.ok && res.user) {
        setHasExistingAccount(true);
        setExistingAccountEmail(res.user.email);
        dispatch(
          setAuthenticatedUser({
            id: res.user.id,
            name: res.user.name,
            email: res.user.email,
            needsCredentials: false,
            createdAt: res.user.createdAt,
          })
        );
        dispatch(updateProfile({ name: res.user.name }));
        return { ok: true };
      }
      return { ok: false, error: res.error || 'Gagal mendaftarkan akun baru.' };
    },
    [dispatch]
  );

  const handleRegister = useCallback(
    async (name: string, email: string, pass: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        setAuthNotice(null);

        // Guard against orphan cloud signup if another local account is still bound to this device
        if (LocalDataRepository.hasExistingAccount()) {
          return {
            ok: false,
            error:
              'Perangkat ini masih terhubung dengan akun sebelumnya. Klik "Ganti dengan Akun Baru" di atas untuk mendaftar akun baru.',
          };
        }

        // If Supabase cloud auth is configured and device is online, try cloud signup first
        if (isSupabaseConfigured && !isOffline) {
          const cloudRes = await SupabaseAuthService.signUp(name, email, pass);
          if (!cloudRes.ok) {
            // Fall back seamlessly to local PBKDF2 registration on transient cloud/rate-limit/SMTP errors
            if (cloudRes.canFallbackLocal) {
              return await completeLocalRegistration(name, email, pass);
            }
            return { ok: false, error: cloudRes.error || 'Gagal mendaftarkan akun di server cloud.' };
          }

          if (cloudRes.needsEmailVerification) {
            setPendingRegistration({ name, email, pass });
            setShowOtpModal(true);
            return { ok: true };
          }
        }

        // Direct local SQLite / WebFallbackStore registration
        return await completeLocalRegistration(name, email, pass);
      } catch {
        return { ok: false, error: 'Terjadi kesalahan sistem saat mendaftar.' };
      }
    },
    [isOffline, completeLocalRegistration]
  );

  const finalizeGoogleAuthResult = useCallback(
    async (oauthRes: GoogleOAuthResult) => {
      let savedWebIntent: 'login' | 'register' | null = null;
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          const raw = window.sessionStorage.getItem('myasisten_google_auth_intent');
          if (raw === 'login' || raw === 'register') {
            savedWebIntent = raw;
          }
          window.sessionStorage.removeItem('myasisten_google_auth_intent');
        }
      } catch {}

      if (oauthRes.cancelled || oauthRes.redirecting) {
        return;
      }

      if (!oauthRes.ok || !oauthRes.user) {
        setAuthViewMode('form');
        setGoogleError(oauthRes.error || 'Gagal masuk menggunakan akun Google.');
        return;
      }

      const localRes = await LocalDataRepository.registerOrLoginWithGoogle({
        name: oauthRes.user.name,
        email: oauthRes.user.email,
        avatarUrl: oauthRes.user.avatarUrl,
      });

      if (!localRes.ok || !localRes.user) {
        // Prevent storing mismatched Google Drive tokens if local account check failed
        await GoogleIntegrationService.disconnect();
        setAuthViewMode('form');
        setGoogleError(localRes.error || 'Gagal menghubungkan akun Google di perangkat ini.');
        return;
      }

      // Sync with user's personal Google Drive storage (appDataFolder)
      let restoredFromDrive = false;
      if (oauthRes.hasDriveAccess) {
        const syncRes = await GoogleDriveSyncOrchestrator.syncNow({ forceMerge: true });
        if (syncRes.ok && syncRes.hadRemoteData) {
          restoredFromDrive = true;
        }
      }

      const effectiveIntent = savedWebIntent ?? activeTabRef.current;
      const shouldGoStraightToHome =
        effectiveIntent === 'login' || !localRes.isNewAccount || restoredFromDrive;

      setHasExistingAccount(true);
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
      } else if (localRes.isNewAccount && !shouldGoStraightToHome) {
        Alert.alert(
          'Akun Google Terhubung',
          oauthRes.hasDriveAccess
            ? `Halo ${localRes.user.name}! Akunmu terdaftar dan penyimpanan otomatis aktif di Google Drive pribadimu.`
            : `Halo ${localRes.user.name}! Akun berhasil dibuat dengan Google.`,
          [{ text: 'Mulai Belajar', style: 'default' }]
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
        setAuthViewMode('form');
        setGoogleLoading(true);
        await finalizeGoogleAuthResult(webRes);
      } catch {
        if (active) {
          setAuthViewMode('form');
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
    setGoogleError(null);
    setGoogleLoading(true);

    // Remember whether user initiated Google OAuth from Login vs Register across Web redirects
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('myasisten_google_auth_intent', activeTabRef.current);
      }
    } catch {}

    try {
      const oauthRes = await GoogleOAuthFlow.signInWithGoogle();
      if (oauthRes.redirecting) {
        // Web browser is redirecting to Google consent screen
        return;
      }
      await finalizeGoogleAuthResult(oauthRes);
    } catch {
      setGoogleError('Terjadi kendala saat menghubungkan akun Google. Silakan coba lagi.');
    } finally {
      setGoogleLoading(false);
    }
  }, [googleLoading, finalizeGoogleAuthResult]);

  const handleOtpVerified = useCallback(
    async (verifiedEmail: string) => {
      if (!pendingRegistration) return;
      try {
        const res = await completeLocalRegistration(
          pendingRegistration.name,
          verifiedEmail,
          pendingRegistration.pass
        );
        setShowOtpModal(false);
        setPendingRegistration(null);

        if (!res.ok) {
          setAuthNotice(res.error || 'Gagal menyimpan akun setelah verifikasi.');
        }
      } catch {
        setShowOtpModal(false);
        setPendingRegistration(null);
        setAuthNotice('Kode valid, namun terjadi kesalahan lokal saat menyimpan data akun.');
      }
    },
    [pendingRegistration, completeLocalRegistration]
  );

  const handleContinueLocalFromOtp = useCallback(async () => {
    if (!pendingRegistration) return;
    const { name, email, pass } = pendingRegistration;
    setShowOtpModal(false);
    setPendingRegistration(null);
    const res = await completeLocalRegistration(name, email, pass);
    if (!res.ok) {
      setAuthNotice(res.error || 'Gagal mendaftarkan akun lokal.');
    }
  }, [pendingRegistration, completeLocalRegistration]);

  const transitionAuthView = useCallback(
    (nextMode: 'welcome' | 'form', nextTab?: 'login' | 'register') => {
      if (isViewTransitioningRef.current) return;
      setAuthNotice(null);
      if (reducedMotion) {
        if (nextTab) setActiveTab(nextTab);
        setAuthViewMode(nextMode);
        return;
      }

      isViewTransitioningRef.current = true;
      const goingToForm = nextMode === 'form';
      const exitY = goingToForm ? -22 : 18;
      const enterStartY = goingToForm ? 26 : -18;

      Animated.parallel([
        Animated.timing(viewOpacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(viewY, {
          toValue: exitY,
          duration: 180,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(viewScale, {
          toValue: 0.97,
          duration: 180,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (nextTab) setActiveTab(nextTab);
        setAuthViewMode(nextMode);
        viewOpacity.setValue(0);
        viewY.setValue(enterStartY);
        viewScale.setValue(0.97);

        Animated.parallel([
          Animated.timing(viewOpacity, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(viewY, {
            toValue: 0,
            duration: 290,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(viewScale, {
            toValue: 1,
            duration: 290,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => {
          isViewTransitioningRef.current = false;
        });
      });
    },
    [reducedMotion, viewOpacity, viewY, viewScale]
  );

  const handleWelcomeStart = useCallback(() => {
    transitionAuthView('form', 'register');
  }, [transitionAuthView]);

  const handleWelcomeHaveAccount = useCallback(() => {
    transitionAuthView('form', 'login');
  }, [transitionAuthView]);

  const handleBackToWelcome = useCallback(() => {
    transitionAuthView('welcome');
  }, [transitionAuthView]);

  if (authViewMode === 'welcome') {
    return (
      <View
        style={[
          styles.welcomeRoot,
          {
            backgroundColor: theme.canvas,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom + 20, 32),
          },
        ]}
      >
        <Animated.View
          style={{
            flex: 1,
            width: '100%',
            overflow: 'visible',
            opacity: viewOpacity,
            transform: [{ translateY: viewY }, { scale: viewScale }],
          }}
        >
        {/* Top ~1/3 breathing space (Bab 5.2 #4 — keep clean & empty) */}
        <View style={styles.welcomeTopSpacer} />

        {/* Center: Bubble held until lush 1.90s transform finishes (1.95s) + sky-high raindrop -> splash -> morph -> wave */}
        <View style={styles.welcomeCenter}>
          <AikoSpeechBubble
            text="Hai, aku Aiko!"
            delayMs={1950}
            popDurationMs={250}
            initialScale={0}
            tailPosition="bottom"
            onDark={theme.dark}
            backgroundColor={theme.surface}
            borderColor={theme.borderStrong}
            textColor={theme.text}
            reducedMotion={reducedMotion}
            style={{ marginBottom: 8 }}
          />

          <AikoLiveAvatar
            size={156}
            onDark={theme.dark}
            pose="senang"
            mood="normal"
            stateId="senang"
            momentTrigger="greet"
            actionClip="pokeJelly"
            impulseNonce={welcomePokeNonce}
            staticFallback={true}
            onPress={() => setWelcomePokeNonce((n) => n + 1)}
            accessibilityLabel="Aiko, Maskot MyAsisten"
          />

          <Animated.Text
            style={[
              styles.welcomeWordmark,
              {
                color: theme.text,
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
                opacity: taglineOpacity,
                transform: [{ translateY: taglineY }],
              },
            ]}
          >
            {AIKO_MOMENT_TEXTS.m1Tagline}
          </Animated.Text>
        </View>

        {/* Bottom: Primary MULAI + Secondary text-only SAYA SUDAH PUNYA AKUN */}
        <View style={styles.welcomeBottomActions}>
          <AikoMomentPrimaryButton
            label={AIKO_MOMENT_TEXTS.m1PrimaryCta}
            onPress={handleWelcomeStart}
            delayMs={2320}
            backgroundColor={theme.ctaBg}
            textColor={theme.ctaText}
            reducedMotion={reducedMotion}
          />
          <AikoMomentSecondaryTextButton
            label={AIKO_MOMENT_TEXTS.m1SecondaryCta}
            onPress={handleWelcomeHaveAccount}
            delayMs={2400}
            textColor={theme.accent}
            reducedMotion={reducedMotion}
          />
        </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas, paddingTop: Math.max(insets.top, 16) }]}>
      <Animated.View
        style={{
          flex: 1,
          opacity: viewOpacity,
          transform: [{ translateY: viewY }, { scale: viewScale }],
        }}
      >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 20, 32) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Quiet back button to M1 welcome gate */}
          <TouchableOpacity
            onPress={handleBackToWelcome}
            style={styles.backToWelcomeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke sambutan"
          >
            <ArrowLeft size={18} color={theme.textSub} />
            <Text style={[styles.backToWelcomeText, { color: theme.textSub }]}>Sambutan</Text>
          </TouchableOpacity>

          {/* Hero Header */}
          <View style={styles.heroSection}>
            <View style={styles.mascotHalo}>
              <AikoLiveAvatar
                size={92}
                onDark={theme.dark}
                pose="senang"
                mood="normal"
                staticFallback={true}
                accessibilityLabel="Aiko, Maskot MyAsisten"
              />
            </View>
            <Text style={[styles.brandTitle, { color: theme.text }]}>MyAsisten</Text>
            <Text style={[styles.brandSubtitle, { color: theme.textSub }]}>
              {AIKO_MOMENT_TEXTS.m1Tagline}
            </Text>
          </View>

          {/* Segmented Control */}
          <View style={[styles.segmentedContainer, { backgroundColor: theme.surfaceSoft }]}>
            <TouchableOpacity
              style={[
                styles.segmentTab,
                activeTab === 'login' && [styles.segmentTabActive, { backgroundColor: theme.surface }],
              ]}
              onPress={() => handleTabPress('login')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'login' }}
              accessibilityLabel="Tab Masuk"
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: activeTab === 'login' ? theme.text : theme.textSub },
                  activeTab === 'login' && styles.segmentTextActive,
                ]}
              >
                Masuk
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentTab,
                activeTab === 'register' && [styles.segmentTabActive, { backgroundColor: theme.surface }],
              ]}
              onPress={() => handleTabPress('register')}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'register' }}
              accessibilityLabel="Tab Daftar"
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: activeTab === 'register' ? theme.text : theme.textSub },
                  activeTab === 'register' && styles.segmentTextActive,
                ]}
              >
                Daftar
              </Text>
            </TouchableOpacity>
          </View>

          {/* Inline notice for existing device account on Register tab (works cleanly on both Web & Native) */}
          {activeTab === 'register' && hasExistingAccount ? (
            <View
              style={[
                styles.existingNoticeCard,
                { backgroundColor: theme.warnBg, borderColor: theme.borderStrong },
              ]}
            >
              <View style={styles.existingNoticeHeader}>
                <Info size={16} color={theme.warnText} />
                <Text style={[styles.existingNoticeTitle, { color: theme.warnText }]}>
                  Perangkat sudah terhubung ke akun lain
                </Text>
              </View>
              <Text style={[styles.existingNoticeDesc, { color: theme.textSub }]}>
                Akun terdaftar sebelumnya: {existingAccountEmail || 'Akun lokal'}. Masuk lewat tab
                Masuk, atau lepas akun lama dari perangkat ini untuk mendaftar akun baru.
              </Text>
              <TouchableOpacity
                style={[styles.switchAccountBtn, { backgroundColor: theme.surface, borderColor: theme.borderStrong }]}
                onPress={handleResetExistingAccountForNewSignup}
                activeOpacity={0.82}
              >
                <Text style={[styles.switchAccountBtnText, { color: theme.text }]}>
                  Ganti dengan Akun Baru
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {authNotice ? (
            <View
              style={[
                styles.inlineNoticeBox,
                { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
              ]}
            >
              <Text style={[styles.inlineNoticeText, { color: theme.accentSoftText }]}>
                {authNotice}
              </Text>
            </View>
          ) : null}

          {/* Active Form (Buat Akun / Masuk di atas, tombol Google di bawah form) */}
          <Animated.View
            style={{
              opacity: tabOpacity,
              transform: [{ translateX: tabSlideX }],
            }}
          >
            {activeTab === 'login' ? (
              <LoginForm
                onSubmit={handleLogin}
                onSwitchToRegister={() => handleTabPress('register')}
                lockoutSecondsLeft={lockoutSecondsLeft}
                onGooglePress={handleGoogleAuth}
                googleLoading={googleLoading}
                googleError={googleError}
              />
            ) : (
              <RegisterForm
                onSubmit={handleRegister}
                onSwitchToLogin={() => handleTabPress('login')}
                onGooglePress={handleGoogleAuth}
                googleLoading={googleLoading}
                googleError={googleError}
              />
            )}
          </Animated.View>

          {/* Security Footer Badge */}
          <View style={styles.footerSecurityBadge}>
            <ShieldCheck size={14} color="#059669" style={{ marginRight: 6 }} />
            <Text style={styles.footerSecurityText}>
              Data Terenkripsi & Tersimpan di Google Drive Pribadimu
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      </Animated.View>

      {/* Migration / Needs Credentials Modal */}
      {needsCredentialsUserId !== null && (
        <CompleteCredentialsModal
          visible={completeModalVisible}
          userId={needsCredentialsUserId}
          onSuccess={() => {
            setCompleteModalVisible(false);
            setNeedsCredentialsUserId(null);
            Alert.alert(
              'Kredensial Tersimpan',
              'Akun berhasil dilengkapi. Silakan masuk menggunakan email dan kata sandi baru.',
              [{ text: 'Lanjut Masuk', style: 'default' }]
            );
          }}
          onDismiss={() => {
            setCompleteModalVisible(false);
            setNeedsCredentialsUserId(null);
          }}
          canDismiss={true}
        />
      )}

      {/* Cloud Auth Email OTP Verification Modal */}
      {pendingRegistration !== null && (
        <VerifyOtpModal
          visible={showOtpModal}
          email={pendingRegistration.email}
          onSuccess={handleOtpVerified}
          onContinueLocal={handleContinueLocalFromOtp}
          onDismiss={() => {
            setShowOtpModal(false);
            setPendingRegistration(null);
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F3F6FA',
  },
  welcomeRoot: {
    flex: 1,
    paddingHorizontal: 26,
    justifyContent: 'space-between',
  },
  welcomeTopSpacer: {
    flex: 0.9,
  },
  welcomeCenter: {
    alignItems: 'center',
    flex: 1.4,
    justifyContent: 'center',
    overflow: 'visible',
    zIndex: 2,
  },
  welcomeWordmark: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 14,
  },
  welcomeTagline: {
    fontSize: 14.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 6,
    paddingHorizontal: 14,
  },
  welcomeBottomActions: {
    gap: 6,
    paddingTop: 12,
  },
  backToWelcomeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  backToWelcomeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  mascotHalo: {
    width: 100,
    height: 104,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  mascotImage: {
    width: 58,
    height: 58,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F1B33',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    height: 46,
    marginBottom: 16,
  },
  segmentTab: {
    flex: 1,
    height: '100%',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentTextActive: {
    fontWeight: '700',
    color: '#0F1B33',
  },
  existingNoticeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
    gap: 8,
  },
  existingNoticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  existingNoticeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  existingNoticeDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  switchAccountBtn: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  switchAccountBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  inlineNoticeBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  inlineNoticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  footerSecurityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    paddingVertical: 4,
  },
  footerSecurityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
});
