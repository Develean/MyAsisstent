import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BookOpen, Plus } from 'lucide-react-native';
import { ScheduleWithSubject } from '../scheduleSlice';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { TodaySubjectDeck } from '../../home/components/TodaySubjectDeck';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';

export const getSubjectPalette = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('mate') || n.includes('fisi')) return { bg: '#EAF3FF', text: '#1D5FD6' };
  if (n.includes('bio') || n.includes('geo')) return { bg: '#E0F2F1', text: '#115E59' };
  if (n.includes('sej') || n.includes('ingg') || n.includes('sosio')) return { bg: '#EDE9FE', text: '#5B21B6' };
  if (n.includes('kimi') || n.includes('seni') || n.includes('eko')) return { bg: '#FEF3C7', text: '#D97706' };
  if (n.includes('indo') || n.includes('pjok') || n.includes('or')) return { bg: '#DCFCE7', text: '#15803D' };
  return { bg: '#EAF3FF', text: '#2474EB' };
};

const parseTimeToMinutes = (timeStr?: string) => {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};

interface ScheduleTimetableListProps {
  schedules: ScheduleWithSubject[];
  activeDayName: string;
  isToday: boolean;
  currentTime: string; // HH:mm
  isManualInputEnabled?: boolean;
  onSelectSchedule: (schedule: ScheduleWithSubject) => void;
  onOpenAddOptions: () => void;
}

/**
 * Clean State-Differentiated Subject List:
 * - Distinct semantic vector icon per subject (Calculator, Atom, Globe, Flask, etc.)
 * - Room information intentionally hidden on the row; tapping reveals full details in SubjectDetailModal
 */
export const ScheduleTimetableList: React.FC<ScheduleTimetableListProps> = ({
  schedules,
  activeDayName,
  isToday,
  currentTime,
  isManualInputEnabled = true,
  onSelectSchedule,
  onOpenAddOptions,
}) => {
  const theme = useAppTheme();
  const { s, fs } = useScreenLayoutMetrics();
  const currentMinutes = parseTimeToMinutes(currentTime);

  const sorted = [...schedules].sort(
    (a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime)
  );

  if (sorted.length === 0) {
    return (
      <View
        style={[
          styles.emptyCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: s(16),
            padding: s(18),
            gap: s(6),
          },
        ]}
      >
        <View
          style={[
            styles.emptyIconCircle,
            {
              backgroundColor: theme.accentSoft,
              width: s(38),
              height: s(38),
              borderRadius: s(11),
              marginBottom: s(2),
            },
          ]}
        >
          <BookOpen size={s(18)} color={theme.accent} strokeWidth={1.8} />
        </View>
        <Text style={[styles.emptyTitle, { color: theme.text, fontSize: fs(14) }]}>
          Belum ada jadwal di hari {activeDayName}
        </Text>
        <Text
          style={[
            styles.emptySubtitle,
            {
              color: theme.textSub,
              fontSize: fs(12),
              lineHeight: s(17),
              paddingHorizontal: s(10),
            },
          ]}
        >
          Atur mata pelajaran untuk hari {activeDayName} agar jadwal kelasmu tertata rapi.
        </Text>
        {isManualInputEnabled ? (
          <TouchableOpacity
            style={[
              styles.emptyCtaBtn,
              {
                marginTop: s(6),
                gap: s(5),
                paddingHorizontal: s(14),
                paddingVertical: s(8),
                borderRadius: s(10),
              },
            ]}
            onPress={onOpenAddOptions}
            activeOpacity={0.85}
          >
            <Plus size={s(14)} color="#FFFFFF" />
            <Text style={[styles.emptyCtaText, { fontSize: fs(12.5) }]}>
              Tambah jadwal atau ujian
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <TodaySubjectDeck
      schedules={sorted}
      currentMinutes={currentMinutes}
      theme={theme}
      onSelectSchedule={onSelectSchedule}
      isToday={isToday}
      dimCompleted={false}
    />
  );
};

const styles = StyleSheet.create({
  listStack: {
    gap: 8,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subjectName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  statusLabel: {
    fontSize: 11,
  },
  timeRange: {
    fontSize: 11.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 10,
  },
  emptyCtaBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2474EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
