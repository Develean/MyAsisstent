import React, { useEffect, useRef, useState } from 'react';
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
import { useAppTheme } from '../../../shared/theme/appTheme';
import { AikoLiveAvatar } from '../components/AikoLiveAvatar';
import { AikoRiveArtboard } from '../components/AikoRiveArtboard';
import { AikoRigStateId } from '../assets/aikoParametricRig';
import { AIKO_MOMENT_TEXTS } from '../services/aikoRiveMapper';
import { AikoSpeechBubble } from './AikoSpeechBubble';
import { LivingStreakFlame } from './LivingStreakFlame';
import {
  AikoMomentPrimaryButton,
  AikoMomentSecondaryTextButton,
} from './AikoMomentButton';
import { useCountUp } from './useCountUp';
import { useReducedMotion } from './useReducedMotion';

export const AIKO_WIDGET_INVITE_VERSION = 'v1';

export interface AikoWidgetInviteCardProps {
  /** Controls full-screen modal visibility (defaults to true for standalone usage) */
  visible?: boolean;
  /** Must come from the exact same user.streakDays selector as the Home masthead chip (Bab 9.4) */
  streakDays: number;
  /** Optional inline guidance text returned after tapping SILAKAN, AIKO */
  statusMessage?: string | null;
  /** Called when user taps SILAKAN, AIKO */
  onAcceptRequest: () => void;
  /** Called when user taps JANGAN SEKARANG to persist dismissal */
  onDismiss: () => void;
}

/**
 * M5 — Ajakan Widget (Full-screen overlay matching StreakBirthOverlay):
 * - Full-screen Modal with safe-area padding & centered max-width column.
 * - Top/center stage: Aiko (catatan -> brief semangat -> catatan, tap = petPurr)
 *   + speech bubble "Dan aku akan menyemangatimu dari layar utamamu!"
 *   + large phone home-screen mockup with lit streak widget tile.
 * - Bottom pinned actions: SILAKAN, AIKO + JANGAN SEKARANG.
 */
export const AikoWidgetInviteCard: React.FC<AikoWidgetInviteCardProps> = ({
  visible = true,
  streakDays,
  statusMessage,
  onAcceptRequest,
  onDismiss,
}) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [aikoStateId, setAikoStateId] = useState<AikoRigStateId>('catatan');
  const [petNonce, setPetNonce] = useState(0);
  const [isDismissing, setIsDismissing] = useState(false);

  const rootOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const previewOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const previewY = useRef(new Animated.Value(reducedMotion ? 0 : 18)).current;
  const litCellScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.9)).current;

  const isActive = visible && streakDays >= 1;

  // Beat 3: streakDays counts up 0 -> streakDays in 0.40s inside the lit widget cell
  const displayedStreak = useCountUp({
    from: 0,
    to: streakDays,
    durationMs: 400,
    delayMs: 850,
    active: isActive,
    reducedMotion,
  });

  useEffect(() => {
    if (!isActive) return;
    setIsDismissing(false);
    setAikoStateId('catatan');
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    if (reducedMotion) {
      rootOpacity.setValue(1);
      previewOpacity.setValue(1);
      previewY.setValue(0);
      litCellScale.setValue(1);
      return;
    }

    rootOpacity.setValue(0);
    previewOpacity.setValue(0);
    previewY.setValue(18);
    litCellScale.setValue(0.9);

    const anim = Animated.parallel([
      Animated.timing(rootOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(450),
        Animated.parallel([
          Animated.timing(previewOpacity, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(previewY, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(750),
        Animated.timing(litCellScale, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.back(1.3)),
          useNativeDriver: true,
        }),
      ]),
    ]);

    anim.start();

    timers.push(setTimeout(() => setAikoStateId('semangat'), 1050));
    timers.push(setTimeout(() => setAikoStateId('catatan'), 1550));

    return () => {
      anim.stop();
      timers.forEach(clearTimeout);
    };
  }, [isActive, reducedMotion, rootOpacity, previewOpacity, previewY, litCellScale]);

  if (!isActive) {
    return null;
  }

  const handleDismiss = () => {
    if (isDismissing) return;
    setIsDismissing(true);
    if (reducedMotion) {
      onDismiss();
      return;
    }
    Animated.timing(rootOpacity, {
      toValue: 0,
      duration: 200,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      onDismiss();
    });
  };

  const topPad =
    Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0, 20) + 18;
  const bottomPad = Math.max(insets.bottom + 20, 32);

  // Full-screen scale phone home-screen mockup with flexbox-aligned Lit Streak Widget tile
  const previewFallback = (
    <View
      style={[
        styles.phoneFrame,
        {
          backgroundColor: theme.dark ? '#0D1729' : '#14223B',
          borderColor: theme.dark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(148, 163, 184, 0.36)',
          shadowColor: theme.shadowColor,
        },
      ]}
    >
      {/* Subtle phone top speaker pill */}
      <View style={styles.phoneNotch} />

      {/* Top row: 2-column Lit Streak Widget + 1 app icon column */}
      <View style={styles.gridRow}>
        <Animated.View
          style={[
            styles.widgetTileLit,
            {
              borderColor: theme.flameColor,
              transform: [{ scale: litCellScale }],
            },
          ]}
        >
          <View style={styles.widgetTileTop}>
            <LivingStreakFlame width={30} height={36} paused={!isActive || reducedMotion} />
            <Text style={styles.widgetStreakNum}>{displayedStreak}</Text>
          </View>
          <Text style={styles.widgetStreakCaption} numberOfLines={1}>
            hari beruntun
          </Text>
        </Animated.View>

        <View style={styles.appTileColumn}>
          <View style={[styles.appTile, { backgroundColor: '#1E2F4D' }]} />
          <View style={[styles.appTile, { backgroundColor: '#1A2944' }]} />
        </View>
      </View>

      {/* Bottom rows: subtle home-screen app icon tiles */}
      <View style={styles.bottomIconsRow}>
        <View style={[styles.miniAppTile, { backgroundColor: '#1A2A46' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#1E3152' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#192842' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#1D2F4E' }]} />
      </View>
      <View style={styles.bottomIconsRow}>
        <View style={[styles.miniAppTile, { backgroundColor: '#182740' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#1C2D4A' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#192842' }]} />
        <View style={[styles.miniAppTile, { backgroundColor: '#1D2F4E' }]} />
      </View>
    </View>
  );

  return (
    <Modal
      visible={isActive}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismiss}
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
          {/* Center scroll-safe stage: Aiko + speech bubble + hero phone widget mockup */}
          <ScrollView
            style={styles.centerScrollView}
            contentContainerStyle={styles.centerStage}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Header Row: Aiko on left (no tinted box) + speech bubble on right */}
            <View style={styles.topRow}>
              <View style={styles.aikoSlot}>
                <AikoLiveAvatar
                  size={92}
                  onDark={theme.dark}
                  pose={aikoStateId === 'semangat' ? 'semangat' : 'catatan'}
                  mood="normal"
                  stateId={aikoStateId}
                  actionClip="petPurr"
                  impulseNonce={petNonce}
                  streakDays={streakDays}
                  onPress={() => setPetNonce((n) => n + 1)}
                  accessibilityLabel="Aiko mengajak memasang widget streak"
                />
              </View>

              <View style={styles.sideBubbleFlex}>
                <AikoSpeechBubble
                  text={AIKO_MOMENT_TEXTS.m5Bubble}
                  delayMs={reducedMotion ? 0 : 180}
                  tailPosition="left"
                  onDark={theme.dark}
                  backgroundColor={theme.surface}
                  borderColor={theme.borderStrong}
                  textColor={theme.text}
                  reducedMotion={reducedMotion}
                />
              </View>
            </View>

            {/* Hero Phone Home-Screen Mockup */}
            <Animated.View
              style={[
                styles.previewWrap,
                {
                  opacity: previewOpacity,
                  transform: [{ translateY: previewY }],
                },
              ]}
            >
              <View style={styles.previewBox}>
                <AikoRiveArtboard
                  artboardName="widgetPreview"
                  stateMachineName="WidgetPreviewSM"
                  width={290}
                  height={206}
                  paused={!isActive || reducedMotion}
                  fallback={previewFallback}
                />
              </View>
            </Animated.View>

            {statusMessage ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
                ]}
              >
                <Text style={[styles.noticeText, { color: theme.accentSoftText }]}>
                  {statusMessage}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom Pinned Actions: SILAKAN, AIKO + JANGAN SEKARANG */}
          <View style={styles.actionsWrap}>
            <AikoMomentPrimaryButton
              label={statusMessage ? 'MENGERTI, LANJUTKAN' : AIKO_MOMENT_TEXTS.m5PrimaryCta}
              onPress={() => {
                if (statusMessage) {
                  handleDismiss();
                  return;
                }
                onAcceptRequest();
              }}
              disabled={isDismissing}
              delayMs={reducedMotion ? 0 : 950}
              backgroundColor={theme.ctaBg}
              textColor={theme.ctaText}
              reducedMotion={reducedMotion}
            />
            <AikoMomentSecondaryTextButton
              label={AIKO_MOMENT_TEXTS.m5SecondaryCta}
              onPress={handleDismiss}
              delayMs={reducedMotion ? 0 : 1030}
              textColor={theme.textSub}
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
  centerScrollView: {
    flex: 1,
  },
  centerStage: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingVertical: 16,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aikoSlot: {
    width: 96,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sideBubbleFlex: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  previewWrap: {
    alignItems: 'center',
    width: '100%',
  },
  previewBox: {
    width: '100%',
    maxWidth: 304,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneFrame: {
    width: '100%',
    borderRadius: 26,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 18,
    gap: 12,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 5,
  },
  phoneNotch: {
    width: 48,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(148, 163, 184, 0.34)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  widgetTileLit: {
    flex: 2,
    borderRadius: 18,
    backgroundColor: '#1B3358',
    borderWidth: 1.75,
    paddingHorizontal: 16,
    paddingVertical: 14,
    justifyContent: 'center',
    gap: 6,
  },
  widgetTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  widgetStreakNum: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  widgetStreakCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#BAE6FD',
  },
  appTileColumn: {
    flex: 1,
    gap: 10,
  },
  appTile: {
    flex: 1,
    minHeight: 34,
    borderRadius: 12,
  },
  bottomIconsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  miniAppTile: {
    flex: 1,
    height: 36,
    borderRadius: 11,
  },
  noticeBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
  },
  actionsWrap: {
    paddingTop: 14,
    gap: 8,
  },
});
