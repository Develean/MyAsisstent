import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { BookOpen, Plus, Radio } from 'lucide-react-native';
import { ScheduleWithSubject } from '../scheduleSlice';

export const getSubjectPalette = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('mate') || n.includes('fisi')) return { bg: '#DBEAFE', text: '#1D4ED8' };
  if (n.includes('bio') || n.includes('geo')) return { bg: '#E0F2F1', text: '#115E59' };
  if (n.includes('sej') || n.includes('ingg') || n.includes('sosio')) return { bg: '#EDE9FE', text: '#5B21B6' };
  if (n.includes('kimi') || n.includes('seni') || n.includes('eko')) return { bg: '#FEF3C7', text: '#D97706' };
  if (n.includes('indo') || n.includes('pjok') || n.includes('or')) return { bg: '#DCFCE7', text: '#15803D' };
  return { bg: '#DBEAFE', text: '#2563EB' };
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
  currentTime: string; // HH:mm format
  isManualInputEnabled?: boolean;
  onSelectSchedule: (schedule: ScheduleWithSubject) => void;
  onOpenAddOptions: () => void;
}

export const ScheduleTimetableList: React.FC<ScheduleTimetableListProps> = ({
  schedules,
  activeDayName,
  isToday,
  currentTime,
  isManualInputEnabled = false,
  onSelectSchedule,
  onOpenAddOptions,
}) => {
  const currentMinutes = parseTimeToMinutes(currentTime);

  return (
    <>
      <View style={styles.timetableContainer}>
        {schedules.length > 0 ? (
          schedules.map((sch, index) => {
            const isLast = index === schedules.length - 1;
            const palette = getSubjectPalette(sch.subject?.name || 'Mata Pelajaran');
            const initial =
              sch.subject?.initial || sch.subject?.name?.charAt(0)?.toUpperCase() || 'M';

            const startMins = parseTimeToMinutes(sch.startTime);
            const endMins = parseTimeToMinutes(sch.endTime || '09:00');
            const isOngoing = isToday && currentMinutes >= startMins && currentMinutes < endMins;
            const isUpcoming =
              isToday &&
              currentMinutes < startMins &&
              startMins - currentMinutes <= 60;
            const isPassed = isToday && currentMinutes >= endMins;

            return (
              <TouchableOpacity
                key={sch.id}
                style={[
                  styles.timetablerow,
                  isOngoing && styles.timetablerowOngoing,
                  isLast && styles.timetablerowLast,
                ]}
                onPress={() => onSelectSchedule(sch)}
                activeOpacity={0.7}
              >
                <View style={[styles.subjectInitialBox, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.subjectInitialText, { color: palette.text }]}>
                    {initial}
                  </Text>
                </View>

                <View style={styles.subjectMiddleBox}>
                  <View style={styles.subjectTitleRow}>
                    <Text
                      style={[
                        styles.subjectNameText,
                        isPassed && styles.subjectNamePassed,
                      ]}
                      numberOfLines={1}
                    >
                      {sch.subject?.name || 'Mata Pelajaran'}
                    </Text>
                    {isOngoing && (
                      <View style={styles.liveBadge}>
                        <View style={styles.livePulseDot} />
                        <Text style={styles.liveBadgeText}>Sedang Berlangsung</Text>
                      </View>
                    )}
                    {isUpcoming && (
                      <View style={styles.upcomingBadge}>
                        <Text style={styles.upcomingBadgeText}>
                          Mulai {startMins - currentMinutes} mnt lagi
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.subjectRoomText} numberOfLines={1}>
                    {sch.subject?.room || 'Ruang Kelas'}
                  </Text>
                </View>

                <View style={styles.timeBox}>
                  <Text
                    style={[
                      styles.subjectTimeText,
                      isOngoing && styles.subjectTimeOngoing,
                    ]}
                  >
                    {sch.startTime} - {sch.endTime || '09:00'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        ) : (
          <View style={styles.compactEmptyScheduleBox}>
            <View style={styles.emptyIconCircle}>
              <BookOpen size={20} color="#2563EB" />
            </View>
            <Text style={styles.emptyTitle}>
              Belum ada jadwal di hari {activeDayName}
            </Text>
            <Text style={styles.emptySubtitle}>
              {isManualInputEnabled
                ? `Atur mata pelajaran untuk hari ${activeDayName} agar jadwal kelasmu tertata rapi.`
                : `Tahan ikon mikrofon di tengah dan ucapkan "Set jadwal ..." untuk mengatur hari ${activeDayName}.`}
            </Text>
            {isManualInputEnabled ? (
              <TouchableOpacity
                style={styles.emptyPrimaryCtaBtn}
                onPress={onOpenAddOptions}
                activeOpacity={0.85}
              >
                <Plus size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.emptyPrimaryCtaBtnText}>Tambah Mapel atau Ujian</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>

      {/* When schedules already exist and Offline Mode is active, show secondary manual add button */}
      {schedules.length > 0 && isManualInputEnabled && (
        <TouchableOpacity
          style={styles.addMapelUjianBtn}
          onPress={onOpenAddOptions}
          activeOpacity={0.85}
        >
          <Plus size={15} color="#2563EB" style={{ marginRight: 6 }} />
          <Text style={styles.addMapelUjianBtnText}>Tambah Mapel atau Ujian</Text>
        </TouchableOpacity>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  timetableContainer: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#0F1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
  },
  timetablerow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1F7',
  },
  timetablerowOngoing: {
    backgroundColor: '#F0FDF4',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderBottomColor: '#DCFCE7',
  },
  timetablerowLast: {
    borderBottomWidth: 0,
  },
  subjectInitialBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectInitialText: {
    fontWeight: '800',
    fontSize: 16,
  },
  subjectMiddleBox: {
    flex: 1,
  },
  subjectTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  subjectNameText: {
    fontWeight: '800',
    fontSize: 15,
    color: '#0F1B33',
  },
  subjectNamePassed: {
    color: '#64748B',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  upcomingBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  upcomingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
  },
  subjectRoomText: {
    fontSize: 12,
    color: '#4A5670',
    fontWeight: '600',
    marginTop: 2,
  },
  timeBox: {
    alignItems: 'flex-end',
  },
  subjectTimeText: {
    fontSize: 12,
    color: '#4A5670',
    fontWeight: '700',
  },
  subjectTimeOngoing: {
    color: '#15803D',
  },
  compactEmptyScheduleBox: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F1B33',
    textAlign: 'center',
    marginBottom: 2,
  },
  emptySubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  emptyPrimaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  emptyPrimaryCtaBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  addMapelUjianBtn: {
    marginTop: 12,
    width: '100%',
    height: 48,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMapelUjianBtnText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 15,
  },
});
