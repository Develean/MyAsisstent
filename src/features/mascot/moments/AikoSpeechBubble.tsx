import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';

export type AikoBubbleTailPosition = 'bottom' | 'left';

export interface AikoSpeechBubbleProps {
  text: string;
  /** Increment or change key to replay pop animation (Bab 4.1 replacement/replay rule) */
  popKey?: string | number;
  /** Delay before pop starts in ms (standard 120-200ms or moment beat timing) */
  delayMs?: number;
  /** Optional pop duration in ms (default 450ms per Bab 4.1; 250ms for M1 greet bubble) */
  popDurationMs?: number;
  /** Optional initial scale before pop (default 0.6; 0 for full 0->100% pop) */
  initialScale?: number;
  /** 'bottom' = above Aiko/Flame (M2, M3, M7/M8), 'left' = right of Aiko (M5) */
  tailPosition?: AikoBubbleTailPosition;
  onDark?: boolean;
  backgroundColor?: string;
  borderColor?: string;
  textColor?: string;
  reducedMotion?: boolean;
  style?: ViewStyle;
}

/**
 * Shared Speech Bubble Foundation (Bab 4.1):
 * - Pop animation: 0.45s back-out (scale 0.60 -> 1.06 -> 1.00), opacity 0 -> 1 in 0.12s,
 *   tail grows 0.10-0.25s, rises 6px while settling.
 * - Text is always rendered in React Native (never embedded in .riv).
 */
export const AikoSpeechBubble: React.FC<AikoSpeechBubbleProps> = ({
  text,
  popKey = 0,
  delayMs = 0,
  popDurationMs = 450,
  initialScale = 0.6,
  tailPosition = 'bottom',
  onDark = true,
  backgroundColor,
  borderColor,
  textColor,
  reducedMotion = false,
  style,
}) => {
  const { s, fs } = useScreenLayoutMetrics();
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : initialScale)).current;
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 6)).current;
  const tailScale = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1);
      opacity.setValue(1);
      translateY.setValue(0);
      tailScale.setValue(1);
      return;
    }

    scale.setValue(initialScale);
    opacity.setValue(0);
    translateY.setValue(6);
    tailScale.setValue(0);

    const riseMs = Math.round(popDurationMs * 0.55);
    const settleMs = Math.max(80, popDurationMs - riseMs);
    const fadeMs = Math.min(120, Math.round(popDurationMs * 0.45));

    const anim = Animated.sequence([
      Animated.delay(delayMs),
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: fadeMs,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1.07,
            duration: riseMs,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: settleMs,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(translateY, {
          toValue: 0,
          duration: popDurationMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(Math.round(popDurationMs * 0.22)),
          Animated.timing(tailScale, {
            toValue: 1,
            duration: Math.round(popDurationMs * 0.35),
            easing: Easing.out(Easing.back(1.2)),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    anim.start();
    return () => anim.stop();
  }, [text, popKey, delayMs, popDurationMs, initialScale, reducedMotion, scale, opacity, translateY, tailScale]);

  const bg = backgroundColor ?? (onDark ? '#152238' : '#FFFFFF');
  const border =
    borderColor ?? (onDark ? 'rgba(226, 242, 255, 0.16)' : 'rgba(14, 27, 51, 0.10)');
  const txt = textColor ?? (onDark ? '#EEF4FF' : '#0E1B33');

  return (
    <Animated.View
      style={[
        styles.wrapper,
        tailPosition === 'left' ? styles.wrapperRow : styles.wrapperCol,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
        style,
      ]}
    >
      {tailPosition === 'left' ? (
        <Animated.View
          style={[
            styles.tailLeft,
            {
              borderTopWidth: s(7),
              borderBottomWidth: s(7),
              borderRightWidth: s(9),
              borderRightColor: bg,
              transform: [{ scale: tailScale }],
            },
          ]}
        />
      ) : null}

      <View
        style={[
          styles.bubbleBox,
          {
            backgroundColor: bg,
            borderColor: border,
            borderRadius: s(18),
            paddingHorizontal: s(15),
            paddingVertical: s(10),
            maxWidth: s(296),
          },
        ]}
      >
        <Text
          style={[
            styles.bubbleText,
            {
              color: txt,
              fontSize: fs(15),
              lineHeight: s(21),
              textAlign: tailPosition === 'left' ? 'left' : 'center',
            },
          ]}
        >
          {text}
        </Text>
      </View>

      {tailPosition === 'bottom' ? (
        <Animated.View
          style={[
            styles.tailBottom,
            {
              borderLeftWidth: s(8),
              borderRightWidth: s(8),
              borderTopWidth: s(9),
              borderTopColor: bg,
              transform: [{ scale: tailScale }],
            },
          ]}
        />
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  wrapperCol: {
    flexDirection: 'column',
  },
  wrapperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    maxWidth: '100%',
  },
  bubbleBox: {
    borderRadius: 18,
    borderWidth: 1.25,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxWidth: 296,
    flexShrink: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  bubbleText: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    textAlign: 'center',
  },
  tailBottom: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  tailLeft: {
    width: 0,
    height: 0,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderRightWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    marginRight: -1,
  },
});

