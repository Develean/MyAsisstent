import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Sparkles, Globe } from 'lucide-react-native';
import { AiAutonomyMode } from '../../ai/services/autonomousController';
import { getUserTimezone } from '../../../shared/utils/dateTimeUtils';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';

export const AiPreferencesCard: React.FC = () => {
  const theme = useAppTheme();
  const [mode, setMode] = useState<AiAutonomyMode>('Otomatis Penuh');
  const [timezone, setTimezone] = useState(getUserTimezone());

  const modes: AiAutonomyMode[] = ['Mati', 'Minta Konfirmasi', 'Otomatis Penuh'];
  const timezones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Sparkles size={18} color={theme.accent} strokeWidth={1.8} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>Preferensi AI &amp; Zona Waktu</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Tingkat otonomi optimasi jadwal &amp; zona waktu belajar
          </Text>
        </View>
      </View>

      <Text style={[styles.label, { color: theme.textSub }]}>Mode Optimasi AI</Text>
      <View style={styles.modeRow}>
        {modes.map((m) => {
          const isSelected = mode === m;
          return (
            <TouchableOpacity
              key={m}
              style={[
                styles.modePill,
                {
                  backgroundColor: isSelected ? theme.accentSoft : theme.surfaceAlt,
                  borderColor: isSelected ? theme.borderActive : theme.border,
                },
              ]}
              onPress={() => {
                triggerHaptic('selection');
                setMode(m);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: isSelected ? theme.accent : theme.textSub },
                ]}
                numberOfLines={1}
              >
                {m}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.label, { color: theme.textSub, marginTop: 12 }]}>Zona Waktu Belajar</Text>
      <View style={styles.tzRow}>
        {timezones.map((tz) => {
          const isSelected = timezone === tz;
          const label =
            tz === 'Asia/Jakarta'
              ? 'WIB (+7)'
              : tz === 'Asia/Makassar'
                ? 'WITA (+8)'
                : 'WIT (+9)';
          return (
            <TouchableOpacity
              key={tz}
              style={[
                styles.tzPill,
                {
                  backgroundColor: isSelected ? theme.accentSoft : theme.surfaceAlt,
                  borderColor: isSelected ? theme.borderActive : theme.border,
                },
              ]}
              onPress={() => {
                triggerHaptic('selection');
                setTimezone(tz);
              }}
              activeOpacity={0.8}
            >
              <Globe size={12} color={isSelected ? theme.accent : theme.textMuted} />
              <Text
                style={[
                  styles.tzText,
                  { color: isSelected ? theme.accent : theme.textSub },
                ]}
              >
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
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 7,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeText: {
    fontSize: 11,
    fontWeight: '600',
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
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tzText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
