import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ShieldAlert, ChevronRight } from 'lucide-react-native';

interface SecureCredentialsBannerProps {
  onPress: () => void;
}

export const SecureCredentialsBanner: React.FC<SecureCredentialsBannerProps> = ({ onPress }) => {
  return (
    <TouchableOpacity
      style={styles.bannerContainer}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Lengkapi email dan kata sandi akun"
      accessibilityHint="Membuka dialog untuk mengatur email dan kata sandi pengaman akun"
    >
      <View style={styles.iconCircle}>
        <ShieldAlert size={22} color="#D97706" />
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>Amankan Akun Siswa</Text>
        <Text style={styles.description}>
          Lengkapi email & kata sandi agar data belajarmu tidak terkunci saat keluar.
        </Text>
      </View>

      <View style={styles.actionPill}>
        <Text style={styles.actionText}>Atur</Text>
        <ChevronRight size={14} color="#FFFFFF" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 2,
  },
  description: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 16,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D97706',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    marginRight: 2,
  },
});

