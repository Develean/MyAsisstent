import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeScreen } from '../../features/home/HomeScreen';
import { ScheduleScreen } from '../../features/schedule/ScheduleScreen';
import { FocusScreen } from '../../features/focus/FocusScreen';
import { ProfileScreen } from '../../features/profile/ProfileScreen';
import { FloatingAddButton } from '../components/FloatingAddButton';
import { useAppTheme } from '../theme/appTheme';
import { Home, Calendar, Clock, User } from 'lucide-react-native';

export type RootTabParamList = {
  Beranda: undefined;
  Jadwal: undefined;
  TambahPlaceholder: undefined;
  Fokus: undefined;
  Profil: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const DummyAddScreen = () => {
  const theme = useAppTheme();
  return <View style={{ flex: 1, backgroundColor: theme.canvas }} />;
};

interface BottomTabNavigatorProps {
  isOffline: boolean;
  isPttListening: boolean;
  centerMode: 'voice' | 'chat';
  onOpenAddModal: (mode?: 'task' | 'exam' | 'subject') => void;
  onOpenAikoVoice: (mode?: 'voice' | 'chat') => void;
  onOfflineMicPress: () => void;
  onPushToTalkPressIn: () => void;
  onPushToTalkPressOut: () => void;
  onChatButtonPress: () => void;
}

export const BottomTabNavigator: React.FC<BottomTabNavigatorProps> = ({
  isOffline,
  isPttListening,
  centerMode,
  onOpenAddModal,
  onOpenAikoVoice,
  onOfflineMicPress,
  onPushToTalkPressIn,
  onPushToTalkPressOut,
  onChatButtonPress,
}) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 18 : 8);

  const renderActiveOnlyLabel = (label: string) => ({
    focused,
    color,
  }: {
    focused: boolean;
    color: string;
  }) =>
    focused ? (
      <Text style={[styles.activeLabel, { color }]} numberOfLines={1}>
        {label}
      </Text>
    ) : null;

  return (
    <Tab.Navigator
      initialRouteName="Beranda"
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: theme.tabActive,
        tabBarInactiveTintColor: theme.tabInactive,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: theme.tabBarBg,
            borderTopColor: theme.tabBarBorder,
            height: 58 + bottomInset,
            paddingBottom: bottomInset,
          },
        ],
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tab.Screen
        name="Beranda"
        options={{
          tabBarLabel: renderActiveOnlyLabel('Beranda'),
          tabBarIcon: ({ color, focused }) => (
            <Home color={color} size={21} strokeWidth={focused ? 2.0 : 1.75} />
          ),
        }}
      >
        {(props) => (
          <HomeScreen
            {...props}
            onOpenAddModal={onOpenAddModal}
            onOpenAikoVoice={() => onOpenAikoVoice(centerMode)}
            onNavigateTab={(tab) => props.navigation.navigate(tab as any)}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Jadwal"
        options={{
          tabBarLabel: renderActiveOnlyLabel('Jadwal'),
          tabBarIcon: ({ color, focused }) => (
            <Calendar color={color} size={21} strokeWidth={focused ? 2.0 : 1.75} />
          ),
        }}
      >
        {(props) => (
          <ScheduleScreen
            {...props}
            onOpenAddSubjectModal={() => onOpenAddModal('subject')}
          />
        )}
      </Tab.Screen>

      {/* Elevated Center Aiko AI Button (Hold = Push-to-Talk Mic, Double-Tap = Switch Mic ↔ Chat) */}
      <Tab.Screen
        name="TambahPlaceholder"
        component={DummyAddScreen}
        options={{
          tabBarLabel: () => null,
          tabBarButton: () => (
            <FloatingAddButton
              isOffline={isOffline}
              isListening={isPttListening}
              centerMode={centerMode}
              haloColor={theme.canvas}
              isDark={theme.dark}
              onOfflineMicPress={onOfflineMicPress}
              onPushToTalkPressIn={onPushToTalkPressIn}
              onPushToTalkPressOut={onPushToTalkPressOut}
              onChatButtonPress={onChatButtonPress}
            />
          ),
        }}
      />

      <Tab.Screen
        name="Fokus"
        component={FocusScreen}
        options={{
          tabBarLabel: renderActiveOnlyLabel('Fokus'),
          tabBarIcon: ({ color, focused }) => (
            <Clock color={color} size={21} strokeWidth={focused ? 2.0 : 1.75} />
          ),
        }}
      />

      <Tab.Screen
        name="Profil"
        component={ProfileScreen}
        options={{
          tabBarLabel: renderActiveOnlyLabel('Profil'),
          tabBarIcon: ({ color, focused }) => (
            <User color={color} size={21} strokeWidth={focused ? 2.0 : 1.75} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingTop: 6,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10,
  },
  tabItem: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 2,
  },
  activeLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
});
