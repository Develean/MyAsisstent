import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';

export interface AikoMomentPrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  delayMs?: number;
  backgroundColor: string;
  textColor: string;
  rightIcon?: React.ReactNode;
  pulseOnce?: boolean;
  pulseDelayMs?: number;
  reducedMotion?: boolean;
  style?: ViewStyle;
}

/**
 * Shared Primary CTA Button (Bab 4.2):
 * - Full-width, entrance +16px + fade 0.30s ease-out
 * - Pressed scale 0.97 -> back-out on release
 * - Disabled opacity 0.45 (no animation)
 * - Optional single attention pulse (1.00 -> 1.03 -> 1.00 in 0.40s for M6)
 */
export const AikoMomentPrimaryButton: React.FC<AikoMomentPrimaryButtonProps> = ({
  label,
  onPress,
  disabled = false,
  delayMs = 0,
  backgroundColor,
  textColor,
  rightIcon,
  pulseOnce = false,
  pulseDelayMs = 300,
  reducedMotion = false,
  style,
}) => {
  const enterOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const enterY = useRef(new Animated.Value(reducedMotion ? 0 : 16)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      enterOpacity.setValue(1);
      enterY.setValue(0);
      pressScale.setValue(1);
      return;
    }

    enterOpacity.setValue(0);
    enterY.setValue(16);

    const sequenceSteps: Animated.CompositeAnimation[] = [
      Animated.delay(delayMs),
      Animated.parallel([
        Animated.timing(enterOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(enterY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ];

    if (pulseOnce && !disabled) {
      sequenceSteps.push(
        Animated.delay(pulseDelayMs),
        Animated.sequence([
          Animated.timing(pressScale, {
            toValue: 1.03,
            duration: 200,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(pressScale, {
            toValue: 1,
            duration: 200,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );
    }

    const anim = Animated.sequence(sequenceSteps);
    anim.start();
    return () => anim.stop();
  }, [delayMs, pulseOnce, pulseDelayMs, disabled, reducedMotion, enterOpacity, enterY, pressScale]);

  const handlePressIn = () => {
    if (disabled || reducedMotion) return;
    Animated.timing(pressScale, {
      toValue: 0.97,
      duration: 90,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled || reducedMotion) return;
    Animated.timing(pressScale, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.back(1.5)),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={[
        {
          opacity: disabled ? 0.45 : enterOpacity,
          transform: [{ translateY: enterY }, { scale: pressScale }],
        },
        style,
      ]}
    >
      <Pressable
        onPress={disabled ? undefined : onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={[styles.primaryBtn, { backgroundColor }]}
      >
        <Text style={[styles.primaryBtnText, { color: textColor }]}>{label}</Text>
        {rightIcon}
      </Pressable>
    </Animated.View>
  );
};

export interface AikoMomentSecondaryTextButtonProps {
  label: string;
  onPress: () => void;
  delayMs?: number;
  textColor: string;
  reducedMotion?: boolean;
  style?: ViewStyle;
}

/**
 * Shared Secondary Text-Only Button (Bab 4.2):
 * Always text-only below primary CTA (never a second full-size button).
 */
export const AikoMomentSecondaryTextButton: React.FC<AikoMomentSecondaryTextButtonProps> = ({
  label,
  onPress,
  delayMs = 80,
  textColor,
  reducedMotion = false,
  style,
}) => {
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const anim = Animated.sequence([
      Animated.delay(delayMs),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delayMs, reducedMotion, opacity]);

  return (
    <Animated.View style={[{ opacity }, style]}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.72}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={styles.secondaryBtn}
      >
        <Text style={[styles.secondaryBtnText, { color: textColor }]}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  primaryBtn: {
    width: '100%',
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

