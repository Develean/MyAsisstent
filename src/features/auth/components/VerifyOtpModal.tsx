import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MailCheck, AlertCircle, ArrowRight, RefreshCw, X } from 'lucide-react-native';
import { SupabaseAuthService } from '../services/supabaseAuth';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface VerifyOtpModalProps {
  visible: boolean;
  email: string;
  onSuccess: (verifiedEmail: string) => void;
  onContinueLocal?: () => void;
  onDismiss: () => void;
}

export const VerifyOtpModal: React.FC<VerifyOtpModalProps> = ({
  visible,
  email,
  onSuccess,
  onContinueLocal,
  onDismiss,
}) => {
  const theme = useAppTheme();
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(60);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  const inputRefs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([]);

  // Reset states when modal appears
  useEffect(() => {
    if (visible) {
      setDigits(['', '', '', '', '', '']);
      setError(null);
      setCountdown(60);
      setResendSuccess(false);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 250);
    }
  }, [visible]);

  // Resend countdown timer
  useEffect(() => {
    if (!visible || countdown <= 0) return;
    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, countdown]);

  const handleDigitChange = (text: string, index: number) => {
    setError(null);

    // Support paste of entire 6-digit code
    if (text.length > 1) {
      const sanitized = text.replace(/[^0-9]/g, '').slice(0, 6);
      if (sanitized.length > 0) {
        const newDigits = [...digits];
        for (let i = 0; i < 6; i++) {
          newDigits[i] = sanitized[i] || '';
        }
        setDigits(newDigits);
        const nextFocus = Math.min(sanitized.length, 5);
        inputRefs.current[nextFocus]?.focus();
        return;
      }
    }

    const cleanChar = text.replace(/[^0-9]/g, '');
    const newDigits = [...digits];
    newDigits[index] = cleanChar;
    setDigits(newDigits);

    if (cleanChar && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        const newDigits = [...digits];
        newDigits[index - 1] = '';
        setDigits(newDigits);
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handleVerify = useCallback(async () => {
    const otpCode = digits.join('');
    if (otpCode.length < 6) {
      setError('Masukkan seluruh 6 digit kode verifikasi.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await SupabaseAuthService.verifyEmailOtp(email, otpCode);
      if (result.ok) {
        onSuccess(email);
      } else {
        setError(result.error || 'Kode verifikasi tidak valid atau sudah kadaluarsa.');
      }
    } catch {
      setError('Terjadi kendala saat memverifikasi kode. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  }, [digits, email, onSuccess]);

  const handleResend = async () => {
    if (countdown > 0 || isResending) return;
    setIsResending(true);
    setError(null);
    setResendSuccess(false);

    try {
      const res = await SupabaseAuthService.resendOtp(email);
      if (res.ok) {
        setResendSuccess(true);
        setCountdown(60);
      } else {
        setError(res.error || 'Gagal mengirim ulang kode OTP.');
      }
    } catch {
      setError('Terjadi kesalahan saat meminta kode baru.');
    } finally {
      setIsResending(false);
    }
  };

  if (!visible) return null;

  const isComplete = digits.every((d) => d.length === 1);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {/* Close Button */}
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.surfaceAlt }]}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Tutup dialog verifikasi"
            >
              <X size={18} color={theme.textSub} />
            </TouchableOpacity>

            {/* Header */}
            <View style={styles.header}>
              <View style={[styles.iconCircle, { backgroundColor: theme.accentSoft, borderColor: theme.borderActive }]}>
                <MailCheck size={26} color={theme.accent} />
              </View>
              <Text style={[styles.title, { color: theme.text }]}>Verifikasi Email Siswa</Text>
              <Text style={[styles.subtitle, { color: theme.textSub }]}>
                Kode OTP 6 digit telah dikirimkan ke:{'\n'}
                <Text style={[styles.emailHighlight, { color: theme.text }]}>{email}</Text>
              </Text>
            </View>

            {/* Error Banner */}
            {error && (
              <View style={[styles.errorBox, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]} accessibilityRole="alert">
                <AlertCircle size={15} color={theme.dangerText} style={{ marginRight: 6 }} />
                <Text style={[styles.errorText, { color: theme.dangerText }]}>{error}</Text>
              </View>
            )}

            {/* Resend Success Note */}
            {resendSuccess && !error && (
              <View style={[styles.successBox, { backgroundColor: theme.doneBg, borderColor: theme.border }]}>
                <Text style={[styles.successText, { color: theme.doneText }]}>Kode baru telah dikirimkan ke email Anda.</Text>
              </View>
            )}

            {/* 6 Digit Input Cells */}
            <View style={styles.otpRow}>
              {digits.map((digit, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.otpBox,
                    { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
                    Boolean(digit) && { borderColor: theme.accent, backgroundColor: theme.surface },
                    error ? { borderColor: theme.dangerText, backgroundColor: theme.dangerBg } : null,
                  ]}
                >
                  <TextInput
                    ref={(ref) => {
                      inputRefs.current[idx] = ref;
                    }}
                    style={[styles.otpInput, { color: theme.text }]}
                    value={digit}
                    onChangeText={(val) => handleDigitChange(val, idx)}
                    onKeyPress={(e) => handleKeyPress(e, idx)}
                    keyboardType="number-pad"
                    maxLength={1}
                    selectTextOnFocus
                    editable={!isLoading}
                    accessibilityLabel={`Digit ke ${idx + 1}`}
                  />
                </View>
              ))}
            </View>

            {/* Resend Action */}
            <View style={styles.resendContainer}>
              {countdown > 0 ? (
                <Text style={[styles.resendCountdownText, { color: theme.textMuted }]}>
                  Kirim ulang kode dalam <Text style={{ fontWeight: '700', color: theme.textSub }}>{countdown}s</Text>
                </Text>
              ) : (
                <TouchableOpacity
                  onPress={handleResend}
                  disabled={isResending}
                  style={styles.resendButton}
                  accessibilityRole="button"
                  accessibilityLabel="Kirim ulang kode verifikasi"
                >
                  {isResending ? (
                    <ActivityIndicator size="small" color={theme.accent} />
                  ) : (
                    <>
                      <RefreshCw size={13} color={theme.accent} style={{ marginRight: 4 }} />
                      <Text style={[styles.resendButtonText, { color: theme.accent }]}>Kirim Ulang Kode</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {/* Submit CTA */}
            <TouchableOpacity
              style={[
                styles.submitButton,
                { backgroundColor: theme.accentSolid },
                (!isComplete || isLoading) && styles.submitButtonDisabled,
              ]}
              onPress={handleVerify}
              disabled={!isComplete || isLoading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Verifikasi dan masuk"
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <View style={styles.submitContent}>
                  <Text style={styles.submitButtonText}>Verifikasi &amp; Masuk</Text>
                  <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                </View>
              )}
            </TouchableOpacity>

            {/* Fallback: Continue with Local Offline Registration if OTP email didn't arrive */}
            {onContinueLocal ? (
              <TouchableOpacity
                style={[styles.localFallbackBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.borderStrong }]}
                onPress={onContinueLocal}
                disabled={isLoading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Lewati OTP dan daftar akun lokal"
              >
                <Text style={[styles.localFallbackText, { color: theme.text }]}>
                  Belum menerima kode? Lanjutkan Daftar Lokal
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Switch / Change Email */}
            <TouchableOpacity
              style={styles.cancelLink}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Ubah alamat email"
            >
              <Text style={[styles.cancelLinkText, { color: theme.textSub }]}>Ganti Alamat Email</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  keyboardView: {
    width: '100%',
    maxWidth: 380,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 18,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F1B33',
    letterSpacing: -0.3,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  emailHighlight: {
    fontWeight: '700',
    color: '#0F1B33',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    lineHeight: 16,
  },
  successBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  successText: {
    fontSize: 12,
    color: '#047857',
    fontWeight: '600',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 50,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpBoxFilled: {
    borderColor: '#2563EB',
    backgroundColor: '#FFFFFF',
  },
  otpBoxError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  otpInput: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F1B33',
    textAlign: 'center',
    width: '100%',
    height: '100%',
  },
  resendContainer: {
    alignItems: 'center',
    marginBottom: 18,
  },
  resendCountdownText: {
    fontSize: 12,
    color: '#64748B',
  },
  resendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  resendButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  submitButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  localFallbackBtn: {
    marginTop: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  localFallbackText: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  cancelLink: {
    alignItems: 'center',
    marginTop: 12,
    paddingVertical: 4,
  },
  cancelLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
});

