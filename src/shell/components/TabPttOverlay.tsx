import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../shared/theme/appTheme';
import { MicMode } from '../../features/ai/services/speechRecognitionService';
import { StatusPillState } from '../hooks/useTabPushToTalk';

interface TabPttOverlayProps {
  isEffectiveOffline: boolean;
  isTabPttListening: boolean;
  tabPttMode: MicMode | null;
  tabPttInterim: string;
  tabPttSeconds: number;
  statusPill: StatusPillState | null;
}

export const TabPttOverlay: React.FC<TabPttOverlayProps> = ({
  isEffectiveOffline,
  isTabPttListening,
  tabPttMode,
  tabPttInterim,
  tabPttSeconds,
  statusPill,
}) => {
  const theme = useAppTheme();

  if (isTabPttListening && !isEffectiveOffline) {
    return (
      <View style={styles.pttHudWrap} pointerEvents="none">
        <View
          style={[
            styles.pttHudPill,
            {
              backgroundColor: theme.dark ? '#1A2942' : '#EAF3FF',
              borderColor: theme.dark ? 'rgba(56,189,248,0.34)' : 'rgba(36,116,235,0.24)',
            },
          ]}
        >
          <View style={styles.pttHudDot} />
          <Text
            style={[styles.pttHudText, { color: theme.dark ? '#E2F2FF' : '#0E1B33' }]}
            numberOfLines={2}
          >
            {tabPttMode === 'web-speech' && tabPttInterim
              ? `"${tabPttInterim}"`
              : `Merekam (${tabPttSeconds}d)… lepas untuk kirim`}
          </Text>
        </View>
      </View>
    );
  }

  if (!isTabPttListening && statusPill) {
    return (
      <View style={styles.pttHudWrap} pointerEvents="none">
        <View
          style={[
            styles.pttHudPill,
            {
              backgroundColor:
                statusPill.tone === 'offline'
                  ? theme.dark
                    ? '#202B40'
                    : '#F1F5F9'
                  : theme.dark
                    ? '#162A44'
                    : '#EAF3FF',
              borderColor:
                statusPill.tone === 'offline'
                  ? theme.borderStrong
                  : theme.dark
                    ? 'rgba(56,189,248,0.28)'
                    : 'rgba(36,116,235,0.22)',
            },
          ]}
        >
          <Text
            style={[
              styles.pttHudText,
              {
                color:
                  statusPill.tone === 'offline'
                    ? theme.textSub
                    : theme.dark
                      ? '#7DD3FC'
                      : '#1D5FD6',
              },
            ]}
            numberOfLines={2}
          >
            {statusPill.text}
          </Text>
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  pttHudWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 94,
    alignItems: 'center',
    zIndex: 999,
  },
  pttHudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 10,
    maxWidth: 360,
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
});
