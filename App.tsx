import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { store, useAppSelector, useAppDispatch } from './src/store/store';
import { initDatabase } from './src/db/client';
import { LocalDataRepository } from './src/db/repository';
import { LocalNotificationService } from './src/shared/notifications/notificationService';
import { GoogleIntegrationService } from './src/features/auth/services/googleIntegrationService';
import { GoogleDriveSyncOrchestrator } from './src/features/storage/services/googleDriveSyncOrchestrator';
import { setTasks } from './src/features/tasks/taskSlice';
import { setSubjects, setSchedules, setExams } from './src/features/schedule/scheduleSlice';
import { setNotes } from './src/features/notes/noteSlice';
import { setUserProfile, addExp, recordDailyActivity } from './src/features/user/userSlice';
import { claimSessionReward } from './src/features/focus/focusSlice';
import { calculateFocusExp } from './src/features/focus/focusExp';
import { setAuthenticatedUser, clearSession } from './src/features/auth/authSlice';
import {
  setDeviceOnline,
  setManualOfflineMode,
  selectIsEffectiveOffline,
} from './src/features/network/networkSlice';
import {
  hydrateSettings,
  recordFocusMinutesForDate,
} from './src/features/settings/settingsSlice';
import { SettingsStorage } from './src/features/settings/settingsStorage';
import { useAppTheme } from './src/shared/theme/appTheme';
import { NetworkMonitorService } from './src/features/network/services/networkMonitorService';
import { SpeechRecognitionService, MicMode } from './src/features/ai/services/speechRecognitionService';
import { getDateOnlyString } from './src/shared/utils/dateUtils';
import { triggerHaptic } from './src/shared/utils/haptics';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { OnboardingScreen } from './src/features/onboarding/OnboardingScreen';
import { BottomTabNavigator, RootTabParamList } from './src/shared/navigation/BottomTabNavigator';
import { QuickAddModal } from './src/shared/components/QuickAddModal';
import {
  AiVoiceAssistantModal,
  IncomingVoiceCommand,
} from './src/features/ai/components/AiVoiceAssistantModal';

const navigationRef = createNavigationContainerRef<RootTabParamList>();
const HOLD_TO_SPEAK_DELAY_MS = 260;
const DOUBLE_TAP_WINDOW_MS = 360;

WebBrowser.maybeCompleteAuthSession();
SplashScreen.preventAutoHideAsync().catch(() => {});

const MainAppContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const hasCompletedOnboarding = useAppSelector((state) => state.user.hasCompletedOnboarding);
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const settings = useAppSelector((state) => state.settings);
  const schedules = useAppSelector((state) => state.schedule.schedules);
  const exams = useAppSelector((state) => state.schedule.exams);
  const sessionCompletedPendingReward = useAppSelector(
    (state) => state.focus.sessionCompletedPendingReward
  );
  const completedDurationMinutes = useAppSelector(
    (state) => state.focus.completedDurationMinutes
  );
  const durationMinutes = useAppSelector((state) => state.focus.durationMinutes);

  const [isInitializing, setIsInitializing] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [centerMode, setCenterMode] = useState<'voice' | 'chat'>('voice');
  const [voiceModalInputMode, setVoiceModalInputMode] = useState<'voice' | 'chat'>('voice');
  const [modalInitialMode, setModalInitialMode] = useState<'task' | 'exam' | 'subject'>('task');

  // Direct Push-to-Talk state on center tab-bar Mic button
  const [isTabPttListening, setIsTabPttListening] = useState(false);
  const [tabPttSeconds, setTabPttSeconds] = useState(0);
  const [tabPttInterim, setTabPttInterim] = useState('');
  const [tabPttMode, setTabPttMode] = useState<MicMode | null>(null);
  const [incomingVoiceCommand, setIncomingVoiceCommand] = useState<IncomingVoiceCommand | null>(null);
  const [statusPill, setStatusPill] = useState<{ text: string; tone: 'info' | 'offline' } | null>(
    null
  );

  const pttHoldingRef = useRef(false);
  const pttRecordingStartedRef = useRef(false);
  const pttHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapAtRef = useRef(0);
  const statusPillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showStatusPill = useCallback((text: string, tone: 'info' | 'offline' = 'info', ms = 2400) => {
    setStatusPill({ text, tone });
    if (statusPillTimerRef.current) clearTimeout(statusPillTimerRef.current);
    statusPillTimerRef.current = setTimeout(() => {
      setStatusPill(null);
    }, ms);
  }, []);

  // Persist user UI settings whenever they change after initial hydration
  useEffect(() => {
    if (!settingsLoaded) return;
    SettingsStorage.save(settings);
  }, [settings, settingsLoaded]);

  // Synchronize real local notifications whenever notification preferences, schedules, or exams change
  useEffect(() => {
    if (!isAuthenticated || !settingsLoaded) return;
    LocalNotificationService.syncPreferenceReminders(
      settings.notifications,
      schedules,
      exams
    ).catch(() => {});
  }, [isAuthenticated, settingsLoaded, settings.notifications, schedules, exams]);

  // Real-time internet monitor (Web online/offline events + Native periodic/AppState probe)
  useEffect(() => {
    const unsubscribe = NetworkMonitorService.subscribeConnectivity((online) => {
      dispatch(setDeviceOnline(online));
    });
    return unsubscribe;
  }, [dispatch]);

  // Tab bar PTT elapsed seconds counter
  useEffect(() => {
    if (!isTabPttListening) {
      setTabPttSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setTabPttSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isTabPttListening]);

  // If app goes offline while holding PTT, cancel cleanly
  useEffect(() => {
    if (isEffectiveOffline && isTabPttListening) {
      pttHoldingRef.current = false;
      pttRecordingStartedRef.current = false;
      if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
      SpeechRecognitionService.stopListening(true);
      setIsTabPttListening(false);
      setTabPttInterim('');
      setTabPttMode(null);
    }
  }, [isEffectiveOffline, isTabPttListening]);

  // Verify active session on startup & load initial SQLite data + saved settings
  useEffect(() => {
    async function bootstrap() {
      try {
        const [savedManualOffline, savedSettings] = await Promise.all([
          NetworkMonitorService.loadManualOfflinePreference(),
          SettingsStorage.load(),
        ]);
        dispatch(setManualOfflineMode(savedManualOffline));
        if (savedSettings) {
          dispatch(hydrateSettings(savedSettings));
        }
        setSettingsLoaded(true);

        const activeUser = await LocalDataRepository.getActiveSessionUser();
        if (activeUser) {
          dispatch(
            setAuthenticatedUser({
              id: activeUser.id,
              name: activeUser.name,
              email: activeUser.email,
              needsCredentials: !!activeUser.needsCredentials,
              authProvider: activeUser.authProvider,
              avatarUrl: activeUser.avatarUrl,
              createdAt: activeUser.createdAt,
            })
          );

          const loadedSchedules = LocalDataRepository.loadSchedules();
          const loadedTasks = LocalDataRepository.loadTasks();
          const loadedExams = LocalDataRepository.loadExams();
          const loadedNotes = LocalDataRepository.loadNotes();

          const savedProfile = LocalDataRepository.loadUserProfile();
          if (savedProfile) {
            // Returning users with existing data never get interrupted by onboarding
            const inferredCompleted =
              savedProfile.hasCompletedOnboarding ||
              loadedSchedules.length > 0 ||
              loadedTasks.length > 0 ||
              loadedExams.length > 0;
            const normalizedProfile = {
              ...savedProfile,
              hasCompletedOnboarding: inferredCompleted,
            };

            if (normalizedProfile.username && !savedSettings?.username) {
              dispatch(hydrateSettings({ username: normalizedProfile.username }));
            }

            if (normalizedProfile.lastActiveDate) {
              const today = getDateOnlyString();
              const [y1, m1, d1] = normalizedProfile.lastActiveDate.split('-').map(Number);
              const [y2, m2, d2] = today.split('-').map(Number);
              const prevUTC = Date.UTC(y1, m1 - 1, d1);
              const todayUTC = Date.UTC(y2, m2 - 1, d2);
              const diffDays = Math.round((todayUTC - prevUTC) / (1000 * 60 * 60 * 24));
              if (diffDays > 1 && normalizedProfile.streakDays > 0) {
                const updated = { ...normalizedProfile, streakDays: 0 };
                LocalDataRepository.saveUserProfile(updated);
                dispatch(setUserProfile(updated));
              } else {
                dispatch(setUserProfile(normalizedProfile));
              }
            } else {
              dispatch(setUserProfile(normalizedProfile));
            }
          }

          dispatch(setSubjects(LocalDataRepository.loadSubjects()));
          dispatch(setSchedules(loadedSchedules));
          dispatch(setTasks(loadedTasks));
          dispatch(setExams(loadedExams));
          dispatch(setNotes(loadedNotes));

          if (!savedManualOffline && store.getState().network.isDeviceOnline) {
            GoogleIntegrationService.getConnectionStatus()
              .then(async (conn) => {
                if (!conn.isConnected) return;
                const syncRes = await GoogleDriveSyncOrchestrator.syncNow();
                if (syncRes.ok) {
                  const freshProfile = LocalDataRepository.loadUserProfile();
                  if (freshProfile) dispatch(setUserProfile(freshProfile));
                  dispatch(setSubjects(LocalDataRepository.loadSubjects()));
                  dispatch(setSchedules(LocalDataRepository.loadSchedules()));
                  dispatch(setTasks(LocalDataRepository.loadTasks()));
                  dispatch(setExams(LocalDataRepository.loadExams()));
                  dispatch(setNotes(LocalDataRepository.loadNotes()));
                }
              })
              .catch(() => {});
          }
        } else {
          dispatch(clearSession());
        }
      } catch (err) {
        console.warn('Bootstrap error:', err);
      } finally {
        setIsInitializing(false);
        SplashScreen.hideAsync().catch(() => {});
      }
    }

    bootstrap();
  }, [dispatch]);

  // Global handler for background focus session completion (duration-scaled EXP + weekly chart log)
  useEffect(() => {
    if (sessionCompletedPendingReward) {
      const mins = completedDurationMinutes ?? durationMinutes ?? 25;
      const reward = calculateFocusExp(mins);
      dispatch(claimSessionReward());
      dispatch(addExp(reward.totalExp));
      dispatch(recordDailyActivity());
      dispatch(recordFocusMinutesForDate({ dateISO: getDateOnlyString(), minutes: mins }));
      LocalDataRepository.recordExpAndActivity(reward.totalExp);
    }
  }, [sessionCompletedPendingReward, completedDurationMinutes, durationMinutes, dispatch]);

  const handleOpenAdd = useCallback(
    (mode: 'task' | 'exam' | 'subject' = 'task') => {
      setModalInitialMode(mode);
      setIsModalVisible(true);
    },
    []
  );

  const handleOpenAikoModal = useCallback((mode: 'voice' | 'chat' = 'voice') => {
    setVoiceModalInputMode(mode);
    setIsVoiceModalVisible(true);
  }, []);

  const handleOfflineMicPress = useCallback(() => {
    const reason = store.getState().network.manualOfflineMode
      ? 'Mode Offline aktif — matikan di Profil › Pengaturan untuk memakai Aiko.'
      : 'Tidak ada internet — perintah AI Aiko nonaktif saat offline.';
    showStatusPill(reason, 'offline', 3000);
  }, [showStatusPill]);

  const handleNavigateTab = useCallback((tab: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(tab as keyof RootTabParamList);
    }
  }, []);

  const startTabPttRecording = useCallback(async () => {
    if (!pttHoldingRef.current || selectIsEffectiveOffline(store.getState())) return;
    pttRecordingStartedRef.current = true;
    SpeechRecognitionService.stopSpeaking();
    setTabPttInterim('');
    triggerHaptic('medium');

    const res = await SpeechRecognitionService.startListening(
      {
        onStart: (mode) => {
          if (!pttHoldingRef.current) {
            SpeechRecognitionService.stopListening(true);
            return;
          }
          setIsTabPttListening(true);
          setTabPttMode(mode);
        },
        onInterimResult: (partial) => setTabPttInterim(partial),
        onFinalResult: (finalText) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          setIncomingVoiceCommand({
            id: `ptt_txt_${Date.now()}`,
            type: 'transcript',
            transcript: finalText,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
        },
        onAudioRecorded: (audioBase64, mimeType) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          setIncomingVoiceCommand({
            id: `ptt_aud_${Date.now()}`,
            type: 'audio',
            audioBase64,
            mimeType,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
        },
        onEnd: () => {
          setIsTabPttListening(false);
          setTabPttMode(null);
        },
        onError: (msg) => {
          setIsTabPttListening(false);
          setTabPttMode(null);
          setTabPttInterim('');
          setIncomingVoiceCommand({
            id: `ptt_err_${Date.now()}`,
            type: 'hint',
            hintMessage: msg,
          });
          setVoiceModalInputMode('voice');
          setIsVoiceModalVisible(true);
        },
      },
      { pushToTalk: true }
    );

    if (!res.started) {
      pttHoldingRef.current = false;
      pttRecordingStartedRef.current = false;
      setIsTabPttListening(false);
      setTabPttMode(null);
      if (res.fallbackReason) {
        setIncomingVoiceCommand({
          id: `ptt_fb_${Date.now()}`,
          type: 'hint',
          hintMessage: res.fallbackReason,
        });
        setVoiceModalInputMode('voice');
        setIsVoiceModalVisible(true);
      }
    }
  }, []);

  const handleTabPttPressIn = useCallback(() => {
    if (selectIsEffectiveOffline(store.getState()) || pttHoldingRef.current) return;
    pttHoldingRef.current = true;
    pttRecordingStartedRef.current = false;
    if (pttHoldTimerRef.current) clearTimeout(pttHoldTimerRef.current);
    pttHoldTimerRef.current = setTimeout(() => {
      if (pttHoldingRef.current) {
        startTabPttRecording();
      }
    }, HOLD_TO_SPEAK_DELAY_MS);
  }, [startTabPttRecording]);

  const handleTabPttPressOut = useCallback(async () => {
    if (!pttHoldingRef.current) return;
    pttHoldingRef.current = false;
    if (pttHoldTimerRef.current) {
      clearTimeout(pttHoldTimerRef.current);
      pttHoldTimerRef.current = null;
    }

    // If hold duration crossed threshold, finalize real Push-to-Talk recording!
    if (pttRecordingStartedRef.current) {
      pttRecordingStartedRef.current = false;
      await SpeechRecognitionService.stopListening(false);
      setIsTabPttListening(false);
      setTabPttMode(null);
      setVoiceModalInputMode('voice');
      setIsVoiceModalVisible(true);
      return;
    }

    // Quick tap in Voice mode: Double-Tap switches Mic -> Chat; Single-Tap shows subtle hint
    const now = Date.now();
    if (now - lastTapAtRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapAtRef.current = 0;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      triggerHaptic('medium');
      setCenterMode('chat');
      showStatusPill('Mode Chat AI aktif · Ketuk ikon chat untuk mengetik', 'info', 2500);
      return;
    }

    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      showStatusPill('Tahan untuk bicara · Ketuk 2× untuk mode chat', 'info', 2300);
    }, DOUBLE_TAP_WINDOW_MS);
  }, [showStatusPill]);

  // Tap handler when center button is in Chat mode: Single-Tap opens Chat AI; Double-Tap switches back to Mic!
  const handleChatButtonPress = useCallback(() => {
    if (selectIsEffectiveOffline(store.getState())) {
      handleOfflineMicPress();
      return;
    }
    const now = Date.now();
    if (now - lastTapAtRef.current <= DOUBLE_TAP_WINDOW_MS) {
      lastTapAtRef.current = 0;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      triggerHaptic('medium');
      setCenterMode('voice');
      showStatusPill('Mode Suara aktif · Tahan mikrofon untuk bicara', 'info', 2400);
      return;
    }

    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      triggerHaptic('light');
      setVoiceModalInputMode('chat');
      setIsVoiceModalVisible(true);
    }, DOUBLE_TAP_WINDOW_MS);
  }, [handleOfflineMicPress, showStatusPill]);

  if (isInitializing) {
    return null;
  }

  return (
    <>
      <StatusBar style={isAuthenticated && !hasCompletedOnboarding ? 'light' : theme.statusBarStyle} />
      {!isAuthenticated ? (
        <AuthScreen />
      ) : !hasCompletedOnboarding ? (
        <OnboardingScreen />
      ) : (
        <NavigationContainer ref={navigationRef}>
          <BottomTabNavigator
            isOffline={isEffectiveOffline}
            isPttListening={isTabPttListening}
            centerMode={centerMode}
            onOpenAddModal={handleOpenAdd}
            onOpenAikoVoice={handleOpenAikoModal}
            onOfflineMicPress={handleOfflineMicPress}
            onPushToTalkPressIn={handleTabPttPressIn}
            onPushToTalkPressOut={handleTabPttPressOut}
            onChatButtonPress={handleChatButtonPress}
          />

          {/* Non-blocking Floating Push-to-Talk HUD above Tab Bar while holding Mic */}
          {isTabPttListening && !isEffectiveOffline ? (
            <View style={styles.pttHudWrap} pointerEvents="none">
              <View
                style={[
                  styles.pttHudPill,
                  {
                    backgroundColor: theme.dark ? '#1A2942' : '#EAF3FF',
                    borderColor: theme.dark ? 'rgba(56,189,248,0.34)' : 'rgba(36,116,235,0.24)',
                  },
                ]}
              >
                <View style={styles.pttHudDot} />
                <Text
                  style={[styles.pttHudText, { color: theme.dark ? '#E2F2FF' : '#0E1B33' }]}
                  numberOfLines={2}
                >
                  {tabPttMode === 'web-speech' && tabPttInterim
                    ? `"${tabPttInterim}"`
                    : `Merekam (${tabPttSeconds}d)… lepas untuk kirim`}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Non-blocking Mode Switch / Hint / Offline Pill */}
          {!isTabPttListening && statusPill ? (
            <View style={styles.pttHudWrap} pointerEvents="none">
              <View
                style={[
                  styles.pttHudPill,
                  {
                    backgroundColor:
                      statusPill.tone === 'offline'
                        ? theme.dark
                          ? '#202B40'
                          : '#F1F5F9'
                        : theme.dark
                          ? '#162A44'
                          : '#EAF3FF',
                    borderColor:
                      statusPill.tone === 'offline'
                        ? theme.borderStrong
                        : theme.dark
                          ? 'rgba(56,189,248,0.28)'
                          : 'rgba(36,116,235,0.22)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pttHudText,
                    {
                      color:
                        statusPill.tone === 'offline'
                          ? theme.textSub
                          : theme.dark
                            ? '#7DD3FC'
                            : '#1D5FD6',
                    },
                  ]}
                  numberOfLines={2}
                >
                  {statusPill.text}
                </Text>
              </View>
            </View>
          ) : null}

          <QuickAddModal
            visible={isModalVisible}
            initialMode={modalInitialMode}
            onClose={() => setIsModalVisible(false)}
          />

          <AiVoiceAssistantModal
            visible={isVoiceModalVisible}
            inputMode={voiceModalInputMode}
            onSwitchInputMode={(nextMode) => {
              setVoiceModalInputMode(nextMode);
              setCenterMode(nextMode);
            }}
            onClose={() => setIsVoiceModalVisible(false)}
            onNavigateTab={handleNavigateTab}
            incomingCommand={incomingVoiceCommand}
            onConsumeIncomingCommand={() => setIncomingVoiceCommand(null)}
          />
        </NavigationContainer>
      )}
    </>
  );
};

export default function App() {
  const [isDbReady, setIsDbReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        await initDatabase();
        await LocalNotificationService.requestPermissions();
      } catch (err) {
        console.warn('Database initialization warning:', err);
      } finally {
        setIsDbReady(true);
      }
    }
    prepare();
  }, []);

  if (!isDbReady) {
    return null;
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <MainAppContent />
      </SafeAreaProvider>
    </Provider>
  );
}

const styles = StyleSheet.create({
  pttHudWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 94,
    alignItems: 'center',
    zIndex: 999,
  },
  pttHudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 10,
    maxWidth: 360,
  },
  pttHudDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#0EA5E9',
  },
  pttHudText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
});
