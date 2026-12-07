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
  scale?: number;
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
  scale = 1,
  onOfflineMicPress,
  onPushToTalkPressIn,
  onPushToTalkPressOut,
  onChatButtonPress,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const sc = (v: number) => (scale === 1 ? v : Math.round(v * scale));
  const containerSize = sc(64);
  const buttonSize = sc(56);
  const buttonRadius = Math.round(buttonSize / 2);
  const buttonBorderWidth = scale === 1 ? 3.5 : Math.round(3.5 * scale * 10) / 10;
  const haloSize = sc(58);
  const haloRadius = Math.round(haloSize / 2);
  const micIconSize = sc(23);
  const micOffIconSize = sc(22);

  const containerSizeStyle = { width: containerSize, height: containerSize };
  const buttonSizeStyle = {
    width: buttonSize,
    height: buttonSize,
    borderRadius: buttonRadius,
    borderWidth: buttonBorderWidth,
  };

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
      <View style={[styles.container, containerSizeStyle]} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [
            styles.button,
            buttonSizeStyle,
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
          <MicOff color="#64748B" size={micOffIconSize} strokeWidth={2.1} />
        </Pressable>
      </View>
    );
  }

  if (centerMode === 'chat') {
    return (
      <View style={[styles.container, containerSizeStyle]} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [
            styles.button,
            buttonSizeStyle,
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
          <MessageCircle color="#FFFFFF" size={micIconSize} strokeWidth={2.15} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, containerSizeStyle]} pointerEvents="box-none">
      {isListening ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseHalo,
            {
              width: haloSize,
              height: haloSize,
              borderRadius: haloRadius,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        />
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          buttonSizeStyle,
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
        <Mic color="#FFFFFF" size={micIconSize} strokeWidth={2.15} />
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
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 10,
    borderWidth: 3.5,
  },
  buttonListening: {
    transform: [{ scale: 1.07 }],
  },
  buttonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.94,
  },
});
