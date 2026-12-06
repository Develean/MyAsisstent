import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';
import { AikoLiveAvatar } from '../../mascot/components/AikoLiveAvatar';
import { AikoMomentPrimaryButton } from '../../mascot/moments/AikoMomentButton';
import { useCountUp } from '../../mascot/moments/useCountUp';
import { useReducedMotion } from '../../mascot/moments/useReducedMotion';
import { CATEGORY_MAP, MicroBook } from '../data/mockBooks';

export interface BookCompletionOverlayProps {
  visible: boolean;
  book: MicroBook;
  expReward: number;
  onClaimComplete: () => void;
}

/**
 * Full-screen book completion celebration matching FocusCelebrationOverlay:
 * - Aiko celebrating with water splash & sparkles
 * - Staggered rise+scale headline + 3 equal-width header-colored stat cards
 * - Animated count-up EXP + KLAIM EXP CTA with celebratory jumpSplash exit
 *
 * Rendered as an absolute full-screen layer inside BookReaderModal to avoid nested-Modal
 * issues on iOS while keeping identical edge-to-edge full-screen presentation.
 */
export const BookCompletionOverlay: React.FC<BookCompletionOverlayProps> = ({
  visible,
  book,
  expReward,
  onClaimComplete,
}) => {
  const theme = useAppTheme();
  const layout = useScreenLayoutMetrics();
  const reducedMotion = useReducedMotion();

  const [isExiting, setIsExiting] = useState(false);
  const [exitJumpNonce, setExitJumpNonce] = useState(0);

  const rootOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(14)).current;
  const titleScale = useRef(new Animated.Value(0.94)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;

  const cardAnims = useRef([
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
    { opacity: new Animated.Value(0), y: new Animated.Value(20), scale: new Animated.Value(0.92) },
  ]).current;

  const displayedExp = useCountUp({
    from: 0,
    to: expReward,
    durationMs: 700,
    delayMs: 1150,
    active: visible,
    reducedMotion,
  });

  useEffect(() => {
    if (!visible) return;
    setIsExiting(false);

    if (reducedMotion) {
      rootOpacity.setValue(1);
      titleOpacity.setValue(1);
      titleY.setValue(0);
      titleScale.setValue(1);
      subtitleOpacity.setValue(1);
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
    subtitleOpacity.setValue(0);
    cardAnims.forEach((c) => {
      c.opacity.setValue(0);
      c.y.setValue(20);
      c.scale.setValue(0.92);
    });

    const anim = Animated.parallel([
      Animated.timing(rootOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(520),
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
      Animated.sequence([
        Animated.delay(640),
        Animated.timing(subtitleOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      ...cardAnims.map((card, idx) =>
        Animated.sequence([
          Animated.delay(920 + idx * 120),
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
  }, [
    visible,
    reducedMotion,
    rootOpacity,
    titleOpacity,
    titleY,
    titleScale,
    subtitleOpacity,
    cardAnims,
  ]);

  if (!visible) return null;

  const cat = CATEGORY_MAP[book.category];

  const handleClaimPress = () => {
    if (isExiting) return;
    setIsExiting(true);

    if (reducedMotion) {
      onClaimComplete();
      return;
    }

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
      onClaimComplete();
    });
  };

  const topPad = layout.getTopPadding(18);
  const bottomPad = Math.max(layout.safeBottom + 20, 32);

  const cardSpecs = [
    {
      key: 'exp',
      label: 'TOTAL EXP',
      value: `+${displayedExp}`,
      sub: null as string | null,
      headerBg: theme.accentSolid,
      valueColor: theme.accent,
    },
    {
      key: 'chapters',
      label: 'BAB TUNTAS',
      value: `${book.chapters.length}/${book.chapters.length}`,
      sub: cat.shortLabel,
      headerBg: theme.cyan,
      valueColor: theme.cyan,
    },
    {
      key: 'duration',
      label: 'WAKTU BACA',
      value: `${book.readMinutes} mnt`,
      sub: null as string | null,
      headerBg: theme.doneText,
      valueColor: theme.text,
    },
  ];

  return (
    <Animated.View
      style={[
        styles.overlayRoot,
        {
          backgroundColor: theme.canvas,
          paddingTop: topPad,
          paddingBottom: bottomPad,
          opacity: rootOpacity,
        },
      ]}
    >
      <View style={[styles.frameWrap, layout.contentFrameStyle]}>
        {/* Center: Celebrating Aiko + Title + 3 Staggered Stat Cards */}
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
            totalExp={expReward}
            bonusExp={0}
            durationMinutes={book.readMinutes}
            accessibilityLabel="Aiko merayakan buku selesai dibaca"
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
            Buku selesai dibaca!
          </Animated.Text>

          <Animated.Text
            style={[
              styles.subtitle,
              {
                color: theme.textSub,
                opacity: subtitleOpacity,
              },
            ]}
            numberOfLines={2}
          >
            {book.title}
          </Animated.Text>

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

        {/* Bottom CTA: KLAIM EXP */}
        <View style={styles.bottomWrap}>
          <AikoMomentPrimaryButton
            label="KLAIM EXP"
            onPress={handleClaimPress}
            disabled={isExiting}
            delayMs={1850}
            pulseOnce
            pulseDelayMs={200}
            backgroundColor={theme.ctaBg}
            textColor={theme.ctaText}
            reducedMotion={reducedMotion}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 80,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  frameWrap: {
    flex: 1,
    width: '100%',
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
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 14,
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
    includeFontPadding: false,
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
    includeFontPadding: false,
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
