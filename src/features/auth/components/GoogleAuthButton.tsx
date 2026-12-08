import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Cloud } from 'lucide-react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';

interface GoogleAuthButtonProps {
  mode?: 'continue' | 'login' | 'register';
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

const GoogleLogoIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <Path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.24 24 12 24z"
    />
    <Path
      fill="#FBBC05"
      d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.87 0 11.65s.37 4.22 1.01 5.5l3.99-3.14z"
    />
    <Path
      fill="#EA4335"
      d="M12 4.75c1.79 0 3.41.62 4.68 1.82l3.51-3.51C18.07 1.09 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24z"
    />
  </Svg>
);

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  mode = 'continue',
  loading = false,
  disabled = false,
  onPress,
}) => {
  const theme = useAppTheme();
  const { s, fs } = useScreenLayoutMetrics();
  const isRegister = mode === 'register';
  const label =
    mode === 'continue'
      ? 'Lanjutkan dengan Google'
      : isRegister
        ? 'Daftar dengan Google'
        : 'Masuk dengan Google';
  const hintText =
    mode === 'continue'
      ? 'Jadwal, tugas & streak otomatis tersinkron ke Google Drive pribadimu'
      : isRegister
        ? 'Penyimpanan data langsung terhubung ke Google Drive akunmu'
        : 'Otomatis memulihkan jadwal & tugas dari Google Drive akunmu';

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={[
          styles.button,
          {
            height: s(50),
            borderRadius: s(16),
            paddingHorizontal: s(16),
            backgroundColor: theme.surfaceAlt,
            borderColor: theme.borderStrong,
            shadowColor: theme.shadowColor,
            elevation: Platform.OS === 'android' ? 1 : 2,
          },
          (disabled || loading) && styles.buttonDisabled,
        ]}
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {loading ? (
          <View style={[styles.loadingRow, { gap: s(10) }]}>
            <ActivityIndicator size="small" color={theme.accent} />
            <Text style={[styles.loadingText, { color: theme.accent, fontSize: fs(13.5) }]}>
              Menghubungkan akun Google...
            </Text>
          </View>
        ) : (
          <View style={[styles.contentRow, { gap: s(10) }]}>
            <GoogleLogoIcon size={s(20)} />
            <Text style={[styles.buttonText, { color: theme.text, fontSize: fs(15) }]}>
              {label}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <View style={[styles.storageHintRow, { marginTop: s(8), paddingHorizontal: s(8) }]}>
        <Cloud
          size={s(13)}
          color={theme.accent}
          style={{ marginRight: s(5), flexShrink: 0 }}
        />
        <Text
          style={[
            styles.storageHintText,
            { color: theme.textMuted, fontSize: fs(11.5), lineHeight: s(16) },
          ]}
        >
          {hintText}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  button: {
    height: 50,
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F1B33',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#2563EB',
  },
  storageHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  storageHintText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#475569',
    textAlign: 'center',
    flexShrink: 1,
    lineHeight: 16,
    includeFontPadding: false,
  },
});

