import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';

export interface AikoOnboardingProgressBarProps {
  /** 1-based step index: 1 (slide 1), 2 (slide 2), 3 (form) */
  step: 1 | 2 | 3;
  totalSteps?: number;
  showBack: boolean;
  onBack?: () => void;
  showSkip: boolean;
  onSkip?: () => void;
  accentColor?: string;
  reducedMotion?: boolean;
}

/**
 * Shared Onboarding Progress Bar (Bab 4.3):
 * - Thin full-width bar (1/3, 2/3, 3/3) replacing old dotActive dots
 * - 0.40s ease-in-out width transition
 * - Back arrow appears starting step 2 (empty placeholder on step 1)
 */
export const AikoOnboardingProgressBar: React.FC<AikoOnboardingProgressBarProps> = ({
  step,
  totalSteps = 3,
  showBack,
  onBack,
  showSkip,
  onSkip,
  accentColor = '#56C4FF',
  reducedMotion = false,
}) => {
  const ratio = Math.max(0, Math.min(1, step / totalSteps));
  const animatedRatio = useRef(new Animated.Value(ratio)).current;

  useEffect(() => {
    if (reducedMotion) {
      animatedRatio.setValue(ratio);
      return;
    }
    const anim = Animated.timing(animatedRatio, {
      toValue: ratio,
      duration: 400,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [ratio, reducedMotion, animatedRatio]);

  const widthInterpolate = animatedRatio.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.row}>
      {showBack && onBack ? (
        <TouchableOpacity
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke langkah sebelumnya"
          style={styles.backSlot}
        >
          <ArrowLeft size={20} color="#C7DAF5" strokeWidth={2.2} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backSlot} />
      )}

      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: totalSteps, now: step }}
      >
        <Animated.View
          style={[
            styles.fill,
            {
              width: widthInterpolate,
              backgroundColor: accentColor,
            },
          ]}
        />
      </View>

      {showSkip && onSkip ? (
        <TouchableOpacity
          onPress={onSkip}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Lewati pengenalan"
          style={styles.skipSlot}
        >
          <Text style={styles.skipText}>Lewati</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.skipSlot} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  backSlot: {
    width: 28,
    height: 28,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(226, 242, 255, 0.16)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
  skipSlot: {
    minWidth: 46,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipText: {
    color: '#9EB2D0',
    fontWeight: '600',
    fontSize: 13.5,
  },
});

