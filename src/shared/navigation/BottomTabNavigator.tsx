import React, { useEffect, useRef, useState } from 'react';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { HomeScreen } from '../../features/home/HomeScreen';
import { ScheduleScreen } from '../../features/schedule/ScheduleScreen';
import { LearnHubScreen, LearnHubSection } from '../../features/learn/LearnHubScreen';
import type { LearnCategoryId } from '../../features/learn/data/mockBooks';
import { ProfileScreen } from '../../features/profile/ProfileScreen';
import { FloatingAddButton } from '../components/FloatingAddButton';
import { useAppTheme } from '../theme/appTheme';
import { useReducedMotion } from '../../features/mascot/moments/useReducedMotion';
import { triggerHaptic } from '../utils/haptics';
import { useScreenLayoutMetrics } from '../utils/layoutMetrics';
import { Home, Calendar, BookOpen, User } from 'lucide-react-native';

export type RootTabParamList = {
  Beranda: undefined;
  Jadwal: undefined;
  TambahPlaceholder: undefined;
  Fokus:
    | {
        section?: LearnHubSection;
        searchQuery?: string;
        category?: LearnCategoryId | 'all';
        bookId?: string;
        nonce?: number;
      }
    | undefined;
  Profil: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const DummyAddScreen = () => {
  const theme = useAppTheme();
  return <View style={{ flex: 1, backgroundColor: theme.canvas }} />;
};

const TAB_META: Record<
  Exclude<keyof RootTabParamList, 'TambahPlaceholder'>,
  { label: string; Icon: typeof Home }
> = {
  Beranda: { label: 'Beranda', Icon: Home },
  Jadwal: { label: 'Jadwal', Icon: Calendar },
  Fokus: { label: 'Belajar', Icon: BookOpen },
  Profil: { label: 'Profil', Icon: User },
};

/**
 * Single animated tab item inside the custom Liquid Bottom Bar:
 * - Zero vertical layout jump (label stays mounted and interpolates smoothly)
 * - Tactile press squish + continuous spring lift on active focus
 */
const LiquidTabItem: React.FC<{
  label: string;
  Icon: typeof Home;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
  reducedMotion: boolean;
  barHeight: number;
  s: (v: number) => number;
  fs: (v: number) => number;
  onPress: () => void;
  onLongPress: () => void;
}> = ({
  label,
  Icon,
  focused,
  activeColor,
  inactiveColor,
  reducedMotion,
  barHeight,
  s,
  fs,
  onPress,
  onLongPress,
}) => {
  const focusProgress = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      focusProgress.setValue(focused ? 1 : 0);
      return;
    }
    const anim = Animated.spring(focusProgress, {
      toValue: focused ? 1 : 0,
      stiffness: 300,
      damping: 22,
      mass: 0.85,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [focused, reducedMotion, focusProgress]);

  const handlePressIn = () => {
    if (reducedMotion) return;
    Animated.spring(pressScale, {
      toValue: 0.9,
      stiffness: 420,
      damping: 20,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.spring(pressScale, {
      toValue: 1,
      stiffness: 320,
      damping: 18,
      useNativeDriver: true,
    }).start();
  };

  const iconTranslateY = focusProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [s(6), -0.5],
  });
  const iconScale = focusProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });
  const labelOpacity = focusProgress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0, 1],
  });
  const labelTranslateY = focusProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [s(5), 0],
  });
  const labelScale = focusProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.86, 1],
  });

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={[styles.tabSlot, { height: barHeight }]}
    >
      <Animated.View
        style={[
          styles.tabSlotInner,
          {
            height: barHeight,
            paddingTop: s(15),
            transform: [{ scale: pressScale }],
          },
        ]}
      >
        <Animated.View
          style={{
            transform: [{ translateY: iconTranslateY }, { scale: iconScale }],
          }}
        >
          <Icon
            color={focused ? activeColor : inactiveColor}
            size={s(21)}
            strokeWidth={focused ? 2.2 : 1.75}
          />
        </Animated.View>

        <Animated.Text
          numberOfLines={1}
          allowFontScaling={false}
          style={[
            styles.activeLabel,
            {
              color: activeColor,
              fontSize: fs(10.5),
              lineHeight: s(13),
              marginTop: s(7),
              opacity: labelOpacity,
              transform: [{ translateY: labelTranslateY }, { scale: labelScale }],
            },
          ]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
};

interface LiquidTabBarExtraProps {
  isOffline: boolean;
  isPttListening: boolean;
  centerMode: 'voice' | 'chat';
  onOfflineMicPress: () => void;
  onPushToTalkPressIn: () => void;
  onPushToTalkPressOut: () => void;
  onChatButtonPress: () => void;
}

/**
 * Bespoke Liquid-Sliding Bottom Tab Bar:
 * - One continuous active indicator (glowing soft pill + top accent bar) that physically
 *   glides across slots with spring physics and a subtle liquid stretch mid-flight.
 * - Preserves the elevated center Aiko AI Push-to-Talk / Chat button at slot 2.
 */
const LiquidSlidingTabBar: React.FC<BottomTabBarProps & LiquidTabBarExtraProps> = ({
  state,
  navigation,
  isOffline,
  isPttListening,
  centerMode,
  onOfflineMicPress,
  onPushToTalkPressIn,
  onPushToTalkPressOut,
  onChatButtonPress,
}) => {
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const layout = useScreenLayoutMetrics();
  const { s, fs, uiScale } = layout;
  const barHeight = layout.tabBarHeight;
  const bottomInset = layout.tabBarBottomInset;
  const surfaceHeight = barHeight + bottomInset;
  const centerHeadroom = s(22);

  const [barWidth, setBarWidth] = useState(0);
  const slotCount = state.routes.length; // 5 slots
  const slotWidth = barWidth > 0 ? barWidth / slotCount : 0;

  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorScaleX = useRef(new Animated.Value(1)).current;
  const hasMeasuredRef = useRef(false);
  const prevIndexRef = useRef(state.index);

  const handleLayout = (e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    if (nextWidth <= 0) return;
    setBarWidth(nextWidth);
    const nextSlotWidth = nextWidth / slotCount;
    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
      indicatorX.setValue(state.index * nextSlotWidth);
    } else {
      indicatorX.setValue(state.index * nextSlotWidth);
    }
  };

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = state.index * slotWidth;
    const prevIdx = prevIndexRef.current;
    prevIndexRef.current = state.index;

    if (reducedMotion) {
      indicatorX.setValue(targetX);
      indicatorScaleX.setValue(1);
      return;
    }

    const distance = Math.abs(state.index - prevIdx);
    const stretchPeak = distance >= 2 ? 1.38 : 1.22;

    const anim = Animated.parallel([
      Animated.spring(indicatorX, {
        toValue: targetX,
        stiffness: 270,
        damping: 24,
        mass: 0.88,
        useNativeDriver: true,
      }),
      distance > 0
        ? Animated.sequence([
            Animated.timing(indicatorScaleX, {
              toValue: stretchPeak,
              duration: 110,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.spring(indicatorScaleX, {
              toValue: 1,
              stiffness: 260,
              damping: 18,
              useNativeDriver: true,
            }),
          ])
        : Animated.timing(indicatorScaleX, {
            toValue: 1,
            duration: 80,
            useNativeDriver: true,
          }),
    ]);

    anim.start();
    return () => anim.stop();
  }, [state.index, slotWidth, reducedMotion, indicatorX, indicatorScaleX]);

  const pillWidth =
    slotWidth > 0 ? Math.min(s(54), Math.max(s(38), slotWidth - s(16))) : s(46);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarShell,
        {
          height: surfaceHeight + centerHeadroom,
        },
      ]}
    >
      {/* Rounded elevated surface sits behind slots so Android never clips the protruding center button */}
      <View
        style={[
          styles.tabBarSurface,
          {
            backgroundColor: theme.tabBarBg,
            borderTopColor: theme.tabBarBorder,
            borderTopLeftRadius: s(18),
            borderTopRightRadius: s(18),
            height: surfaceHeight,
          },
        ]}
      />

      {/* Centered mobile-width interactive slot track matching Web mobile mode */}
      <View
        pointerEvents="box-none"
        style={[
          styles.tabBarInner,
          {
            maxWidth: layout.contentFrameStyle.maxWidth,
            height: surfaceHeight + centerHeadroom,
            paddingBottom: bottomInset,
          },
        ]}
        onLayout={handleLayout}
      >
        {/* Continuous Sliding Liquid Active Indicator (glides smoothly across slots!) */}
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingTrack,
              {
                top: centerHeadroom,
                width: slotWidth,
                height: barHeight,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          >
            {/* Crisp gliding top accent bar */}
            <Animated.View
              style={[
                styles.topAccentBar,
                {
                  width: s(22),
                  height: s(3),
                  borderBottomLeftRadius: s(3),
                  borderBottomRightRadius: s(3),
                  backgroundColor: theme.tabActive,
                  transform: [{ scaleX: indicatorScaleX }],
                },
              ]}
            />
            {/* Soft glowing liquid pill behind active icon */}
            <Animated.View
              style={[
                styles.slidingPill,
                {
                  marginTop: s(7),
                  height: s(30),
                  borderRadius: s(15),
                  width: pillWidth,
                  backgroundColor: theme.accentSoft,
                  transform: [{ scaleX: indicatorScaleX }],
                },
              ]}
            />
          </Animated.View>
        ) : null}

        {/* 5 Equal Bottom Bar Slots */}
        <View
          style={[styles.slotsRow, { marginTop: centerHeadroom, height: barHeight }]}
          pointerEvents="box-none"
        >
          {state.routes.map((route, index) => {
            if (route.name === 'TambahPlaceholder') {
              return (
                <View
                  key={route.key}
                  style={[
                    styles.centerSlot,
                    {
                      height: barHeight + centerHeadroom,
                      marginTop: -centerHeadroom,
                      paddingTop: s(3),
                    },
                  ]}
                  pointerEvents="box-none"
                >
                  <FloatingAddButton
                    isOffline={isOffline}
                    isListening={isPttListening}
                    centerMode={centerMode}
                    haloColor={theme.tabBarBg}
                    isDark={theme.dark}
                    scale={uiScale}
                    onOfflineMicPress={onOfflineMicPress}
                    onPushToTalkPressIn={onPushToTalkPressIn}
                    onPushToTalkPressOut={onPushToTalkPressOut}
                    onChatButtonPress={onChatButtonPress}
                  />
                </View>
              );
            }

            const meta = TAB_META[route.name as Exclude<keyof RootTabParamList, 'TambahPlaceholder'>];
            const isFocused = state.index === index;

            const handlePress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!event.defaultPrevented) {
                if (route.name === 'Fokus') {
                  triggerHaptic('selection');
                  navigation.navigate('Fokus', { section: 'pustaka', nonce: Date.now() });
                } else if (!isFocused) {
                  triggerHaptic('selection');
                  navigation.navigate(route.name);
                }
              }
            };

            const handleLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <LiquidTabItem
                key={route.key}
                label={meta.label}
                Icon={meta.Icon}
                focused={isFocused}
                activeColor={theme.tabActive}
                inactiveColor={theme.tabInactive}
                reducedMotion={reducedMotion}
                barHeight={barHeight}
                s={s}
                fs={fs}
                onPress={handlePress}
                onLongPress={handleLongPress}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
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

  return (
    <Tab.Navigator
      initialRouteName="Beranda"
      sceneContainerStyle={{ backgroundColor: theme.canvas }}
      screenOptions={{ headerShown: false }}
      tabBar={(tabBarProps) => (
        <LiquidSlidingTabBar
          {...tabBarProps}
          isOffline={isOffline}
          isPttListening={isPttListening}
          centerMode={centerMode}
          onOfflineMicPress={onOfflineMicPress}
          onPushToTalkPressIn={onPushToTalkPressIn}
          onPushToTalkPressOut={onPushToTalkPressOut}
          onChatButtonPress={onChatButtonPress}
        />
      )}
    >
      <Tab.Screen name="Beranda">
        {(props) => (
          <HomeScreen
            {...props}
            onOpenAddModal={onOpenAddModal}
            onOpenAikoVoice={() => onOpenAikoVoice(centerMode)}
            onNavigateTab={(tab) => {
              if (tab === 'Fokus') {
                props.navigation.navigate('Fokus', { section: 'fokus', nonce: Date.now() });
              } else {
                props.navigation.navigate(tab as any);
              }
            }}
          />
        )}
      </Tab.Screen>

      <Tab.Screen name="Jadwal">
        {(props) => (
          <ScheduleScreen
            {...props}
            onOpenAddSubjectModal={() => onOpenAddModal('subject')}
          />
        )}
      </Tab.Screen>

      <Tab.Screen name="TambahPlaceholder" component={DummyAddScreen} />

      <Tab.Screen name="Fokus" component={LearnHubScreen} />

      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBarShell: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
    elevation: 12,
  },
  tabBarSurface: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 1,
  },
  tabBarInner: {
    width: '100%',
    maxWidth: 480,
    position: 'relative',
    zIndex: 4,
    elevation: 8,
  },
  slidingTrack: {
    position: 'absolute',
    left: 0,
    height: 62,
    alignItems: 'center',
  },
  topAccentBar: {
    width: 22,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  slidingPill: {
    marginTop: 7,
    height: 30,
    borderRadius: 15,
  },
  slotsRow: {
    flexDirection: 'row',
    height: 62,
    alignItems: 'center',
  },
  tabSlot: {
    flex: 1,
    height: 62,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tabSlotInner: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    height: 62,
    paddingTop: 15,
  },
  centerSlot: {
    flex: 1,
    height: 84,
    marginTop: -22,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 3,
  },
  activeLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 13,
    marginTop: 7,
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
});
