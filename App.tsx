import React, { useEffect, useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { store, useAppDispatch, useAppSelector } from './src/store/store';
import { initDatabase } from './src/db/client';
import { LocalNotificationService } from './src/shared/notifications/notificationService';
import { selectIsEffectiveOffline } from './src/features/network/networkSlice';
import { useAppTheme } from './src/shared/theme/appTheme';
import { useAppBootstrap } from './src/shell/hooks/useAppBootstrap';
import { useFocusRewardClaimer } from './src/shell/hooks/useFocusRewardClaimer';
import { useTabPushToTalk } from './src/shell/hooks/useTabPushToTalk';
import { TabPttOverlay } from './src/shell/components/TabPttOverlay';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { OnboardingScreen } from './src/features/onboarding/OnboardingScreen';
import { BottomTabNavigator, RootTabParamList } from './src/shared/navigation/BottomTabNavigator';
import { QuickAddModal } from './src/shared/components/QuickAddModal';
import { AiVoiceAssistantModal } from './src/features/ai/components/AiVoiceAssistantModal';
import type { NavigateTabParams } from './src/features/ai/services/aiCommandExecutor';
import type { LearnCategoryId } from './src/features/learn/data/mockBooks';
import { AikoLoadingOverlay } from './src/features/mascot/moments/AikoLoadingOverlay';
import { StreakBirthOverlay } from './src/features/mascot/moments/StreakBirthOverlay';
import {
  AikoWidgetInviteCard,
  AIKO_WIDGET_INVITE_VERSION,
} from './src/features/mascot/moments/AikoWidgetInviteCard';
import { AikoWidgetBridge } from './src/features/mascot/widgets/aikoWidgetBridge';
import { dismissPendingStreakCelebration } from './src/features/user/userSlice';
import { dismissWidgetInvite, markStreakCelebrated } from './src/features/settings/settingsSlice';
import { getDateOnlyString } from './src/shared/utils/dateUtils';

const navigationRef = createNavigationContainerRef<RootTabParamList>();

WebBrowser.maybeCompleteAuthSession();
SplashScreen.preventAutoHideAsync().catch(() => {});

const MainAppContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const hasCompletedOnboarding = useAppSelector((state) => state.user.hasCompletedOnboarding);
  const streakDays = useAppSelector((state) => state.user.streakDays ?? 0);
  const lastActiveDate = useAppSelector((state) => state.user.lastActiveDate);
  const pendingStreakCelebration = useAppSelector(
    (state) => state.user.pendingStreakCelebration
  );
  const dailyFocusMinutes = useAppSelector((state) => state.settings.dailyFocusMinutes);
  const lastCelebratedStreakKey = useAppSelector(
    (state) => state.settings.lastCelebratedStreakKey
  );
  const widgetInviteDismissedVersion = useAppSelector(
    (state) => state.settings.widgetInviteDismissedVersion
  );
  const activeTasksCount = useAppSelector(
    (state) => state.tasks.tasks.filter((t) => !t.isCompleted).length
  );
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);

  const handleNavigateTab = useCallback((tab: string, params?: NavigateTabParams) => {
    if (navigationRef.isReady()) {
      if (tab === 'Belajar') {
        navigationRef.navigate('Fokus', {
          section: params?.section || 'pustaka',
          searchQuery: params?.searchQuery,
          category: (params?.category as LearnCategoryId | 'all' | undefined) || 'all',
          bookId: params?.bookId,
          nonce: params?.nonce ?? Date.now(),
        });
      } else if (tab === 'Fokus') {
        navigationRef.navigate('Fokus', {
          section: params?.section || 'fokus',
          nonce: params?.nonce ?? Date.now(),
        });
      } else {
        navigationRef.navigate(tab as any);
      }
    }
  }, []);

  const { isInitializing } = useAppBootstrap();
  useFocusRewardClaimer();
  const ptt = useTabPushToTalk(isEffectiveOffline, handleNavigateTab);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalInitialMode, setModalInitialMode] = useState<'task' | 'exam' | 'subject'>('task');
  const [widgetStatusMessage, setWidgetStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !hasCompletedOnboarding) return;
    AikoWidgetBridge.syncStreakSnapshot({ streakDays, activeTasksCount });
  }, [isAuthenticated, hasCompletedOnboarding, streakDays, activeTasksCount]);

  const handleOpenAdd = useCallback((mode: 'task' | 'exam' | 'subject' = 'task') => {
    setModalInitialMode(mode);
    setIsModalVisible(true);
  }, []);

  const streakKey = pendingStreakCelebration
    ? `${pendingStreakCelebration.dateISO}:${pendingStreakCelebration.streakDays}`
    : '';
  const showStreakOverlay = Boolean(
    isAuthenticated &&
      hasCompletedOnboarding &&
      pendingStreakCelebration &&
      pendingStreakCelebration.readyToShow &&
      pendingStreakCelebration.streakDays >= 1 &&
      streakKey !== lastCelebratedStreakKey
  );

  const showWidgetInvite = Boolean(
    !isInitializing &&
      isAuthenticated &&
      hasCompletedOnboarding &&
      !showStreakOverlay &&
      streakDays >= 1 &&
      widgetInviteDismissedVersion !== AIKO_WIDGET_INVITE_VERSION
  );

  const handleCommitStreak = useCallback(() => {
    if (streakKey) {
      dispatch(markStreakCelebrated(streakKey));
    }
    dispatch(dismissPendingStreakCelebration());
    handleNavigateTab('Beranda');
  }, [dispatch, streakKey, handleNavigateTab]);

  return (
    <>
      <StatusBar
        animated
        style={isAuthenticated && !hasCompletedOnboarding ? 'light' : theme.statusBarStyle}
      />
      {isInitializing ? null : !isAuthenticated ? (
        <AuthScreen />
      ) : !hasCompletedOnboarding ? (
        <OnboardingScreen />
      ) : (
        <NavigationContainer ref={navigationRef}>
          <BottomTabNavigator
            isOffline={isEffectiveOffline}
            isPttListening={ptt.isTabPttListening}
            centerMode={ptt.centerMode}
            onOpenAddModal={handleOpenAdd}
            onOpenAikoVoice={ptt.handleOpenAikoModal}
            onOfflineMicPress={ptt.handleOfflineMicPress}
            onPushToTalkPressIn={ptt.handleTabPttPressIn}
            onPushToTalkPressOut={ptt.handleTabPttPressOut}
            onChatButtonPress={ptt.handleChatButtonPress}
          />

          <TabPttOverlay
            isEffectiveOffline={isEffectiveOffline}
            isTabPttListening={ptt.isTabPttListening}
            isTabPttHolding={ptt.isTabPttHolding}
            isTabPttProcessing={ptt.isTabPttProcessing}
            isTabPttSpeaking={ptt.isTabPttSpeaking}
            tabPttMode={ptt.tabPttMode}
            tabPttInterim={ptt.tabPttInterim}
            tabPttSeconds={ptt.tabPttSeconds}
            statusPill={ptt.statusPill}
            onDismissPill={ptt.dismissStatusPill}
            onConfirmHighRisk={ptt.confirmPendingHighRiskCalls}
          />

          <QuickAddModal
            visible={isModalVisible}
            initialMode={modalInitialMode}
            onClose={() => setIsModalVisible(false)}
          />

          <AiVoiceAssistantModal
            visible={ptt.isVoiceModalVisible}
            inputMode={ptt.voiceModalInputMode}
            onSwitchInputMode={ptt.handleSwitchInputMode}
            onClose={ptt.closeVoiceModal}
            onNavigateTab={handleNavigateTab}
            incomingCommand={ptt.incomingVoiceCommand}
            onConsumeIncomingCommand={ptt.consumeIncomingCommand}
          />
        </NavigationContainer>
      )}

      {/* M7 & M8: Streak Birth + Writing Loop overlay (fires once per genuine streakDays change, Bab 11 & 12) */}
      <StreakBirthOverlay
        visible={showStreakOverlay}
        streakDays={pendingStreakCelebration?.streakDays ?? 0}
        streakPrev={pendingStreakCelebration?.streakPrev ?? 0}
        todayISO={pendingStreakCelebration?.dateISO ?? getDateOnlyString()}
        lastActiveDate={lastActiveDate}
        dailyFocusMinutes={dailyFocusMinutes}
        onCommit={handleCommitStreak}
      />

      {/* M5: Full-screen Home Widget Invite overlay (waits until StreakBirthOverlay closes) */}
      <AikoWidgetInviteCard
        visible={showWidgetInvite}
        streakDays={streakDays}
        statusMessage={widgetStatusMessage}
        onAcceptRequest={() => {
          const result = AikoWidgetBridge.requestSetup({ streakDays, activeTasksCount });
          setWidgetStatusMessage(result.message);
          Alert.alert(result.title, result.message);
        }}
        onDismiss={() => {
          setWidgetStatusMessage(null);
          dispatch(dismissWidgetInvite(AIKO_WIDGET_INVITE_VERSION));
        }}
      />

      {/* M4: Mascot Loading Overlay (only renders if wait exceeds 0.60s, Bab 8) */}
      <AikoLoadingOverlay visible={isInitializing} context="app_init" />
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
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <MainAppContent />
      </SafeAreaProvider>
    </Provider>
  );
}
