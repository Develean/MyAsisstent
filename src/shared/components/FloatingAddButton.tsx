import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, Animated, Platform } from 'react-native';
import { Mic, MicOff, MessageCircle } from 'lucide-react-native';
import { triggerHaptic } from '../utils/haptics';

interface FloatingAddButtonProps {
  isOffline: boolean;
  isListening?: boolean;
  centerMode?: 'voice' | 'chat';
  haloColor?: string;
  isDark?: boolean;
  onOfflineMicPress: () => void;
  onPushToTalkPressIn: () => void;
  onPushToTalkPressOut: () => void;
  onChatButtonPress: () => void;
}

/**
 * Center elevated Aiko AI button (5-slot tab bar architecture):
 * - Offline / No Internet: Disabled MicOff state (no manual fallback here; CRUD lives in each menu).
 * - Voice mode (default): Hold = Push-to-Talk Mic, Double-Tap = morph into Chat AI icon.
 * - Chat mode: Tap = open Aiko Chat command sheet, Double-Tap = morph back into Mic icon.
 */
export const FloatingAddButton: React.FC<FloatingAddButtonProps> = ({
  isOffline,
  isListening = false,
  centerMode = 'voice',
  haloColor = '#F4F7FB',
  isDark = false,
  onOfflineMicPress,
  onPushToTalkPressIn,
  onPushToTalkPressOut,
  onChatButtonPress,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isListening || isOffline || centerMode !== 'voice') {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.32,
          duration: 560,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.04,
          duration: 560,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, isOffline, centerMode, pulseAnim]);

  if (isOffline) {
    return (
      <View style={styles.container} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: isDark ? '#24314A' : '#CBD5E1',
              borderColor: haloColor,
            },
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            triggerHaptic('warning');
            onOfflineMicPress();
          }}
          accessibilityRole="button"
          accessibilityLabel="Perintah AI Aiko nonaktif karena mode offline"
        >
          <MicOff color="#64748B" size={22} strokeWidth={2.1} />
        </Pressable>
      </View>
    );
  }

  if (centerMode === 'chat') {
    return (
      <View style={styles.container} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: '#0284C7',
              borderColor: haloColor,
            },
            pressed && styles.buttonPressed,
            Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'manipulation' } as any) : null,
          ]}
          onPress={onChatButtonPress}
          accessibilityRole="button"
          accessibilityLabel="Ketuk untuk chat dengan Aiko, ketuk dua kali untuk kembali ke mode suara"
        >
          <MessageCircle color="#FFFFFF" size={23} strokeWidth={2.15} />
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
          {
            backgroundColor: isListening ? '#0EA5E9' : '#2474EB',
            borderColor: haloColor,
          },
          isListening && styles.buttonListening,
          pressed && !isListening && styles.buttonPressed,
          Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as any) : null,
        ]}
        onPressIn={onPushToTalkPressIn}
        onPressOut={onPushToTalkPressOut}
        accessibilityRole="button"
        accessibilityLabel="Tahan untuk bicara ke Aiko, ketuk dua kali untuk mode chat"
      >
        <Mic color="#FFFFFF" size={23} strokeWidth={2.15} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
    height: 64,
    top: -18,
  },
  pulseHalo: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 4,
  },
  buttonListening: {
    transform: [{ scale: 1.07 }],
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.94,
  },
});
