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
import { setAuthenticatedUser, clearSession } from './src/features/auth/authSlice';
import {
  setDeviceOnline,
  setManualOfflineMode,
  selectIsEffectiveOffline,
} from './src/features/network/networkSlice';
import { NetworkMonitorService } from './src/features/network/services/networkMonitorService';
import { SpeechRecognitionService, MicMode } from './src/features/ai/services/speechRecognitionService';
import { getDateOnlyString } from './src/shared/utils/dateUtils';
import { triggerHaptic } from './src/shared/utils/haptics';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { BottomTabNavigator, RootTabParamList } from './src/shared/navigation/BottomTabNavigator';
import { QuickAddModal } from './src/shared/components/QuickAddModal';
import {
  AiVoiceAssistantModal,
  IncomingVoiceCommand,
} from './src/features/ai/components/AiVoiceAssistantModal';

const navigationRef = createNavigationContainerRef<RootTabParamList>();
const MIN_TAB_PTT_HOLD_MS = 300;

WebBrowser.maybeCompleteAuthSession();
SplashScreen.preventAutoHideAsync().catch(() => {});

const MainAppContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const sessionCompletedPendingReward = useAppSelector(
    (state) => state.focus.sessionCompletedPendingReward
  );

  const [isInitializing, setIsInitializing] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isVoiceModalVisible, setIsVoiceModalVisible] = useState(false);
  const [modalInitialMode, setModalInitialMode] = useState<'task' | 'exam' | 'subject'>('task');

  // Direct Push-to-Talk state on center tab-bar Mic button
  const [isTabPttListening, setIsTabPttListening] = useState(false);
  const [tabPttSeconds, setTabPttSeconds] = useState(0);
  const [tabPttInterim, setTabPttInterim] = useState('');
  const [tabPttMode, setTabPttMode] = useState<MicMode | null>(null);
  const [incomingVoiceCommand, setIncomingVoiceCommand] = useState<IncomingVoiceCommand | null>(null);

  const pttHoldingRef = useRef(false);
  const pttPressStartRef = useRef(0);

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
      SpeechRecognitionService.stopListening(true);
      setIsTabPttListening(false);
      setTabPttInterim('');
      setTabPttMode(null);
    }
  }, [isEffectiveOffline, isTabPttListening]);

  // Verify active session on startup & load initial SQLite data + saved Offline Mode preference
  useEffect(() => {
    async function bootstrap() {
      try {
        const savedManualOffline = await NetworkMonitorService.loadManualOfflinePreference();
        dispatch(setManualOfflineMode(savedManualOffline));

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

          // Load user profile & student data
          const savedProfile = LocalDataRepository.loadUserProfile();
          if (savedProfile) {
            if (savedProfile.lastActiveDate) {
              const today = getDateOnlyString();
              const [y1, m1, d1] = savedProfile.lastActiveDate.split('-').map(Number);
              const [y2, m2, d2] = today.split('-').map(Number);
              const prevUTC = Date.UTC(y1, m1 - 1, d1);
              const todayUTC = Date.UTC(y2, m2 - 1, d2);
              const diffDays = Math.round((todayUTC - prevUTC) / (1000 * 60 * 60 * 24));
              if (diffDays > 1 && savedProfile.streakDays > 0) {
                const updated = { ...savedProfile, streakDays: 0 };
                LocalDataRepository.saveUserProfile(updated);
                dispatch(setUserProfile(updated));
              } else {
                dispatch(setUserProfile(savedProfile));
              }
            } else {
              dispatch(setUserProfile(savedProfile));
            }
          }

          const subjects = LocalDataRepository.loadSubjects();
          const schedules = LocalDataRepository.loadSchedules();
          const tasks = LocalDataRepository.loadTasks();
          const exams = LocalDataRepository.loadExams();
          const notes = LocalDataRepository.loadNotes();

          dispatch(setSubjects(subjects));
          dispatch(setSchedules(schedules));
          dispatch(setTasks(tasks));
          dispatch(setExams(exams));
          dispatch(setNotes(notes));

          // Non-blocking background sync with user's personal Google Drive ONLY when online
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

  // Global handler for background focus session completion reward
  useEffect(() => {
    if (sessionCompletedPendingReward) {
      dispatch(claimSessionReward());
      dispatch(addExp(10));
      dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(10);
    }
  }, [sessionCompletedPendingReward, dispatch]);

  const handleOpenAdd = useCallback(
    (mode: 'task' | 'exam' | 'subject' = 'task') => {
      // Manual input is only available when app is offline or has no internet
      if (!selectIsEffectiveOffline(store.getState())) {
        setIsVoiceModalVisible(true);
        return;
      }
      setModalInitialMode(mode);
      setIsModalVisible(true);
    },
    []
  );

  const handleNavigateTab = useCallback((tab: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(tab as keyof RootTabParamList);
    }
  }, []);

  const handleTabPttPressIn = useCallback(async () => {
    if (selectIsEffectiveOffline(store.getState()) || pttHoldingRef.current) return;

    SpeechRecognitionService.stopSpeaking();
    pttHoldingRef.current = true;
    pttPressStartRef.current = Date.now();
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
          setIsVoiceModalVisible(true);
        },
      },
      { pushToTalk: true }
    );

    if (!res.started) {
      pttHoldingRef.current = false;
      setIsTabPttListening(false);
      setTabPttMode(null);
      if (res.fallbackReason) {
        setIncomingVoiceCommand({
          id: `ptt_fb_${Date.now()}`,
          type: 'hint',
          hintMessage: res.fallbackReason,
        });
        setIsVoiceModalVisible(true);
      }
    }
  }, []);

  const handleTabPttPressOut = useCallback(async () => {
    if (!pttHoldingRef.current) return;
    pttHoldingRef.current = false;

    const heldMs = Date.now() - pttPressStartRef.current;
    if (heldMs < MIN_TAB_PTT_HOLD_MS) {
      // Quick tap: discard audio and open Voice Assistant sheet
      await SpeechRecognitionService.stopListening(true);
      setIsTabPttListening(false);
      setTabPttMode(null);
      setTabPttInterim('');
      setIsVoiceModalVisible(true);
      return;
    }

    // Real Push-to-Talk hold released: finalize recording & open sheet to show AI processing/response
    await SpeechRecognitionService.stopListening(false);
    setIsTabPttListening(false);
    setTabPttMode(null);
    setIsVoiceModalVisible(true);
  }, []);

  if (isInitializing) {
    return null; // Keep native splash screen until initialization finishes
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <BottomTabNavigator
        isOffline={isEffectiveOffline}
        isPttListening={isTabPttListening}
        onOpenAddModal={handleOpenAdd}
        onPushToTalkPressIn={handleTabPttPressIn}
        onPushToTalkPressOut={handleTabPttPressOut}
      />

      {/* Non-blocking Floating Push-to-Talk HUD above Tab Bar while user holds Mic */}
      {isTabPttListening && !isEffectiveOffline ? (
        <View style={styles.pttHudWrap} pointerEvents="none">
          <View style={styles.pttHudPill}>
            <View style={styles.pttHudDot} />
            <Text style={styles.pttHudText} numberOfLines={2}>
              {tabPttMode === 'web-speech' && tabPttInterim
                ? `"${tabPttInterim}"`
                : `Mendengarkan (${tabPttSeconds}d)... Lepas untuk kirim ke AI`}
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
        onClose={() => setIsVoiceModalVisible(false)}
        onOpenManualAdd={() => handleOpenAdd('task')}
        onNavigateTab={handleNavigateTab}
        incomingCommand={incomingVoiceCommand}
        onConsumeIncomingCommand={() => setIncomingVoiceCommand(null)}
      />
    </NavigationContainer>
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
        <StatusBar style="dark" />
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
    bottom: 98,
    alignItems: 'center',
    zIndex: 999,
  },
  pttHudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F1B33',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 12,
    maxWidth: 360,
  },
  pttHudDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  pttHudText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
});
