import React, { useState, useRef, useCallback } from 'react';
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
  ScrollView,
} from 'react-native';
import { ShieldCheck, Mail, Lock, Eye, EyeOff, AlertCircle, Check, X } from 'lucide-react-native';
import { LocalDataRepository } from '../../../db/repository';
import {
  validateEmail,
  validateRegisterPassword,
  validateConfirmPassword,
} from '../../../shared/utils/authValidation';

interface CompleteCredentialsModalProps {
  visible: boolean;
  userId: number;
  onSuccess: () => void;
  onDismiss?: () => void;
  canDismiss?: boolean;
}

export const CompleteCredentialsModal: React.FC<CompleteCredentialsModalProps> = ({
  visible,
  userId,
  onSuccess,
  onDismiss,
  canDismiss = true,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Field touched states
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Focus tracking
  const [focusedField, setFocusedField] = useState<'email' | 'password' | 'confirm' | null>(null);

  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const emailValidation = validateEmail(email);
  const passwordValidation = validateRegisterPassword(password);
  const confirmValidation = validateConfirmPassword(password, confirmPassword);

  const emailError = emailTouched && !emailValidation.isValid ? emailValidation.message : null;
  const passwordError =
    passwordTouched && !passwordValidation.isValid ? passwordValidation.message : null;
  const confirmError =
    confirmTouched && !confirmValidation.isValid ? confirmValidation.message : null;

  const isMatching =
    confirmPassword.length > 0 &&
    password.length > 0 &&
    password === confirmPassword &&
    passwordValidation.isValid;

  const isFormValid =
    emailValidation.isValid && passwordValidation.isValid && confirmValidation.isValid;

  const handleSubmit = useCallback(async () => {
    if (isLoading) return;

    setGeneralError(null);
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmTouched(true);

    if (!emailValidation.isValid) {
      emailRef.current?.focus();
      return;
    }
    if (!passwordValidation.isValid) {
      passwordRef.current?.focus();
      return;
    }
    if (!confirmValidation.isValid) {
      confirmRef.current?.focus();
      return;
    }

    setIsLoading(true);
    try {
      const res = await LocalDataRepository.completeUserCredentials(userId, email, password);
      // Clear password states from memory immediately (Zero Password Retention)
      setPassword('');
      setConfirmPassword('');

      if (res.ok) {
        onSuccess();
      } else {
        setGeneralError(res.error || 'Gagal menyimpan kredensial.');
      }
    } catch {
      setPassword('');
      setConfirmPassword('');
      setGeneralError('Terjadi kesalahan sistem. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  }, [
    isLoading,
    emailValidation.isValid,
    passwordValidation.isValid,
    confirmValidation.isValid,
    userId,
    email,
    password,
    onSuccess,
  ]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (canDismiss && onDismiss) {
          onDismiss();
        }
      }}
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.card}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.iconCircle}>
                  <ShieldCheck size={28} color="#2563EB" />
                </View>
                {canDismiss && onDismiss && (
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={onDismiss}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup dialog"
                  >
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                )}
                <Text style={styles.title}>Lengkapi Kredensial Akun</Text>
                <Text style={styles.subtitle}>
                  Atur email dan kata sandi baru agar data belajarmu tetap aman dan dapat diakses kembali
                  setelah keluar.
                </Text>
              </View>

              {/* General Error Banner */}
              {generalError && (
                <View style={styles.generalErrorBanner} accessibilityRole="alert">
                  <AlertCircle size={18} color="#DC2626" style={styles.errorBannerIcon} />
                  <Text style={styles.generalErrorText}>{generalError}</Text>
                </View>
              )}

              {/* Email Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email Siswa</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'email' && styles.inputFocused,
                    !!emailError && styles.inputError,
                  ]}
                >
                  <Mail
                    size={20}
                    color={
                      emailError
                        ? '#DC2626'
                        : focusedField === 'email'
                        ? '#2563EB'
                        : '#94A3B8'
                    }
                    style={styles.fieldIcon}
                  />
                  <TextInput
                    ref={emailRef}
                    style={styles.input}
                    placeholder="nama@sekolah.com"
                    placeholderTextColor="#94A3B8"
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (generalError) setGeneralError(null);
                    }}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => {
                      setFocusedField(null);
                      setEmailTouched(true);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    maxLength={254}
                    editable={!isLoading}
                    accessibilityLabel={
                      emailError
                        ? `Input email siswa, terdapat kesalahan: ${emailError}`
                        : 'Input email siswa'
                    }
                  />
                </View>
                {emailError && (
                  <View style={styles.inlineErrorRow} accessibilityLiveRegion="polite">
                    <AlertCircle size={14} color="#DC2626" />
                    <Text style={styles.inlineErrorText}>{emailError}</Text>
                  </View>
                )}
              </View>

              {/* Password Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kata Sandi Baru</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'password' && styles.inputFocused,
                    !!passwordError && styles.inputError,
                  ]}
                >
                  <Lock
                    size={20}
                    color={
                      passwordError
                        ? '#DC2626'
                        : focusedField === 'password'
                        ? '#2563EB'
                        : '#94A3B8'
                    }
                    style={styles.fieldIcon}
                  />
                  <TextInput
                    ref={passwordRef}
                    style={styles.input}
                    placeholder="Minimal 8 karakter"
                    placeholderTextColor="#94A3B8"
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (generalError) setGeneralError(null);
                    }}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => {
                      setFocusedField(null);
                      setPasswordTouched(true);
                    }}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="newPassword"
                    autoComplete="password-new"
                    returnKeyType="next"
                    onSubmitEditing={() => confirmRef.current?.focus()}
                    maxLength={128}
                    editable={!isLoading}
                    accessibilityLabel={
                      passwordError
                        ? `Input kata sandi baru, terdapat kesalahan: ${passwordError}`
                        : 'Input kata sandi baru'
                    }
                  />
                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() => setShowPassword((prev) => !prev)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {showPassword ? (
                      <EyeOff size={20} color="#64748B" />
                    ) : (
                      <Eye size={20} color="#64748B" />
                    )}
                  </TouchableOpacity>
                </View>
                {passwordError && (
                  <View style={styles.inlineErrorRow} accessibilityLiveRegion="polite">
                    <AlertCircle size={14} color="#DC2626" />
                    <Text style={styles.inlineErrorText}>{passwordError}</Text>
                  </View>
                )}
              </View>

              {/* Confirm Password Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Konfirmasi Kata Sandi</Text>
                <View
                  style={[
                    styles.inputContainer,
                    focusedField === 'confirm' && styles.inputFocused,
                    !!confirmError && styles.inputError,
                    isMatching && styles.inputSuccess,
                  ]}
                >
                  <Lock
                    size={20}
                    color={
                      confirmError
                        ? '#DC2626'
                        : isMatching
                        ? '#15803D'
                        : focusedField === 'confirm'
                        ? '#2563EB'
                        : '#94A3B8'
                    }
                    style={styles.fieldIcon}
                  />
                  <TextInput
                    ref={confirmRef}
                    style={styles.input}
                    placeholder="Ulangi kata sandi"
                    placeholderTextColor="#94A3B8"
                    value={confirmPassword}
                    onChangeText={(val) => {
                      setConfirmPassword(val);
                      if (generalError) setGeneralError(null);
                    }}
                    onFocus={() => setFocusedField('confirm')}
                    onBlur={() => {
                      setFocusedField(null);
                      setConfirmTouched(true);
                    }}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="newPassword"
                    autoComplete="password-new"
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    maxLength={128}
                    editable={!isLoading}
                    accessibilityLabel={
                      confirmError
                        ? `Input konfirmasi kata sandi, terdapat kesalahan: ${confirmError}`
                        : 'Input konfirmasi kata sandi'
                    }
                  />
                  <TouchableOpacity
                    style={styles.eyeButton}
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi kata sandi'
                        : 'Tampilkan konfirmasi kata sandi'
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={20} color="#64748B" />
                    ) : (
                      <Eye size={20} color="#64748B" />
                    )}
                  </TouchableOpacity>
                </View>
                {confirmError && (
                  <View style={styles.inlineErrorRow} accessibilityLiveRegion="polite">
                    <AlertCircle size={14} color="#DC2626" />
                    <Text style={styles.inlineErrorText}>{confirmError}</Text>
                  </View>
                )}
                {isMatching && !confirmError && (
                  <View style={styles.inlineSuccessRow} accessibilityLiveRegion="polite">
                    <Check size={14} color="#15803D" />
                    <Text style={styles.inlineSuccessText}>Kata sandi cocok.</Text>
                  </View>
                )}
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (!isFormValid || isLoading) && styles.submitButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={!isFormValid || isLoading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Simpan kredensial akun"
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitButtonText}>Simpan Kredensial</Text>
                )}
              </TouchableOpacity>

              {canDismiss && onDismiss && (
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={onDismiss}
                  disabled={isLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Lengkapi nanti"
                >
                  <Text style={styles.cancelButtonText}>Lengkapi Nanti</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  keyboardView: {
    width: '100%',
    maxWidth: 420,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    position: 'relative',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  generalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerIcon: {
    marginRight: 8,
  },
  generalErrorText: {
    flex: 1,
    fontSize: 13,
    color: '#DC2626',
    fontWeight: '500',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputFocused: {
    borderColor: '#2563EB',
    backgroundColor: '#FFFFFF',
  },
  inputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  inputSuccess: {
    borderColor: '#15803D',
  },
  fieldIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    height: '100%',
  },
  eyeButton: {
    padding: 8,
  },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  inlineErrorText: {
    fontSize: 12,
    color: '#DC2626',
    marginLeft: 6,
    fontWeight: '500',
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 4,
  },
  inlineSuccessText: {
    fontSize: 12,
    color: '#15803D',
    marginLeft: 6,
    fontWeight: '500',
  },
  submitButton: {
    height: 50,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelButton: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
});
