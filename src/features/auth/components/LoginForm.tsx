import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react-native';
import { validateEmail, validateLoginPassword } from '../../../shared/utils/authValidation';
import { GoogleAuthButton } from './GoogleAuthButton';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface LoginFormProps {
  onSubmit: (email: string, pass: string) => Promise<{ ok: boolean; error?: string }>;
  onSwitchToRegister: () => void;
  lockoutSecondsLeft?: number;
  onGooglePress?: () => void;
  googleLoading?: boolean;
  googleError?: string | null;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSubmit,
  onSwitchToRegister,
  lockoutSecondsLeft = 0,
  onGooglePress,
  googleLoading = false,
  googleError = null,
}) => {
  const theme = useAppTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Field interaction states
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Focus states
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Live validation calculations
  const emailValidation = validateEmail(email, { checkDisposable: false });
  const passwordValidation = validateLoginPassword(password);

  const emailError = emailTouched && !emailValidation.isValid ? emailValidation.message : null;
  const passwordError = passwordTouched && !passwordValidation.isValid ? passwordValidation.message : null;

  const isFormValid = emailValidation.isValid && passwordValidation.isValid;
  const isLocked = lockoutSecondsLeft > 0;

  const handleSubmit = useCallback(async () => {
    if (isLocked || isLoading) return;

    setGeneralError(null);
    setEmailTouched(true);
    setPasswordTouched(true);

    if (!emailValidation.isValid) {
      emailRef.current?.focus();
      return;
    }
    if (!passwordValidation.isValid) {
      passwordRef.current?.focus();
      return;
    }

    const currentEmail = email;
    const currentPass = password;

    // Zero password retention: reset local password state immediately
    setPassword('');

    setIsLoading(true);
    try {
      const result = await onSubmit(currentEmail, currentPass);
      if (!result.ok && result.error) {
        setGeneralError(result.error);
        passwordRef.current?.focus();
      }
    } catch {
      setGeneralError('Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.');
    } finally {
      setIsLoading(false);
    }
  }, [email, password, emailValidation.isValid, passwordValidation.isValid, isLocked, isLoading, onSubmit]);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
      {/* Header Form */}
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Masuk ke Akun</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textSub }]}>
          Masukkan email dan kata sandi yang telah didaftarkan
        </Text>
      </View>

      {/* General / Auth Error Banner */}
      {generalError ? (
        <View style={[styles.generalErrorBox, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
          <AlertCircle size={15} color={theme.dangerText} style={{ marginRight: 6 }} />
          <Text style={[styles.generalErrorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
            {generalError}
          </Text>
        </View>
      ) : null}

      {/* Lockout Banner */}
      {isLocked ? (
        <View style={[styles.lockoutBox, { backgroundColor: theme.warnBg, borderColor: theme.border }]}>
          <AlertCircle size={15} color={theme.warnText} style={{ marginRight: 6 }} />
          <Text style={[styles.lockoutText, { color: theme.warnText }]} accessibilityLiveRegion="polite">
            Terlalu banyak percobaan gagal. Silakan tunggu {lockoutSecondsLeft} detik sebelum mencoba lagi.
          </Text>
        </View>
      ) : null}

      {/* 1. Field Email */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>EMAIL</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'email' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(emailError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            (isLocked || isLoading) && styles.inputWrapperDisabled,
          ]}
        >
          <Mail
            size={18}
            color={emailError ? theme.dangerText : focusedField === 'email' ? theme.accent : theme.textMuted}
            style={styles.leadingIcon}
          />
          <TextInput
            ref={emailRef}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (generalError) setGeneralError(null);
            }}
            onFocus={() => setFocusedField('email')}
            onBlur={() => {
              setFocusedField(null);
              setEmailTouched(true);
            }}
            placeholder="contoh: siswa@sekolah.com"
            placeholderTextColor={theme.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            maxLength={254}
            editable={!isLocked && !isLoading}
            style={[styles.textInput, { color: theme.text }]}
          />
        </View>
        {emailError ? (
          <View style={styles.errorRow}>
            <AlertCircle size={12} color={theme.dangerText} style={{ marginRight: 4 }} />
            <Text style={[styles.errorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
              {emailError}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 2. Field Kata Sandi */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>KATA SANDI</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'password' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(passwordError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            (isLocked || isLoading) && styles.inputWrapperDisabled,
          ]}
        >
          <Lock
            size={18}
            color={passwordError ? theme.dangerText : focusedField === 'password' ? theme.accent : theme.textMuted}
            style={styles.leadingIcon}
          />
          <TextInput
            ref={passwordRef}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (generalError) setGeneralError(null);
            }}
            onFocus={() => setFocusedField('password')}
            onBlur={() => {
              setFocusedField(null);
              setPasswordTouched(true);
            }}
            placeholder="Masukkan kata sandi akunmu"
            placeholderTextColor={theme.textMuted}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            maxLength={128}
            editable={!isLocked && !isLoading}
            style={[styles.textInput, { color: theme.text }]}
          />
          <TouchableOpacity
            onPress={() => setShowPassword((prev) => !prev)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            style={styles.eyeButton}
          >
            {showPassword ? <EyeOff size={18} color={theme.textSub} /> : <Eye size={18} color={theme.textSub} />}
          </TouchableOpacity>
        </View>
        {passwordError ? (
          <View style={styles.errorRow}>
            <AlertCircle size={12} color={theme.dangerText} style={{ marginRight: 4 }} />
            <Text style={[styles.errorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
              {passwordError}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 3. Tombol Submit CTA */}
      <TouchableOpacity
        onPress={handleSubmit}
        disabled={isLocked || isLoading || googleLoading}
        style={[
          styles.submitButton,
          { backgroundColor: theme.accentSolid },
          (!isFormValid && (emailTouched || passwordTouched)) && styles.submitButtonInvalid,
          (isLocked || isLoading || googleLoading) && styles.submitButtonDisabled,
        ]}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Masuk ke Akun"
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <View style={styles.submitButtonContent}>
            <Text style={styles.submitButtonText}>
              {isLocked ? `Terkunci (${lockoutSecondsLeft}s)` : 'Masuk ke Akun'}
            </Text>
            <ArrowRight size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
          </View>
        )}
      </TouchableOpacity>

      {/* 4. Divider & Tombol Google di bawah Form Masuk */}
      {onGooglePress ? (
        <View style={styles.googleBlock}>
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.borderStrong }]} />
            <Text style={[styles.dividerText, { color: theme.textMuted }]}>atau</Text>
            <View style={[styles.dividerLine, { backgroundColor: theme.borderStrong }]} />
          </View>

          <GoogleAuthButton
            mode="login"
            loading={googleLoading}
            disabled={isLocked || isLoading}
            onPress={onGooglePress}
          />

          {googleError ? (
            <View style={[styles.googleErrorBox, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
              <AlertCircle size={15} color={theme.dangerText} style={{ marginRight: 6 }} />
              <Text style={[styles.generalErrorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
                {googleError}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 5. Switcher ke Tab Daftar */}
      <View style={styles.switchRow}>
        <Text style={[styles.switchPromptText, { color: theme.textSub }]}>Belum punya akun?</Text>
        <TouchableOpacity
          onPress={onSwitchToRegister}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Buka halaman buat akun baru"
        >
          <Text style={[styles.switchActionText, { color: theme.accent }]}>Daftar Akun Baru</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  cardHeader: {
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F1B33',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  generalErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  generalErrorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#DC2626',
    lineHeight: 17,
  },
  lockoutBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  lockoutText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#92400E',
    lineHeight: 17,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4A5670',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  inputWrapperFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2563EB',
    borderWidth: 1.5,
  },
  inputWrapperError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
    borderWidth: 1.5,
  },
  inputWrapperDisabled: {
    opacity: 0.65,
  },
  leadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontWeight: '600',
    color: '#0F1B33',
  },
  eyeButton: {
    padding: 4,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
    lineHeight: 16,
  },
  submitButton: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
  },
  submitButtonInvalid: {
    backgroundColor: '#3B82F6',
  },
  submitButtonDisabled: {
    opacity: 0.65,
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  googleBlock: {
    marginTop: 14,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  googleErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  switchPromptText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  switchActionText: {
    fontSize: 13,
    color: '#2563EB',
    fontWeight: '700',
  },
});
