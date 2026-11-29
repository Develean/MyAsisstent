import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Sparkles, Clock, Globe } from 'lucide-react-native';
import { AiAutonomyMode } from '../../ai/services/autonomousController';
import { getUserTimezone } from '../../../shared/utils/dateTimeUtils';

export const AiPreferencesCard: React.FC = () => {
  const [mode, setMode] = useState<AiAutonomyMode>('Otomatis Penuh');
  const [timezone, setTimezone] = useState(getUserTimezone());

  const modes: AiAutonomyMode[] = ['Mati', 'Minta Konfirmasi', 'Otomatis Penuh'];
  const timezones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Sparkles size={20} color="#2563EB" />
        </View>
        <View>
          <Text style={styles.title}>Preferensi AI Asisten</Text>
          <Text style={styles.subtitle}>Atur tingkat otonomi dan zona waktu</Text>
        </View>
      </View>

      <Text style={styles.label}>Mode Optimasi AI:</Text>
      <View style={styles.modeRow}>
        {modes.map((m) => {
          const isSelected = mode === m;
          return (
            <TouchableOpacity
              key={m}
              style={[styles.modePill, isSelected && styles.modePillActive]}
              onPress={() => setMode(m)}
              activeOpacity={0.8}
            >
              <Text style={[styles.modeText, isSelected && styles.modeTextActive]}>
                {m}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.label, { marginTop: 14 }]}>Zona Waktu Belajar:</Text>
      <View style={styles.tzRow}>
        {timezones.map((tz) => {
          const isSelected = timezone === tz;
          const label = tz === 'Asia/Jakarta' ? 'WIB (UTC+7)' : tz === 'Asia/Makassar' ? 'WITA (UTC+8)' : 'WIT (UTC+9)';
          return (
            <TouchableOpacity
              key={tz}
              style={[styles.tzPill, isSelected && styles.tzPillActive]}
              onPress={() => setTimezone(tz)}
              activeOpacity={0.8}
            >
              <Globe size={12} color={isSelected ? '#2563EB' : '#64748B'} />
              <Text style={[styles.tzText, isSelected && styles.tzTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  modeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  modeTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
  tzRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tzPill: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tzPillActive: {
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
  },
  tzText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  tzTextActive: {
    color: '#2563EB',
    fontWeight: '700',
  },
});

