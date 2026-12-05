import React, { useEffect, useState, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { store, useAppSelector } from './src/store/store';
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

const navigationRef = createNavigationContainerRef<RootTabParamList>();

WebBrowser.maybeCompleteAuthSession();
SplashScreen.preventAutoHideAsync().catch(() => {});

const MainAppContent: React.FC = () => {
  const theme = useAppTheme();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const hasCompletedOnboarding = useAppSelector((state) => state.user.hasCompletedOnboarding);
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);

  const handleNavigateTab = useCallback((tab: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(tab as keyof RootTabParamList);
    }
  }, []);

  const { isInitializing } = useAppBootstrap();
  useFocusRewardClaimer();
  const ptt = useTabPushToTalk(isEffectiveOffline, handleNavigateTab);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalInitialMode, setModalInitialMode] = useState<'task' | 'exam' | 'subject'>('task');

  const handleOpenAdd = useCallback((mode: 'task' | 'exam' | 'subject' = 'task') => {
    setModalInitialMode(mode);
    setIsModalVisible(true);
  }, []);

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
