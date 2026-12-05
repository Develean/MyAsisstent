import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { AikoLiveAvatar } from '../components/AikoLiveAvatar';
import { AikoRiveArtboard } from '../components/AikoRiveArtboard';
import { AIKO_MOMENT_TEXTS, buildStreakWeekStrip } from '../services/aikoRiveMapper';
import { AikoSpeechBubble } from './AikoSpeechBubble';
import { AikoMomentPrimaryButton } from './AikoMomentButton';
import { LivingStreakFlame } from './LivingStreakFlame';
import { useCountUp } from './useCountUp';
import { useReducedMotion } from './useReducedMotion';

export interface StreakBirthOverlayProps {
  visible: boolean;
  streakDays: number;
  streakPrev: number;
  todayISO: string;
  lastActiveDate?: string;
  dailyFocusMinutes?: Record<string, number>;
  onCommit: () => void;
}

/**
 * M7 & M8 — Streak Lahir + Pose Menulis (ONE shared screen per Bab 11 & Bab 12):
 * - Beat 1 (0.00-0.50s): Top bubble first.
 * - Beat 2 (0.40-1.10s): FX_Flame (~190px) grows 0.30 -> 1.08 -> 1.00 & loops flameFlicker.
 * - Beat 3 (0.70-2.15s): Aiko (size 132) plays streakBirth overlapping flame's bottom-right.
 * - Beat 4 (1.60-2.30s): Giant streak number counts up (streakPrev -> streakDays in 0.70s);
 *   on landing, flame pulses 1.12 -> 1.00 and Aiko fires jumpSplash once.
 * - Beat 5 (2.00-2.50s): "hari beruntun" + honest 7-day stripHari stagger (+60ms/cell).
 * - Beat 6 (2.40-2.80s): "AKU BERKOMITMEN" enters, then M8 loop alternates merayakan (2.40s)
 *   <-> writingLoop/mengetik (2.80s) with 0.30s Rive blend while flame/number/strip stay fixed.
 */
export const StreakBirthOverlay: React.FC<StreakBirthOverlayProps> = ({
  visible,
  streakDays,
  streakPrev,
  todayISO,
  lastActiveDate,
  dailyFocusMinutes,
  onCommit,
}) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [aikoPhase, setAikoPhase] = useState<'celebrate' | 'writing'>('celebrate');
  const [tapClip, setTapClip] = useState<'jumpSplash' | 'pokeJelly'>('jumpSplash');
  const [tapNonce, setTapNonce] = useState(0);
  const [cycleResetKey, setCycleResetKey] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const rootOpacity = useRef(new Animated.Value(0)).current;
  const flameScale = useRef(new Animated.Value(0.3)).current;
  const flameOpacity = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;
  const cellAnims = useRef(
    Array.from({ length: 7 }, () => new Animated.Value(0))
  ).current;

  const weekCells = useMemo(
    () =>
      buildStreakWeekStrip({
        todayISO,
        lastActiveDate,
        dailyFocusMinutes,
      }),
    [todayISO, lastActiveDate, dailyFocusMinutes]
  );

  // Beat 4 (1.60-2.30s): count-up streakPrev -> streakDays in 0.70s
  const displayedStreak = useCountUp({
    from: streakPrev,
    to: streakDays,
    durationMs: 700,
    delayMs: 1600,
    active: visible && streakDays > 0,
    reducedMotion,
  });

  // Main entrance choreography (Bab 11.3 Beats 1-6)
  useEffect(() => {
    if (!visible) return;
    setIsExiting(false);
    setAikoPhase('celebrate');
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    if (reducedMotion) {
      rootOpacity.setValue(1);
      flameScale.setValue(1);
      flameOpacity.setValue(1);
      labelOpacity.setValue(1);
      cellAnims.forEach((a) => a.setValue(1));
      return;
    }

    rootOpacity.setValue(0);
    flameScale.setValue(0.3);
    flameOpacity.setValue(0);
    labelOpacity.setValue(0);
    cellAnims.forEach((a) => a.setValue(0));

    const entranceAnim = Animated.parallel([
      Animated.timing(rootOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // Beat 2 (0.40-1.10s): FX_Flame grows from 0.30 -> 1.08 -> 1.00
      Animated.sequence([
        Animated.delay(400),
        Animated.parallel([
          Animated.timing(flameOpacity, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(flameScale, {
              toValue: 1.08,
              duration: 420,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(flameScale, {
              toValue: 1,
              duration: 280,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
      // Beat 5 (2.00-2.50s): label fade + stripHari cells stagger +60ms each
      Animated.sequence([
        Animated.delay(2000),
        Animated.timing(labelOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      ...cellAnims.map((animVal, idx) =>
        Animated.sequence([
          Animated.delay(2020 + idx * 60),
          Animated.timing(animVal, {
            toValue: 1,
            duration: 200,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ])
      ),
    ]);

    entranceAnim.start();

    // Beat 4 landing at 2.30s: single flame pulse (1.12 -> 1.00 in 0.25s) + Aiko jumpSplash
    timers.push(
      setTimeout(() => {
        Animated.sequence([
          Animated.timing(flameScale, {
            toValue: 1.12,
            duration: 120,
            easing: Easing.out(Easing.back(1.3)),
            useNativeDriver: true,
          }),
          Animated.timing(flameScale, {
            toValue: 1,
            duration: 130,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();
        setTapClip('jumpSplash');
        setTapNonce((n) => n + 1);
      }, 2300)
    );

    return () => {
      entranceAnim.stop();
      timers.forEach(clearTimeout);
    };
  }, [visible, reducedMotion, rootOpacity, flameScale, flameOpacity, labelOpacity, cellAnims]);

  // M8 Cycle (Bab 12.1): after streakBirth (2.80s), alternate merayakan (2.40s) <-> writing (2.80s)
  useEffect(() => {
    if (!visible || reducedMotion) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleCelebrate = (durationMs: number) => {
      if (cancelled) return;
      setAikoPhase('celebrate');
      timer = setTimeout(() => scheduleWriting(), durationMs);
    };

    const scheduleWriting = () => {
      if (cancelled) return;
      setAikoPhase('writing');
      // 2.80s writingLoop + 0.30s blend
      timer = setTimeout(() => scheduleCelebrate(2700), 3100);
    };

    // Wait for streakBirth (2.80s) on first run, or start fresh celebrate phase after tap reset
    const initialCelebrateMs = cycleResetKey === 0 ? 2800 + 2400 : 2400;
    scheduleCelebrate(initialCelebrateMs);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [visible, reducedMotion, cycleResetKey]);

  if (!visible || streakDays < 1) {
    return null;
  }

  const handleAikoTap = () => {
    if (aikoPhase === 'writing') {
      // Bab 12.1: tapping Aiko during writing triggers pokeJelly & returns cycle to merayakan
      setTapClip('pokeJelly');
      setTapNonce((n) => n + 1);
      setCycleResetKey((k) => k + 1);
    } else {
      // Bab 12.1: tapping Aiko during merayakan triggers jumpSplash without changing number
      setTapClip('jumpSplash');
      setTapNonce((n) => n + 1);
    }
  };

  const handleCommit = () => {
    if (isExiting) return;
    setIsExiting(true);
    if (reducedMotion) {
      onCommit();
      return;
    }
    // Bab 4.6 quick exit (<= 0.25s)
    Animated.timing(rootOpacity, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      onCommit();
    });
  };

  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0, 20) + 16;
  const bottomPad = Math.max(insets.bottom + 20, 32);

  const flameFallback = (
    <LivingStreakFlame width={132} height={158} paused={!visible || reducedMotion} />
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleCommit}
    >
      <Animated.View
        style={[
          styles.root,
          {
            backgroundColor: theme.canvas,
            paddingTop: topPad,
            paddingBottom: bottomPad,
            opacity: rootOpacity,
          },
        ]}
      >
        <View style={styles.innerColumn}>
          {/* Top: Announcement Speech Bubble (Beat 1: 0.00-0.50s) */}
          <View style={styles.topBubbleWrap}>
            <AikoSpeechBubble
              text={AIKO_MOMENT_TEXTS.m7m8Bubble}
              delayMs={0}
              tailPosition="bottom"
              onDark={theme.dark}
              backgroundColor={theme.surface}
              borderColor={theme.borderStrong}
              textColor={theme.text}
              reducedMotion={reducedMotion}
            />
          </View>

          {/* Center: Scroll-safe Hero Stage (FX_Flame + Aiko) + Giant Number + Honest 7-Day Strip */}
          <ScrollView
            style={styles.centerScrollView}
            contentContainerStyle={styles.centerStage}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={styles.heroPair}>
              <Animated.View
                style={[
                  styles.flameLayer,
                  {
                    opacity: flameOpacity,
                    transform: [{ scale: flameScale }],
                  },
                ]}
              >
                <AikoRiveArtboard
                  artboardName="FX_Flame"
                  stateMachineName="FlameSM"
                  width={132}
                  height={158}
                  paused={!visible || reducedMotion}
                  fallback={flameFallback}
                />
              </Animated.View>

              <View style={styles.aikoFrontLayer}>
                <AikoLiveAvatar
                  size={116}
                  onDark={theme.dark}
                  pose={aikoPhase === 'writing' ? 'catatan' : 'merayakan'}
                  mood="happy"
                  stateId={aikoPhase === 'writing' ? 'mengetik' : 'merayakan'}
                  momentTrigger="streakBirth"
                  actionClip={tapClip}
                  impulseNonce={tapNonce}
                  streakDays={streakDays}
                  streakPrev={streakPrev}
                  onPress={handleAikoTap}
                  accessibilityLabel="Aiko merayakan streak belajarmu"
                />
              </View>
            </View>

            <Text
              style={[styles.giantStreakNumber, { color: theme.flameColor }]}
              accessibilityLabel={`${streakDays} ${AIKO_MOMENT_TEXTS.m7m8NumberLabel}`}
            >
              {displayedStreak}
            </Text>

            <Animated.Text
              style={[
                styles.numberLabel,
                {
                  color: theme.text,
                  opacity: labelOpacity,
                },
              ]}
            >
              {AIKO_MOMENT_TEXTS.m7m8NumberLabel}
            </Animated.Text>

            {/* Honest 7-day Monday-Sunday stripHari (Bab 11.5) */}
            <View
              style={[
                styles.stripCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  shadowColor: theme.shadowColor,
                },
              ]}
            >
              {weekCells.map((cell, idx) => {
                const isToday = cell.status === 'today';
                const isPastActive = cell.status === 'active_past';
                const circleBg = isToday
                  ? theme.flameColor
                  : isPastActive
                    ? theme.dark
                      ? 'rgba(245, 158, 11, 0.28)'
                      : 'rgba(217, 119, 6, 0.20)'
                    : theme.surfaceSoft;

                return (
                  <Animated.View
                    key={cell.dateISO}
                    style={[
                      styles.dayCol,
                      {
                        opacity: cellAnims[idx],
                        transform: [
                          {
                            scale: cellAnims[idx].interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.82, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayLabel,
                        {
                          color: isToday ? theme.flameColor : theme.textMuted,
                          fontWeight: isToday ? '800' : '600',
                        },
                      ]}
                    >
                      {cell.label}
                    </Text>
                    <View
                      style={[
                        styles.dayCircle,
                        {
                          backgroundColor: circleBg,
                          borderColor: isToday
                            ? theme.flameColor
                            : isPastActive
                              ? theme.flameColor
                              : theme.borderStrong,
                        },
                      ]}
                    >
                      {isToday ? (
                        <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
                      ) : isPastActive ? (
                        <Check size={14} color={theme.flameColor} strokeWidth={2.4} />
                      ) : null}
                    </View>
                  </Animated.View>
                );
              })}
            </View>
          </ScrollView>

          {/* Bottom CTA: AKU BERKOMITMEN (Beat 6: 2.40-2.80s, no secondary button, Bab 11.2 #24) */}
          <View style={styles.bottomWrap}>
            <AikoMomentPrimaryButton
              label={AIKO_MOMENT_TEXTS.m7m8PrimaryCta}
              onPress={handleCommit}
              disabled={isExiting}
              delayMs={2400}
              backgroundColor={theme.ctaBg}
              textColor={theme.ctaText}
              reducedMotion={reducedMotion}
            />
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 22,
  },
  innerColumn: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  topBubbleWrap: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 8,
  },
  centerScrollView: {
    flex: 1,
  },
  centerStage: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  heroPair: {
    width: 256,
    height: 168,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameLayer: {
    position: 'absolute',
    left: 10,
    bottom: 6,
  },
  aikoFrontLayer: {
    position: 'absolute',
    right: 12,
    bottom: 0,
  },
  giantStreakNumber: {
    fontSize: 82,
    fontWeight: '900',
    lineHeight: 88,
    letterSpacing: -2.5,
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  numberLabel: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 2,
  },
  stripCard: {
    marginTop: 20,
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  dayLabel: {
    fontSize: 12,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomWrap: {
    paddingTop: 16,
  },
});

