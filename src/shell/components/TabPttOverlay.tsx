import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Check, X } from 'lucide-react-native';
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
  onDismissPill?: () => void;
  onConfirmHighRisk?: () => void;
}

export const TabPttOverlay: React.FC<TabPttOverlayProps> = ({
  isEffectiveOffline,
  isTabPttListening,
  tabPttMode,
  tabPttInterim,
  tabPttSeconds,
  statusPill,
  onDismissPill,
  onConfirmHighRisk,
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
              : `Mendengarkan (${tabPttSeconds}d)… lepas untuk kirim`}
          </Text>
        </View>
      </View>
    );
  }

  if (!isTabPttListening && statusPill) {
    const isError = statusPill.tone === 'error';
    const isOffline = statusPill.tone === 'offline';
    const isProcessing = statusPill.tone === 'processing';
    const hasConfirm = Boolean(statusPill.pendingConfirmCalls?.length);
    const isClarifyConfirm = statusPill.confirmKind === 'clarify';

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
      <View style={styles.pttHudWrap} pointerEvents="box-none">
        <View style={[styles.pttHudCard, { backgroundColor: bgColor, borderColor }]}>
          <View style={styles.pillBodyRow}>
            {isProcessing ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : null}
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
      </View>
    );
  }

  return null;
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
  pttHudCard: {
    width: '100%',
    maxWidth: 370,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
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
