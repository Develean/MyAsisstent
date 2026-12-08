import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Check, X } from 'lucide-react-native';
import { useAppTheme } from '../../shared/theme/appTheme';
import { MicMode } from '../../features/ai/services/speechRecognitionService';
import { StatusPillState } from '../hooks/useTabPushToTalk';
import { AikoLiveAvatar } from '../../features/mascot/components/AikoLiveAvatar';
import { PttAikoPhase, resolvePttAikoPhase } from './pttAikoPhase';

export { PttAikoPhase, resolvePttAikoPhase };

interface TabPttOverlayProps {
  isEffectiveOffline: boolean;
  isTabPttListening: boolean;
  isTabPttHolding?: boolean;
  isTabPttProcessing?: boolean;
  isTabPttSpeaking?: boolean;
  tabPttMode: MicMode | null;
  tabPttInterim: string;
  tabPttSeconds: number;
  statusPill: StatusPillState | null;
  onDismissPill?: () => void;
  onConfirmHighRisk?: () => void;
}

const AIKO_PEEK_SIZE = 106;
const AIKO_HIDDEN_Y = 96;
const AIKO_PERCH_Y = 2;

export const TabPttOverlay: React.FC<TabPttOverlayProps> = ({
  isEffectiveOffline,
  isTabPttListening,
  isTabPttHolding = false,
  isTabPttProcessing = false,
  isTabPttSpeaking = false,
  tabPttMode,
  tabPttInterim,
  tabPttSeconds,
  statusPill,
  onDismissPill,
  onConfirmHighRisk,
}) => {
  const theme = useAppTheme();

  const pttPhase = resolvePttAikoPhase({
    isEffectiveOffline,
    isTabPttListening,
    isTabPttHolding,
    isTabPttProcessing,
    statusPillTone: statusPill?.tone ?? null,
  });

  const showListeningBubble = !isEffectiveOffline && (isTabPttListening || isTabPttHolding);
  const showStatusCard = !showListeningBubble && Boolean(statusPill);
  const isVisible = showListeningBubble || showStatusCard;
  const showMascot = pttPhase !== 'hidden';

  // Coordinated mascot-climbing + elastic bubble-cushion reaction animations
  const climbY = useRef(new Animated.Value(AIKO_HIDDEN_Y)).current;
  const climbRot = useRef(new Animated.Value(0)).current;
  const climbScaleY = useRef(new Animated.Value(0.94)).current;
  const climbOpacity = useRef(new Animated.Value(0)).current;

  const bubbleY = useRef(new Animated.Value(0)).current;
  const bubbleScaleX = useRef(new Animated.Value(1)).current;
  const bubbleScaleY = useRef(new Animated.Value(1)).current;

  const [climbNonce, setClimbNonce] = useState(0);
  const prevPhaseRef = useRef<PttAikoPhase>('hidden');

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = pttPhase;

    if (pttPhase === 'hidden') {
      if (prev !== 'hidden') {
        Animated.parallel([
          Animated.timing(climbY, {
            toValue: AIKO_HIDDEN_Y,
            duration: 180,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(climbOpacity, {
            toValue: 0,
            duration: 150,
            useNativeDriver: true,
          }),
          Animated.timing(climbRot, {
            toValue: 0,
            duration: 150,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, { toValue: 0, duration: 140, useNativeDriver: true }),
          Animated.timing(bubbleScaleX, { toValue: 1, duration: 140, useNativeDriver: true }),
          Animated.timing(bubbleScaleY, { toValue: 1, duration: 140, useNativeDriver: true }),
        ]).start();
      } else {
        climbY.setValue(AIKO_HIDDEN_Y);
        climbOpacity.setValue(0);
        climbRot.setValue(0);
        climbScaleY.setValue(0.94);
        bubbleY.setValue(0);
        bubbleScaleX.setValue(1);
        bubbleScaleY.setValue(1);
      }
      return;
    }

    if (prev === 'hidden') {
      // Trigger native alternating-arm climbing clip inside AikoVectorRig + 3-pull rise!
      setClimbNonce((n) => n + 1);
      climbY.setValue(AIKO_HIDDEN_Y);
      climbRot.setValue(0);
      climbScaleY.setValue(0.92);
      climbOpacity.setValue(0);
      bubbleY.setValue(5);
      bubbleScaleX.setValue(0.96);
      bubbleScaleY.setValue(0.96);

      Animated.sequence([
        // Climb pull 1 (left arm pulls up): Aiko peeks eyes above bubble rim
        Animated.parallel([
          Animated.timing(climbOpacity, {
            toValue: 1,
            duration: 95,
            useNativeDriver: true,
          }),
          Animated.timing(climbY, {
            toValue: 54,
            duration: 155,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(climbRot, {
            toValue: -6,
            duration: 155,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(climbScaleY, {
            toValue: 1.05,
            duration: 155,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, {
            toValue: 2.6,
            duration: 155,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleX, {
            toValue: 1.016,
            duration: 155,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleY, {
            toValue: 0.976,
            duration: 155,
            useNativeDriver: true,
          }),
        ]),
        // Climb pull 2 (right arm pulls up): face & shoulders climb over rim
        Animated.parallel([
          Animated.timing(climbY, {
            toValue: 20,
            duration: 155,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(climbRot, {
            toValue: 5.5,
            duration: 155,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(climbScaleY, {
            toValue: 1.06,
            duration: 155,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, {
            toValue: 3.4,
            duration: 155,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleX, {
            toValue: 1.02,
            duration: 155,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleY, {
            toValue: 0.97,
            duration: 155,
            useNativeDriver: true,
          }),
        ]),
        // Climb pull 3 (final hoist up): clears top edge cleanly
        Animated.parallel([
          Animated.timing(climbY, {
            toValue: -6,
            duration: 145,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(climbRot, {
            toValue: -3.5,
            duration: 145,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(climbScaleY, {
            toValue: 1.03,
            duration: 145,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, {
            toValue: 2.2,
            duration: 145,
            useNativeDriver: true,
          }),
        ]),
        // Settle snugly onto the top rim of the bubble into Listening pose!
        Animated.parallel([
          Animated.spring(climbY, {
            toValue: AIKO_PERCH_Y,
            friction: 6.2,
            tension: 125,
            useNativeDriver: true,
          }),
          Animated.spring(climbRot, {
            toValue: 0,
            friction: 6.8,
            tension: 115,
            useNativeDriver: true,
          }),
          Animated.spring(climbScaleY, {
            toValue: 1,
            friction: 6.5,
            tension: 120,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleY, {
            toValue: 0,
            friction: 5.5,
            tension: 130,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScaleX, {
            toValue: 1,
            friction: 5.8,
            tension: 130,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScaleY, {
            toValue: 1,
            friction: 5.8,
            tension: 130,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (prev === 'listening' && pttPhase === 'thinking') {
      // Unified Listening -> Thinking shift: Aiko cushions slightly onto the bubble as it morphs!
      Animated.sequence([
        Animated.parallel([
          Animated.timing(climbY, {
            toValue: AIKO_PERCH_Y + 5,
            duration: 115,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(climbRot, {
            toValue: -4.5,
            duration: 115,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, {
            toValue: 2.5,
            duration: 115,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleX, {
            toValue: 1.012,
            duration: 115,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleY, {
            toValue: 0.98,
            duration: 115,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.spring(climbY, {
            toValue: AIKO_PERCH_Y - 2,
            friction: 6,
            tension: 115,
            useNativeDriver: true,
          }),
          Animated.spring(climbRot, {
            toValue: 0,
            friction: 6.5,
            tension: 110,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleY, {
            toValue: 0,
            friction: 5.8,
            tension: 125,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScaleX, {
            toValue: 1,
            friction: 5.8,
            tension: 125,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScaleY, {
            toValue: 1,
            friction: 5.8,
            tension: 125,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (prev === 'thinking' && pttPhase === 'reply') {
      // Cheerful unified bounce when Aiko's answer arrives!
      Animated.sequence([
        Animated.parallel([
          Animated.timing(climbY, {
            toValue: AIKO_PERCH_Y - 9,
            duration: 125,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(bubbleY, {
            toValue: -2,
            duration: 125,
            useNativeDriver: true,
          }),
          Animated.timing(bubbleScaleX, {
            toValue: 1.015,
            duration: 125,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.spring(climbY, {
            toValue: AIKO_PERCH_Y,
            friction: 6,
            tension: 125,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleY, {
            toValue: 0,
            friction: 5.5,
            tension: 130,
            useNativeDriver: true,
          }),
          Animated.spring(bubbleScaleX, {
            toValue: 1,
            friction: 5.8,
            tension: 130,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    }
  }, [pttPhase, climbY, climbRot, climbScaleY, climbOpacity, bubbleY, bubbleScaleX, bubbleScaleY]);

  if (!isVisible) {
    return null;
  }

  const rotateInterpolated = climbRot.interpolate({
    inputRange: [-12, 12],
    outputRange: ['-12deg', '12deg'],
  });

  const renderClimbingAiko = () => {
    if (!showMascot) return null;
    const isListeningPhase = pttPhase === 'listening';
    const isThinkingPhase = pttPhase === 'thinking';

    return (
      <View style={styles.aikoPeekClip} pointerEvents="none">
        <Animated.View
          style={[
            styles.aikoClimbWrap,
            {
              opacity: climbOpacity,
              transform: [
                { translateY: climbY },
                { rotate: rotateInterpolated },
                { scaleY: climbScaleY },
              ],
            },
          ]}
        >
          <AikoLiveAvatar
            size={AIKO_PEEK_SIZE}
            onDark={theme.dark}
            pose={isThinkingPhase ? 'catatan' : 'senang'}
            mood={isListeningPhase ? 'sparkle' : 'happy'}
            stateId={isListeningPhase ? 'listening' : isThinkingPhase ? 'catatan' : 'senang'}
            isListening={isListeningPhase}
            isThinking={isThinkingPhase}
            isSpeaking={pttPhase === 'reply' && isTabPttSpeaking}
            actionClip="climbPeek"
            impulseNonce={climbNonce}
            staticFallback={true}
            accessibilityLabel={
              isListeningPhase
                ? 'Aiko sedang mendengarkan'
                : isThinkingPhase
                  ? 'Aiko sedang berpikir'
                  : 'Aiko menjawab'
            }
          />
        </Animated.View>
      </View>
    );
  };

  /** Soft aqua seam & contact shadow directly along the bubble's top edge right under Aiko! */
  const renderRimSeam = () => {
    if (!showMascot) return null;
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.rimSeamWrap,
          {
            opacity: climbOpacity,
          },
        ]}
      >
        <View
          style={[
            styles.rimGlowLine,
            {
              backgroundColor: theme.dark ? 'rgba(125,211,252,0.55)' : 'rgba(56,189,248,0.48)',
            },
          ]}
        />
        <View
          style={[
            styles.rimContactShadow,
            {
              opacity: theme.dark ? 0.34 : 0.16,
            },
          ]}
        />
      </Animated.View>
    );
  };

  const listeningText = !isTabPttListening
    ? 'Menyiapkan mikrofon…'
    : tabPttMode === 'web-speech' && tabPttInterim
      ? `"${tabPttInterim}"`
      : `Mendengarkan (${tabPttSeconds}d)… lepas untuk kirim`;

  const isError = statusPill?.tone === 'error';
  const isOffline = statusPill?.tone === 'offline';
  const isProcessing = statusPill?.tone === 'processing';
  const hasConfirm = Boolean(statusPill?.pendingConfirmCalls?.length);
  const isClarifyConfirm = statusPill?.confirmKind === 'clarify';

  const bgColor = isError
    ? theme.dangerBg
    : isOffline
      ? theme.dark
        ? '#202B40'
        : '#F1F5F9'
      : theme.dark
        ? '#162A44'
        : '#FFFFFF';
  const borderColor = isError
    ? theme.dangerBorder
    : isOffline
      ? theme.borderStrong
      : isClarifyConfirm
        ? theme.accent
        : theme.dark
          ? 'rgba(56,189,248,0.34)'
          : 'rgba(36,116,235,0.24)';
  const textColor = isError
    ? theme.dangerText
    : isOffline
      ? theme.textSub
      : theme.text;

  return (
    <View style={styles.pttHudWrap} pointerEvents={showListeningBubble ? 'none' : 'box-none'}>
      {renderClimbingAiko()}
      <Animated.View
        style={[
          styles.bubbleShell,
          {
            transform: [
              { translateY: bubbleY },
              { scaleX: bubbleScaleX },
              { scaleY: bubbleScaleY },
            ],
          },
        ]}
      >
        {renderRimSeam()}
        {showListeningBubble ? (
          <View
            style={[
              styles.pttHudPill,
              {
                backgroundColor: theme.dark ? '#1A2942' : '#EAF3FF',
                borderColor: theme.dark ? 'rgba(56,189,248,0.36)' : 'rgba(36,116,235,0.28)',
              },
            ]}
          >
            <View style={styles.pttHudDot} />
            <Text
              style={[styles.pttHudText, { color: theme.dark ? '#E2F2FF' : '#0E1B33' }]}
              numberOfLines={2}
            >
              {listeningText}
            </Text>
          </View>
        ) : statusPill ? (
          <View style={[styles.pttHudCard, { backgroundColor: bgColor, borderColor }]}>
            <View style={styles.pillBodyRow}>
              {isProcessing ? <ActivityIndicator size="small" color={theme.accent} /> : null}
              <View style={{ flex: 1 }}>
                {statusPill.badge ? (
                  <Text
                    style={[
                      styles.badgeText,
                      { color: isError ? theme.dangerText : theme.accent },
                    ]}
                  >
                    {statusPill.badge}
                  </Text>
                ) : null}
                {statusPill.heardTranscript ? (
                  <Text
                    style={[styles.heardTranscriptText, { color: theme.textMuted }]}
                    numberOfLines={2}
                  >
                    Terdengar: &ldquo;{statusPill.heardTranscript}&rdquo;
                  </Text>
                ) : null}
                <Text style={[styles.pttHudTextLeft, { color: textColor }]} numberOfLines={4}>
                  {statusPill.text}
                </Text>
              </View>
              {!isProcessing && onDismissPill ? (
                <TouchableOpacity
                  onPress={onDismissPill}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup pesan Aiko"
                >
                  <X size={15} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {hasConfirm && onConfirmHighRisk ? (
              <View style={styles.confirmRow}>
                <TouchableOpacity
                  style={[styles.confirmCancelBtn, { backgroundColor: theme.surfaceAlt }]}
                  onPress={onDismissPill}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.confirmCancelText, { color: theme.textSub }]}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.confirmOkBtn,
                    { backgroundColor: isClarifyConfirm ? theme.accent : theme.dangerText },
                  ]}
                  onPress={onConfirmHighRisk}
                  activeOpacity={0.85}
                >
                  <Check size={13} color="#FFFFFF" />
                  <Text style={styles.confirmOkText}>
                    {isClarifyConfirm ? 'Ya, Sesuai' : 'Ya, Jalankan'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  pttHudWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 94,
    alignItems: 'center',
    zIndex: 999,
  },
  /** Clips Aiko's lower body right behind the bubble rim so her real torso & arms rest flush on the edge! */
  aikoPeekClip: {
    width: 156,
    height: 92,
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'hidden',
    marginBottom: -14,
    zIndex: 1,
  },
  aikoClimbWrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  bubbleShell: {
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    zIndex: 2,
  },
  rimSeamWrap: {
    position: 'absolute',
    top: -1,
    width: 72,
    height: 8,
    alignItems: 'center',
    zIndex: 4,
    elevation: 12,
  },
  rimGlowLine: {
    width: 60,
    height: 2.5,
    borderRadius: 99,
  },
  rimContactShadow: {
    marginTop: 1,
    width: 52,
    height: 4,
    borderRadius: 99,
    backgroundColor: '#1B68CC',
  },
  pttHudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 10,
    maxWidth: 360,
  },
  pttHudCard: {
    width: '100%',
    maxWidth: 370,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 10,
    gap: 10,
  },
  pillBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  heardTranscriptText: {
    fontSize: 11,
    fontStyle: 'italic',
    lineHeight: 15,
    marginBottom: 3,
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
  pttHudTextLeft: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  confirmCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  confirmCancelText: {
    fontSize: 12,
    fontWeight: '700',
  },
  confirmOkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  confirmOkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
