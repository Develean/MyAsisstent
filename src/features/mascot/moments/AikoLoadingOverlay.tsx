import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { AikoLiveAvatar } from '../components/AikoLiveAvatar';
import {
  AIKO_LOADING_THRESHOLD_MS,
  AIKO_MOMENT_TEXTS,
  AikoLoadingContext,
  getAikoLoadingSubtitle,
} from '../services/aikoRiveMapper';
import { useReducedMotion } from './useReducedMotion';

export { AIKO_LOADING_THRESHOLD_MS };

export interface AikoLoadingOverlayProps {
  visible: boolean;
  context?: AikoLoadingContext;
}

/**
 * M4 — Loading Bermaskot (Bab 8):
 * - Only appears if loading lasts > 0.60s (600ms threshold; <0.60s renders nothing).
 * - Aiko size 132, state catatan + isReading=true (readingLoop + propBuku) with Bab 4.7 staticFallback.
 * - Label "MEMUAT..." with 0.40s/dot cadence (React Native text, no progress bar, no percentage).
 * - Closed 4-line subtitle table (Bab 8.4).
 * - Exits in <= 0.30s (200ms fade) from any point in readingLoop.
 */
export const AikoLoadingOverlay: React.FC<AikoLoadingOverlayProps> = ({
  visible,
  context = 'app_init',
}) => {
  const theme = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [shouldRender, setShouldRender] = useState(false);
  const [dotCount, setDotCount] = useState(3);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let thresholdTimer: ReturnType<typeof setTimeout> | null = null;

    if (visible) {
      thresholdTimer = setTimeout(() => {
        setShouldRender(true);
        if (reducedMotion) {
          opacity.setValue(1);
        } else {
          opacity.setValue(0);
          Animated.timing(opacity, {
            toValue: 1,
            duration: 200,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start();
        }
      }, AIKO_LOADING_THRESHOLD_MS);
    } else if (shouldRender) {
      if (reducedMotion) {
        opacity.setValue(0);
        setShouldRender(false);
      } else {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setShouldRender(false);
        });
      }
    }

    return () => {
      if (thresholdTimer) clearTimeout(thresholdTimer);
    };
  }, [visible, shouldRender, reducedMotion, opacity]);

  // Animate 3 dots on "MEMUAT..." at 0.40s per dot (Bab 8.3 — RN text, not in .riv)
  useEffect(() => {
    if (!shouldRender || reducedMotion) {
      setDotCount(3);
      return;
    }
    setDotCount(1);
    const interval = setInterval(() => {
      setDotCount((prev) => (prev >= 3 ? 1 : prev + 1));
    }, 400);
    return () => clearInterval(interval);
  }, [shouldRender, reducedMotion]);

  if (!shouldRender) {
    return null;
  }

  const dots = '.'.repeat(dotCount);
  const subtitle = getAikoLoadingSubtitle(context);

  return (
    <Animated.View
      pointerEvents="auto"
      accessibilityRole="progressbar"
      accessibilityLabel={`${AIKO_MOMENT_TEXTS.m4Label}... ${subtitle}`}
      style={[
        styles.overlay,
        {
          backgroundColor: theme.canvas,
          opacity,
        },
      ]}
    >
      <View style={styles.center}>
        <AikoLiveAvatar
          size={132}
          onDark={theme.dark}
          pose="catatan"
          mood="normal"
          stateId="catatan"
          isReading={true}
          staticFallback={true}
          accessibilityLabel="Aiko sedang membaca sambil memuat data"
        />

        <Text style={[styles.label, { color: theme.textMuted }]}>
          {AIKO_MOMENT_TEXTS.m4Label}
          {dots}
        </Text>

        <Text style={[styles.subtitle, { color: theme.textSub }]}>{subtitle}</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  center: {
    alignItems: 'center',
    maxWidth: 300,
  },
  label: {
    marginTop: 18,
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    textAlign: 'center',
  },
});
