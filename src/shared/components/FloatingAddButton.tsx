import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, Animated, Platform } from 'react-native';
import { Mic, Plus } from 'lucide-react-native';
import { triggerHaptic } from '../utils/haptics';

interface FloatingAddButtonProps {
  isOffline: boolean;
  isListening?: boolean;
  onPressManualAdd: () => void;
  onPushToTalkPressIn: () => void;
  onPushToTalkPressOut: () => void;
}

/**
 * Center floating action button in BottomTabNavigator.
 * - Online: Push-to-Talk Microphone (hold to speak to AI, release to send; quick tap opens AI Voice Sheet).
 * - Offline / No Internet: Classic Manual Input (+) button that opens QuickAddModal.
 */
export const FloatingAddButton: React.FC<FloatingAddButtonProps> = ({
  isOffline,
  isListening = false,
  onPressManualAdd,
  onPushToTalkPressIn,
  onPushToTalkPressOut,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isListening || isOffline) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.24,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, isOffline, pulseAnim]);

  if (isOffline) {
    return (
      <View style={styles.container} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [
            styles.button,
            styles.buttonOffline,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            triggerHaptic('medium');
            onPressManualAdd();
          }}
          accessibilityRole="button"
          accessibilityLabel="Tambah data secara manual (Mode Offline)"
        >
          <Plus color="#FFFFFF" size={28} strokeWidth={2.6} />
          <View style={styles.offlineDot} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container} pointerEvents="box-none">
      {isListening ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseHalo,
            { transform: [{ scale: pulseAnim }] },
          ]}
        />
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          isListening && styles.buttonListening,
          pressed && !isListening && styles.buttonPressed,
          Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as any) : null,
        ]}
        onPressIn={onPushToTalkPressIn}
        onPressOut={onPushToTalkPressOut}
        accessibilityRole="button"
        accessibilityLabel="Tahan mikrofon untuk bicara ke Asisten AI (Push-to-Talk)"
      >
        <Mic color="#FFFFFF" size={26} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 68,
    height: 68,
    top: -18,
  },
  pulseHalo: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(220, 38, 38, 0.28)',
  },
  button: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 9,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  buttonOffline: {
    backgroundColor: '#D97706',
    shadowColor: '#D97706',
  },
  buttonListening: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
    transform: [{ scale: 1.08 }],
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.92,
  },
  offlineDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#B45309',
  },
});
