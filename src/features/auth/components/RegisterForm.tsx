import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  ArrowRight,
} from 'lucide-react-native';
import {
  validateName,
  validateEmail,
  validateRegisterPassword,
  validateConfirmPassword,
} from '../../../shared/utils/authValidation';
import { GoogleAuthButton } from './GoogleAuthButton';
import { useAppTheme } from '../../../shared/theme/appTheme';

interface RegisterFormProps {
  onSubmit: (name: string, email: string, pass: string) => Promise<{ ok: boolean; error?: string }>;
  onSwitchToLogin: () => void;
  onGooglePress?: () => void;
  googleLoading?: boolean;
  googleError?: string | null;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({
  onSubmit,
  onSwitchToLogin,
  onGooglePress,
  googleLoading = false,
  googleError = null,
}) => {
  const theme = useAppTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Field interaction states
  const [nameTouched, setNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Focus states
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | 'confirm' | null>(null);

  const nameRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Validation results
  const nameValidation = validateName(name);
  const emailValidation = validateEmail(email);
  const passwordValidation = validateRegisterPassword(password);
  const confirmValidation = validateConfirmPassword(password, confirmPassword);

  const nameError = nameTouched && !nameValidation.isValid ? nameValidation.message : null;
  const emailError = emailTouched && !emailValidation.isValid ? emailValidation.message : null;
  const passwordError = passwordTouched && !passwordValidation.isValid ? passwordValidation.message : null;
  const confirmError = confirmTouched && !confirmValidation.isValid ? confirmValidation.message : null;

  // Real-time password match success indicator
  const isPasswordMatch =
    confirmPassword.length > 0 &&
    password.length >= 8 &&
    confirmPassword === password;

  const isFormValid =
    nameValidation.isValid &&
    emailValidation.isValid &&
    passwordValidation.isValid &&
    confirmValidation.isValid;

  const handleSubmit = useCallback(async () => {
    if (isLoading) return;

    setGeneralError(null);
    setNameTouched(true);
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmTouched(true);

    if (!nameValidation.isValid) {
      nameRef.current?.focus();
      return;
    }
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

    const currentName = name;
    const currentEmail = email;
    const currentPass = password;

    // Zero password retention: reset local passwords immediately
    setPassword('');
    setConfirmPassword('');

    setIsLoading(true);
    try {
      const result = await onSubmit(currentName, currentEmail, currentPass);
      if (!result.ok && result.error) {
        setGeneralError(result.error);
        if (result.error.toLowerCase().includes('email')) {
          emailRef.current?.focus();
        } else {
          passwordRef.current?.focus();
        }
      }
    } catch {
      setGeneralError('Terjadi kendala pada sistem lokal. Silakan coba beberapa saat lagi.');
    } finally {
      setIsLoading(false);
    }
  }, [
    name,
    email,
    password,
    nameValidation.isValid,
    emailValidation.isValid,
    passwordValidation.isValid,
    confirmValidation.isValid,
    isLoading,
    onSubmit,
  ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, shadowColor: theme.shadowColor }]}>
      {/* Header Form */}
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Buat Akun Baru</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textSub }]}>
          Daftarkan akun siswa untuk mengamankan data jadwal dan tugas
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

      {/* 1. Field Nama Lengkap */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>NAMA LENGKAP</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'name' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(nameError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            isLoading && styles.inputWrapperDisabled,
          ]}
        >
          <User
            size={18}
            color={nameError ? theme.dangerText : focusedField === 'name' ? theme.accent : theme.textMuted}
            style={styles.leadingIcon}
          />
          <TextInput
            ref={nameRef}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (generalError) setGeneralError(null);
            }}
            onFocus={() => setFocusedField('name')}
            onBlur={() => {
              setFocusedField(null);
              setNameTouched(true);
            }}
            placeholder="Nama lengkap atau panggilan"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            maxLength={60}
            editable={!isLoading}
            style={[styles.textInput, { color: theme.text }]}
          />
        </View>
        {nameError ? (
          <View style={styles.errorRow}>
            <AlertCircle size={12} color={theme.dangerText} style={{ marginRight: 4 }} />
            <Text style={[styles.errorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
              {nameError}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 2. Field Email */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>EMAIL</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'email' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(emailError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            isLoading && styles.inputWrapperDisabled,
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
            editable={!isLoading}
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

      {/* 3. Field Kata Sandi */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>KATA SANDI</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'password' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(passwordError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            isLoading && styles.inputWrapperDisabled,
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
            placeholder="Minimal 8 karakter"
            placeholderTextColor={theme.textMuted}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            maxLength={128}
            editable={!isLoading}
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

      {/* 4. Field Konfirmasi Kata Sandi */}
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: theme.textSub }]}>KONFIRMASI KATA SANDI</Text>
        <View
          style={[
            styles.inputWrapper,
            { backgroundColor: theme.inputBg, borderColor: theme.borderStrong },
            focusedField === 'confirm' && { backgroundColor: theme.surface, borderColor: theme.accent, borderWidth: 1.5 },
            Boolean(confirmError) && { backgroundColor: theme.dangerBg, borderColor: theme.dangerText, borderWidth: 1.5 },
            isLoading && styles.inputWrapperDisabled,
          ]}
        >
          <Lock
            size={18}
            color={
              confirmError
                ? theme.dangerText
                : isPasswordMatch
                ? theme.doneText
                : focusedField === 'confirm'
                ? theme.accent
                : theme.textMuted
            }
            style={styles.leadingIcon}
          />
          <TextInput
            ref={confirmRef}
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              if (generalError) setGeneralError(null);
            }}
            onFocus={() => setFocusedField('confirm')}
            onBlur={() => {
              setFocusedField(null);
              setConfirmTouched(true);
            }}
            placeholder="Ulangi kata sandi"
            placeholderTextColor={theme.textMuted}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            maxLength={128}
            editable={!isLoading}
            style={[styles.textInput, { color: theme.text }]}
          />
          <TouchableOpacity
            onPress={() => setShowConfirmPassword((prev) => !prev)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={showConfirmPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            style={styles.eyeButton}
          >
            {showConfirmPassword ? <EyeOff size={18} color={theme.textSub} /> : <Eye size={18} color={theme.textSub} />}
          </TouchableOpacity>
        </View>

        {/* Live Matching Success Label */}
        {isPasswordMatch ? (
          <View style={styles.successRow}>
            <Check size={12} color={theme.doneText} style={{ marginRight: 4 }} />
            <Text style={[styles.successText, { color: theme.doneText }]} accessibilityLiveRegion="polite">
              Kata sandi cocok
            </Text>
          </View>
        ) : confirmError ? (
          <View style={styles.errorRow}>
            <AlertCircle size={12} color={theme.dangerText} style={{ marginRight: 4 }} />
            <Text style={[styles.errorText, { color: theme.dangerText }]} accessibilityLiveRegion="polite">
              {confirmError}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 5. Tombol Submit CTA */}
      <TouchableOpacity
        onPress={handleSubmit}
        disabled={isLoading || googleLoading}
        style={[
          styles.submitButton,
          { backgroundColor: theme.accentSolid },
          (isLoading || googleLoading) && styles.submitButtonDisabled,
        ]}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Buat Akun Baru"
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <View style={styles.submitButtonContent}>
            <Text style={styles.submitButtonText}>Daftar Akun Siswa</Text>
            <ArrowRight size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
          </View>
        )}
      </TouchableOpacity>

      {/* 6. Divider & Tombol Google di bawah Form Buat Akun */}
      {onGooglePress ? (
        <View style={styles.googleBlock}>
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.borderStrong }]} />
            <Text style={[styles.dividerText, { color: theme.textMuted }]}>atau</Text>
            <View style={[styles.dividerLine, { backgroundColor: theme.borderStrong }]} />
          </View>

          <GoogleAuthButton
            mode="register"
            loading={googleLoading}
            disabled={isLoading}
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

      {/* 7. Switcher ke Tab Masuk */}
      <View style={styles.switchRow}>
        <Text style={[styles.switchPromptText, { color: theme.textSub }]}>Sudah punya akun?</Text>
        <TouchableOpacity
          onPress={onSwitchToLogin}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Buka halaman masuk ke akun"
        >
          <Text style={[styles.switchActionText, { color: theme.accent }]}>Masuk di sini</Text>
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
  inputGroup: {
    marginBottom: 12,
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
  successRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  successText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
    lineHeight: 16,
  },
  submitButton: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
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
    marginTop: 14,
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
