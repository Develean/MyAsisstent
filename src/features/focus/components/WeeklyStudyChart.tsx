import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';

const DAY_LABELS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

interface WeeklyStudyChartProps {
  dailyFocusMinutes: Record<string, number>;
}

const formatDateISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Wide Rounded-Rectangle Bar Chart matching the finalized design:
 * - Header: "Waktu belajar" + real week-over-week delta ("+X menit dari pekan lalu") + "Pekan ini" pill
 * - 6 wide rounded-rectangle bars with numeric minute labels ("45m", etc.) perched above EVERY bar
 * - Tap any bar to focus/inspect that day; peak/active day highlighted in vibrant azure above a horizontal baseline
 */
export const WeeklyStudyChart: React.FC<WeeklyStudyChartProps> = ({ dailyFocusMinutes }) => {
  const theme = useAppTheme();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const { bars, totalThisWeek, deltaFromLastWeek, maxMinutes } = useMemo(() => {
    const today = new Date();
    const todayISO = formatDateISO(today);
    const items: Array<{ key: string; day: string; mins: number; isToday: boolean }> = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const iso = formatDateISO(d);
      items.push({
        key: iso,
        day: DAY_LABELS_SHORT[d.getDay()],
        mins: dailyFocusMinutes[iso] || 0,
        isToday: iso === todayISO,
      });
    }

    let prevWeekTotal = 0;
    for (let offset = 11; offset >= 6; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      prevWeekTotal += dailyFocusMinutes[formatDateISO(d)] || 0;
    }

    const curTotal = items.reduce((acc, it) => acc + it.mins, 0);
    const highest = Math.max(60, ...items.map((it) => it.mins));
    return {
      bars: items,
      totalThisWeek: curTotal,
      deltaFromLastWeek: curTotal - prevWeekTotal,
      maxMinutes: highest,
    };
  }, [dailyFocusMinutes]);

  const peakMins = Math.max(...bars.map((b) => b.mins));
  const selectedBar = selectedKey ? bars.find((b) => b.key === selectedKey) || null : null;

  const subtitleText = selectedBar
    ? `${selectedBar.day}: ${selectedBar.mins} menit fokus`
    : totalThisWeek === 0 && deltaFromLastWeek === 0
      ? 'Selesaikan sesi fokus untuk mencatat grafik pekan ini'
      : deltaFromLastWeek >= 0
        ? `+${deltaFromLastWeek} menit dari pekan lalu`
        : `${deltaFromLastWeek} menit dari pekan lalu`;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>Waktu belajar</Text>
          <Text style={[styles.subtitle, { color: theme.textSub }]}>{subtitleText}</Text>
        </View>
        <View style={[styles.badgePill, { backgroundColor: theme.accentSoft }]}>
          <Text style={[styles.badgeText, { color: theme.accentSoftText }]}>Pekan ini</Text>
        </View>
      </View>

      <View style={[styles.chartPlot, { borderBottomColor: theme.borderStrong }]}>
        {bars.map((b) => {
          const isHighlight = selectedKey
            ? b.key === selectedKey
            : peakMins > 0
              ? b.mins === peakMins
              : b.isToday;
          const barHeight =
            b.mins > 0
              ? Math.max(18, Math.round((b.mins / maxMinutes) * 74))
              : 10;

          return (
            <TouchableOpacity
              key={b.key}
              style={styles.barCol}
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('selection');
                setSelectedKey((prev) => (prev === b.key ? null : b.key));
              }}
            >
              <Text
                style={[
                  styles.barValue,
                  {
                    color: isHighlight ? theme.barPeak : theme.textSub,
                    fontWeight: isHighlight ? '700' : '500',
                  },
                ]}
              >
                {b.mins}m
              </Text>
              <View
                style={[
                  styles.barRect,
                  {
                    height: barHeight,
                    backgroundColor: isHighlight ? theme.barPeak : theme.barMuted,
                    opacity: b.mins > 0 || isHighlight ? 1 : 0.45,
                  },
                ]}
              />
              <Text
                style={[
                  styles.barDay,
                  {
                    color: isHighlight ? theme.barPeak : theme.textSub,
                    fontWeight: isHighlight ? '700' : '500',
                  },
                ]}
              >
                {b.day}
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
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  badgePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  chartPlot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 114,
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    height: '100%',
  },
  barValue: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  barRect: {
    width: '78%',
    maxWidth: 34,
    borderRadius: 9,
  },
  barDay: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
});
