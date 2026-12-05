import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { FocusExpBreakdown } from '../../focus/focusExp';
import { AikoLiveAvatar } from '../components/AikoLiveAvatar';
import { AIKO_MOMENT_TEXTS } from '../services/aikoRiveMapper';
import { AikoMomentPrimaryButton } from './AikoMomentButton';
import { useCountUp } from './useCountUp';
import { useReducedMotion } from './useReducedMotion';

export interface FocusCelebrationOverlayProps {
  visible: boolean;
  /** Single breakdown object computed once from calculateFocusExp (Bab 10.5) */
  reward: FocusExpBreakdown | null;
  /** Called after exit choreography finishes when user taps KLAIM EXP or closes */
  onComplete: () => void;
}

/**
 * M6 — Sesi Selesai: full-screen Focus celebration (Bab 10):
 * - Replaces the 4.5s celebrationBanner; stays open until user taps KLAIM EXP.
 * - Never calls addExp / claimSessionReward (already claimed once globally by useFocusRewardClaimer).
 * - 3 equal-width staggered cards (+120ms): TOTAL EXP, BONUS, DURASI SESI.
 * - Zero accuracy %, zero "PESAT", zero hardcoded "+10".
 */
export const FocusCelebrationOverlay: React.FC<FocusCelebrationOverlayProps> = ({
  visible,
  reward,
  onComplete,
}) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [isExiting, setIsExiting] = useState(false);
  const [exitJumpNonce, setExitJumpNonce] = useState(0);

  const rootOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(14)).current;
  const titleScale = useRef(new Animated.Value(0.94)).current;
  const tierOpacity = useRef(new Animated.Value(0)).current;

  const cardAnims = useRef([
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
  ]).current;

  // Count-up starts as each card lands (card 1 at ~1250ms, card 2 at ~1370ms; duration appears whole)
  const displayedTotalExp = useCountUp({
    from: 0,
    to: reward?.totalExp ?? 0,
    durationMs: 700,
    delayMs: 1200,
    active: visible && Boolean(reward),
    reducedMotion,
  });

  const displayedBonusExp = useCountUp({
    from: 0,
    to: reward?.bonusExp ?? 0,
    durationMs: 700,
    delayMs: 1320,
    active: visible && Boolean(reward),
    reducedMotion,
  });

  useEffect(() => {
    if (!visible || !reward) return;
    setIsExiting(false);

    if (reducedMotion) {
      rootOpacity.setValue(1);
      titleOpacity.setValue(1);
      titleY.setValue(0);
      titleScale.setValue(1);
      tierOpacity.setValue(1);
      cardAnims.forEach((c) => {
        c.opacity.setValue(1);
        c.y.setValue(0);
        c.scale.setValue(1);
      });
      return;
    }

    rootOpacity.setValue(0);
    titleOpacity.setValue(0);
    titleY.setValue(14);
    titleScale.setValue(0.94);
    tierOpacity.setValue(0);
    cardAnims.forEach((c) => {
      c.opacity.setValue(0);
      c.y.setValue(20);
      c.scale.setValue(0.92);
    });

    const anim = Animated.parallel([
      // Background fade in (0.20s)
      Animated.timing(rootOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // Beat 2 (0.55-0.95s): Title rise 14u + fade + scale 0.94 -> 1.02 -> 1.00
      Animated.sequence([
        Animated.delay(550),
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(titleY, {
            toValue: 0,
            duration: 360,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(titleScale, {
              toValue: 1.02,
              duration: 220,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(titleScale, {
              toValue: 1,
              duration: 180,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
      // Tier subtitle (+100ms after title)
      Animated.sequence([
        Animated.delay(650),
        Animated.timing(tierOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // Beat 3 (0.95-1.95s): 3 staggered cards (+120ms each, rise 20u + fade + scale 0.92 -> 1.00 back-out)
      ...cardAnims.map((card, idx) =>
        Animated.sequence([
          Animated.delay(950 + idx * 120),
          Animated.parallel([
            Animated.timing(card.opacity, {
              toValue: 1,
              duration: 260,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(card.y, {
              toValue: 0,
              duration: 340,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(card.scale, {
              toValue: 1,
              duration: 340,
              easing: Easing.out(Easing.back(1.25)),
              useNativeDriver: true,
            }),
          ]),
        ])
      ),
    ]);

    anim.start();
    return () => anim.stop();
  }, [visible, reward, reducedMotion, rootOpacity, titleOpacity, titleY, titleScale, tierOpacity, cardAnims]);

  if (!visible || !reward) {
    return null;
  }

  const handleClaimPress = () => {
    if (isExiting) return;
    setIsExiting(true);

    if (reducedMotion) {
      onComplete();
      return;
    }

    // Trigger jumpSplash on Aiko + Bab 4.6 quick exit (<= 0.35s total)
    setExitJumpNonce((n) => n + 1);
    Animated.sequence([
      Animated.delay(140),
      Animated.timing(rootOpacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onComplete();
    });
  };

  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0, 20) + 18;
  const bottomPad = Math.max(insets.bottom + 20, 32);

  const cardSpecs = [
    {
      key: 'totalExp',
      label: AIKO_MOMENT_TEXTS.m6CardTotalExp,
      value: `+${displayedTotalExp}`,
      sub: null as string | null,
      headerBg: theme.accentSolid,
      valueColor: theme.accent,
    },
    {
      key: 'bonus',
      label: AIKO_MOMENT_TEXTS.m6CardBonus,
      value: `+${displayedBonusExp}`,
      sub: reward.tierLabel ?? AIKO_MOMENT_TEXTS.m6BonusFallback,
      headerBg: theme.cyan,
      valueColor: theme.cyan,
    },
    {
      key: 'duration',
      label: AIKO_MOMENT_TEXTS.m6CardDuration,
      value: `${reward.durationMinutes}:00`,
      sub: null as string | null,
      headerBg: theme.doneText,
      valueColor: theme.text,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClaimPress}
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
        {/* Center: Aiko celebrating + title + 3 staggered stat cards */}
        <View style={styles.centerContent}>
          <AikoLiveAvatar
            size={156}
            onDark={theme.dark}
            pose="merayakan"
            mood="sparkle"
            stateId="merayakan"
            momentTrigger="claimCelebration"
            actionClip={isExiting ? 'jumpSplash' : 'doubleCelebrate'}
            impulseNonce={exitJumpNonce}
            totalExp={reward.totalExp}
            bonusExp={reward.bonusExp}
            tierLabel={reward.tierLabel}
            durationMinutes={reward.durationMinutes}
            accessibilityLabel="Aiko merayakan sesi fokus selesai"
          />

          <Animated.Text
            style={[
              styles.title,
              {
                color: theme.text,
                opacity: titleOpacity,
                transform: [{ translateY: titleY }, { scale: titleScale }],
              },
            ]}
          >
            {AIKO_MOMENT_TEXTS.m6Title}
          </Animated.Text>

          {reward.tierLabel ? (
            <Animated.Text
              style={[
                styles.tierSubtitle,
                {
                  color: theme.accent,
                  opacity: tierOpacity,
                },
              ]}
            >
              {reward.tierLabel}
            </Animated.Text>
          ) : null}

          <View style={styles.cardsRow}>
            {cardSpecs.map((card, idx) => (
              <Animated.View
                key={card.key}
                style={[
                  styles.statCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: card.headerBg,
                    opacity: cardAnims[idx].opacity,
                    transform: [
                      { translateY: cardAnims[idx].y },
                      { scale: cardAnims[idx].scale },
                    ],
                  },
                ]}
              >
                <View style={[styles.statHeader, { backgroundColor: card.headerBg }]}>
                  <Text style={styles.statHeaderText} numberOfLines={1}>
                    {card.label}
                  </Text>
                </View>
                <View style={styles.statBody}>
                  <Text style={[styles.statValue, { color: card.valueColor }]} numberOfLines={1}>
                    {card.value}
                  </Text>
                  {card.sub ? (
                    <Text
                      style={[styles.statSub, { color: theme.textMuted }]}
                      numberOfLines={2}
                    >
                      {card.sub}
                    </Text>
                  ) : null}
                </View>
              </Animated.View>
            ))}
          </View>
        </View>

        {/* Bottom CTA: KLAIM EXP (Bab 10.3 Beat 4 — enters at 1.95s + single attention pulse) */}
        <View style={styles.bottomWrap}>
          <AikoMomentPrimaryButton
            label={AIKO_MOMENT_TEXTS.m6PrimaryCta}
            onPress={handleClaimPress}
            disabled={isExiting}
            delayMs={1950}
            pulseOnce
            pulseDelayMs={200}
            backgroundColor={theme.ctaBg}
            textColor={theme.ctaText}
            reducedMotion={reducedMotion}
          />
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  tierSubtitle: {
    marginTop: 4,
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  cardsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 26,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  statHeader: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statHeaderText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  statBody: {
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 74,
  },
  statValue: {
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 13,
  },
  bottomWrap: {
    paddingTop: 12,
  },
});

