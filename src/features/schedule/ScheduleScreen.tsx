import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  AppState,
} from 'react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useAppSelector, useAppDispatch } from '../../store/store';
import { doesScheduleMatchDate } from '../mascot/services/aikoBrain';
import {
  setSelectedDay,
  setSelectedDate,
  ScheduleWithSubject,
  ExamWithSubject,
} from './scheduleSlice';
import { TaskWithSubtasks } from '../tasks/taskSlice';
import { SubjectDetailModal } from './components/SubjectDetailModal';
import { AddExamModal } from './components/AddExamModal';
import { ExamDetailModal } from './components/ExamDetailModal';
import { AddScheduleOptionsModal } from './components/AddScheduleOptionsModal';
import { NotesModal } from '../notes/components/NotesModal';
import { TaskDetailModal } from '../tasks/components/TaskDetailModal';
import { MonthPickerModal, INDONESIAN_MONTHS } from './components/MonthPickerModal';
import { CalendarWeekStrip, CalendarDayItem } from './components/CalendarWeekStrip';
import { ScheduleTimetableList } from './components/ScheduleTimetableList';
import { WaterWaveHeader } from '../../shared/components/WaterWaveHeader';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { computeDeadlineAnnoyance } from '../mascot/services/aikoBrain';
import { useAppTheme } from '../../shared/theme/appTheme';
import {
  ChevronDown,
  Plus,
  RotateCcw,
  ClipboardCheck,
  FileText,
} from 'lucide-react-native';
import { formatDeadlineDisplay, formatIndonesianFullDate } from '../../shared/utils/dateUtils';
import { getExamUrgencyConfig } from '../../shared/utils/examUrgency';
import { triggerHaptic } from '../../shared/utils/haptics';

const INDONESIAN_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const INDONESIAN_DAYS_FULL = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const getNowTimeStr = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

interface ScheduleScreenProps {
  onOpenAddSubjectModal?: () => void;
  navigation?: { navigate: (tab: string, params?: Record<string, any>) => void };
}

export const ScheduleScreen: React.FC<ScheduleScreenProps> = ({
  onOpenAddSubjectModal,
  navigation,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const schedules = useAppSelector((state) => state.schedule.schedules);
  const subjects = useAppSelector((state) => state.schedule.subjects);
  const exams = useAppSelector((state) => state.schedule.exams);
  const tasks = useAppSelector((state) => state.tasks.tasks);
  const notes = useAppSelector((state) => state.notes.notes);

  const initialDate = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(initialDate.getFullYear());
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(initialDate.getMonth());
  const [selectedDateNum, setSelectedDateNum] = useState<number>(initialDate.getDate());
  const [currentTime, setCurrentTime] = useState<string>(getNowTimeStr());
  const [isMonthPickerVisible, setIsMonthPickerVisible] = useState<boolean>(false);

  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleWithSubject | null>(null);
  const [selectedExam, setSelectedExam] = useState<ExamWithSubject | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskWithSubtasks | null>(null);
  const [isExamModalVisible, setIsExamModalVisible] = useState(false);
  const [isNotesModalVisible, setIsNotesModalVisible] = useState(false);
  const [isAddOptionsModalVisible, setIsAddOptionsModalVisible] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(getNowTimeStr()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (st) => {
      if (st === 'active') setCurrentTime(getNowTimeStr());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const today = new Date();
    const dayName = INDONESIAN_DAYS_FULL[today.getDay()];
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    dispatch(setSelectedDay(dayName));
    dispatch(setSelectedDate(`${y}-${m}-${d}`));
  }, [dispatch]);

  const todayObj = new Date();
  const isTodaySelected =
    selectedYear === todayObj.getFullYear() &&
    selectedMonthIndex === todayObj.getMonth() &&
    selectedDateNum === todayObj.getDate();

  const totalDaysInMonth = useMemo(
    () => new Date(selectedYear, selectedMonthIndex + 1, 0).getDate(),
    [selectedYear, selectedMonthIndex]
  );

  const monthDaysList = useMemo<CalendarDayItem[]>(() => {
    const list: CalendarDayItem[] = [];
    const now = new Date();
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateObj = new Date(selectedYear, selectedMonthIndex, d);
      const dayOfWeekIdx = dateObj.getDay();
      const dayName = INDONESIAN_DAYS_FULL[dayOfWeekIdx];
      const dayShort = INDONESIAN_DAYS_SHORT[dayOfWeekIdx];
      const fullDateStr = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasDot = exams.some((e) => e.examDate === fullDateStr);
      const isToday =
        d === now.getDate() &&
        selectedMonthIndex === now.getMonth() &&
        selectedYear === now.getFullYear();
      list.push({ dateNum: d, dayShort, dayName, fullDateStr, hasDot, isToday });
    }
    return list;
  }, [selectedYear, selectedMonthIndex, totalDaysInMonth, exams]);

  const currentActiveDayItem =
    monthDaysList.find((d) => d.dateNum === selectedDateNum) || monthDaysList[0];

  const activeDayName = currentActiveDayItem.dayName;
  const dbSchedulesForDay = useMemo(
    () =>
      schedules.filter((s) =>
        doesScheduleMatchDate(s, activeDayName, currentActiveDayItem.fullDateStr)
      ),
    [schedules, activeDayName, currentActiveDayItem.fullDateStr]
  );

  const notesForDay = useMemo(
    () => notes.filter((n) => n.date === currentActiveDayItem.fullDateStr),
    [notes, currentActiveDayItem.fullDateStr]
  );

  const activeTasksForSection = useMemo(() => {
    const uncompleted = tasks.filter((t) => !t.isCompleted);
    const onDate = uncompleted.filter(
      (t) => t.deadlineDate && t.deadlineDate.startsWith(currentActiveDayItem.fullDateStr)
    );
    return onDate.length > 0 ? onDate : uncompleted.slice(0, 3);
  }, [tasks, currentActiveDayItem.fullDateStr]);

  const upcomingExams = useMemo(
    () => exams.filter((e) => e.daysLeft >= 0).sort((a, b) => a.daysLeft - b.daysLeft),
    [exams]
  );
  const nearestExam = upcomingExams.length > 0 ? upcomingExams[0] : null;
  const examConfig = nearestExam ? getExamUrgencyConfig(nearestExam.daysLeft) : null;

  useEffect(() => {
    dispatch(setSelectedDay(activeDayName));
    dispatch(setSelectedDate(currentActiveDayItem.fullDateStr));
  }, [activeDayName, currentActiveDayItem.fullDateStr, dispatch]);

  const handleSelectMonth = (monthIdx: number, year: number) => {
    setSelectedMonthIndex(monthIdx);
    setSelectedYear(year);
    const newTotalDays = new Date(year, monthIdx + 1, 0).getDate();
    setSelectedDateNum(Math.min(selectedDateNum, newTotalDays));
    setIsMonthPickerVisible(false);
  };

  const handleResetToCurrentMonth = () => {
    const now = new Date();
    setSelectedYear(now.getFullYear());
    setSelectedMonthIndex(now.getMonth());
    setSelectedDateNum(now.getDate());
    setIsMonthPickerVisible(false);
  };

  const layout = useScreenLayoutMetrics();
  const { s, fs } = layout;
  const topPadding = layout.getHeaderTopPadding(10);
  const bottomScrollPadding = layout.bottomScrollPadding;

  const taskAndNotesCount = activeTasksForSection.length + notesForDay.length;

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. ORGANIC WATER-WAVE HEADER WITH MONTH PICKER & INTEGRATED DAY STRIP */}
        <WaterWaveHeader
          waveStart={theme.waveStart}
          waveEnd={theme.waveEnd}
          canvasColor={theme.canvas}
          paddingTop={topPadding}
          paddingBottom={s(44)}
          showRipples={false}
        >
          <View style={[styles.waveTopRow, { gap: s(10) }]}>
            <TouchableOpacity
              style={[styles.monthTrigger, { gap: s(6) }]}
              onPress={() => setIsMonthPickerVisible(true)}
              activeOpacity={0.8}
              accessibilityLabel="Atur Bulan dan Tahun"
            >
              <Text style={[styles.monthTitle, { fontSize: fs(20) }]}>
                {INDONESIAN_MONTHS[selectedMonthIndex]} {selectedYear}
              </Text>
              <ChevronDown size={s(17)} color="rgba(255,255,255,0.88)" />
            </TouchableOpacity>

            <View style={[styles.waveRightBtns, { gap: s(8) }]}>
              {!isTodaySelected ? (
                <TouchableOpacity
                  style={[
                    styles.todayChipBtn,
                    {
                      gap: s(4),
                      paddingHorizontal: s(10),
                      paddingVertical: s(7),
                      borderRadius: s(10),
                    },
                  ]}
                  onPress={handleResetToCurrentMonth}
                  activeOpacity={0.8}
                >
                  <RotateCcw size={s(12)} color="#FFFFFF" />
                  <Text style={[styles.todayChipText, { fontSize: fs(11.5) }]}>Hari ini</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.waveAddBtn,
                  { width: s(34), height: s(34), borderRadius: s(10) },
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  setIsAddOptionsModalVisible(true);
                }}
                activeOpacity={0.82}
                accessibilityLabel="Tambah jadwal, ujian, atau catatan"
              >
                <Plus size={s(18)} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            </View>
          </View>

          <CalendarWeekStrip
            days={monthDaysList}
            selectedDateNum={selectedDateNum}
            onSelectDay={(item) => setSelectedDateNum(item.dateNum)}
            selectedMonthIndex={selectedMonthIndex}
            selectedYear={selectedYear}
            onWave
          />
        </WaterWaveHeader>

        {/* BODY CONTENT */}
        <View
          style={[
            styles.bodyWrap,
            layout.contentFrameStyle,
            {
              paddingHorizontal: layout.horizontalPadding,
              marginTop: -s(22),
              gap: s(16),
            },
          ]}
        >
          {/* 2. ENLARGED DEDICATED EXAM HERO CARD (100% Exam-Focused, Cleanly Separated from Class Count!) */}
          {nearestExam && examConfig ? (
            <TouchableOpacity
              style={[
                styles.examHeroCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  shadowColor: theme.shadowColor,
                  borderRadius: s(20),
                  padding: s(18),
                },
              ]}
              onPress={() => {
                triggerHaptic('light');
                setSelectedExam(nearestExam);
              }}
              activeOpacity={0.85}
            >
              <View style={[styles.examTopRow, { gap: s(12) }]}>
                <View style={styles.examTopText}>
                  <Text
                    style={[styles.examEyebrow, { color: theme.textMuted, fontSize: fs(11.5) }]}
                  >
                    Ujian terdekat
                  </Text>
                  <Text
                    style={[
                      styles.examHeadline,
                      { color: theme.text, fontSize: fs(18), marginTop: s(2) },
                    ]}
                    numberOfLines={1}
                  >
                    {nearestExam.subject?.name
                      ? `${nearestExam.title} ${nearestExam.subject.name}`
                      : nearestExam.title}
                  </Text>
                  <Text
                    style={[
                      styles.examSubtitle,
                      { color: theme.textSub, fontSize: fs(12.5), marginTop: s(2) },
                    ]}
                    numberOfLines={1}
                  >
                    {nearestExam.subject?.name
                      ? `${nearestExam.subject.name} · ${formatIndonesianFullDate(nearestExam.examDate)}`
                      : formatIndonesianFullDate(nearestExam.examDate)}
                  </Text>
                </View>

                <View style={[styles.examAikoBox, { width: s(96), height: s(100) }]}>
                  <AikoLiveAvatar
                    size={s(92)}
                    pose={nearestExam.daysLeft <= 7 ? 'fokus' : 'diam'}
                    annoyanceLevel={computeDeadlineAnnoyance(nearestExam.daysLeft)}
                    onDark={theme.dark}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.examMetricsRow,
                  {
                    borderTopColor: theme.border,
                    marginTop: s(14),
                    paddingTop: s(12),
                  },
                ]}
              >
                <View style={styles.examMetricCol}>
                  <Text
                    style={[
                      styles.examCountdownValue,
                      { color: theme.accent, fontSize: fs(22) },
                    ]}
                  >
                    {examConfig.urgencyLabel}
                  </Text>
                  <Text
                    style={[
                      styles.examMetricSub,
                      { color: theme.textMuted, fontSize: fs(11.5), marginTop: s(2) },
                    ]}
                    numberOfLines={1}
                  >
                    {formatIndonesianFullDate(nearestExam.examDate)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.examMetricCol,
                    { borderLeftWidth: 1, borderLeftColor: theme.border },
                  ]}
                >
                  <Text
                    style={[
                      styles.examSecondValue,
                      { color: theme.text, fontSize: fs(17), marginTop: s(2) },
                    ]}
                    numberOfLines={1}
                  >
                    {nearestExam.daysLeft === 0
                      ? 'Hari ini'
                      : nearestExam.daysLeft === 1
                        ? 'Besok'
                        : `${nearestExam.daysLeft} hari lagi`}
                  </Text>
                  <Text
                    style={[
                      styles.examMetricSub,
                      { color: theme.textMuted, fontSize: fs(11.5), marginTop: s(2) },
                    ]}
                  >
                    Ketuk lihat detail
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.emptyExamHero,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: s(20),
                  padding: s(16),
                  gap: s(12),
                },
              ]}
              onPress={() => setIsExamModalVisible(true)}
              activeOpacity={0.85}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.examEyebrow, { color: theme.textMuted, fontSize: fs(11.5) }]}
                >
                  Ujian terdekat
                </Text>
                <Text
                  style={[
                    styles.emptyExamTitle,
                    { color: theme.text, fontSize: fs(15), marginTop: s(2) },
                  ]}
                >
                  Belum ada jadwal ujian
                </Text>
                <Text
                  style={[
                    styles.examSubtitle,
                    { color: theme.textSub, fontSize: fs(12.5), marginTop: s(2) },
                  ]}
                >
                  Ketuk untuk catat jadwal UTS/UAS dan hitung mundur otomatis
                </Text>
              </View>
              <View
                style={[
                  styles.emptyExamPlus,
                  {
                    backgroundColor: theme.accentSoft,
                    width: s(38),
                    height: s(38),
                    borderRadius: s(12),
                  },
                ]}
              >
                <Plus size={s(18)} color={theme.accent} />
              </View>
            </TouchableOpacity>
          )}

          {/* 3. SECTION 1: DAILY SUBJECTS (Room Hidden Until Clicked!) */}
          <View style={[styles.sectionBlock, { gap: s(8) }]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(13.5) }]}>
                Jadwal pelajaran
              </Text>
              <Text style={[styles.sectionCount, { color: theme.textMuted, fontSize: fs(11.5) }]}>
                {dbSchedulesForDay.length} kelas
              </Text>
            </View>

            <ScheduleTimetableList
              schedules={dbSchedulesForDay}
              activeDayName={activeDayName}
              isToday={isTodaySelected}
              currentTime={currentTime}
              isManualInputEnabled
              onSelectSchedule={(sch) => {
                triggerHaptic('light');
                setSelectedSchedule(sch);
              }}
              onOpenAddOptions={() => setIsAddOptionsModalVisible(true)}
            />
          </View>

          {/* 4. SECTION 2: SEPARATED TASKS & NOTES (Room & Notes Hidden Until Clicked!) */}
          <View style={[styles.sectionBlock, { gap: s(8) }]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(13.5) }]}>
                Tugas &amp; catatan
              </Text>
              <Text style={[styles.sectionCount, { color: theme.textMuted, fontSize: fs(11.5) }]}>
                {taskAndNotesCount} item
              </Text>
            </View>

            {taskAndNotesCount > 0 ? (
              <View style={[styles.tasksNotesStack, { gap: s(8) }]}>
                {activeTasksForSection.map((t) => {
                  const sub =
                    subjects.find((s) => s.id === t.subjectId) ||
                    schedules.find((s) => s.subjectId === t.subjectId)?.subject;
                  return (
                    <TouchableOpacity
                      key={`t-${t.id}`}
                      style={[
                        styles.taskNoteCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          gap: s(12),
                          paddingHorizontal: s(13),
                          paddingVertical: s(11),
                          borderRadius: s(15),
                        },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        setSelectedTask(t);
                      }}
                      activeOpacity={0.78}
                    >
                      <View
                        style={[
                          styles.taskIconBox,
                          {
                            backgroundColor: theme.cyanSoft,
                            width: s(36),
                            height: s(36),
                            borderRadius: s(10),
                          },
                        ]}
                      >
                        <ClipboardCheck size={s(17)} color={theme.cyan} strokeWidth={1.85} />
                      </View>
                      <View style={styles.taskMiddle}>
                        <View style={[styles.taskTopRow, { gap: s(8) }]}>
                          <Text
                            style={[styles.taskTitle, { color: theme.text, fontSize: fs(13.5) }]}
                            numberOfLines={1}
                          >
                            {t.title}
                          </Text>
                          <Text
                            style={[
                              styles.taskDueBadge,
                              { color: theme.cyan, fontSize: fs(11) },
                            ]}
                          >
                            {formatDeadlineDisplay(t.deadlineDate)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.taskSubMeta,
                            { color: theme.textMuted, fontSize: fs(11.5) },
                          ]}
                          numberOfLines={1}
                        >
                          {sub?.name || 'Tugas belajar'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {notesForDay.map((note) => (
                  <TouchableOpacity
                    key={`n-${note.id}`}
                    style={[
                      styles.taskNoteCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        gap: s(12),
                        paddingHorizontal: s(13),
                        paddingVertical: s(11),
                        borderRadius: s(15),
                      },
                    ]}
                    onPress={() => setIsNotesModalVisible(true)}
                    activeOpacity={0.78}
                  >
                    <View
                      style={[
                        styles.taskIconBox,
                        {
                          backgroundColor: theme.accentSoft,
                          width: s(36),
                          height: s(36),
                          borderRadius: s(10),
                        },
                      ]}
                    >
                      <FileText size={s(16)} color={theme.accent} strokeWidth={1.85} />
                    </View>
                    <View style={styles.taskMiddle}>
                      <Text
                        style={[styles.taskTitle, { color: theme.text, fontSize: fs(13.5) }]}
                        numberOfLines={1}
                      >
                        {note.subject?.name || 'Catatan belajar'}
                      </Text>
                      <Text
                        style={[
                          styles.taskSubMeta,
                          { color: theme.textMuted, fontSize: fs(11.5) },
                        ]}
                        numberOfLines={1}
                      >
                        {note.content}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.emptyNotesRow,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    gap: s(10),
                    paddingHorizontal: s(14),
                    paddingVertical: s(14),
                    borderRadius: s(15),
                  },
                ]}
                onPress={() => setIsNotesModalVisible(true)}
                activeOpacity={0.8}
              >
                <FileText size={s(16)} color={theme.accent} strokeWidth={1.85} />
                <Text
                  style={[
                    styles.emptyNotesRowText,
                    { color: theme.textSub, fontSize: fs(12.5) },
                  ]}
                >
                  Belum ada tugas atau catatan · Ketuk untuk tambah
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modals */}
      <MonthPickerModal
        visible={isMonthPickerVisible}
        selectedYear={selectedYear}
        selectedMonthIndex={selectedMonthIndex}
        onSelectMonth={handleSelectMonth}
        onResetToCurrentMonth={handleResetToCurrentMonth}
        onClose={() => setIsMonthPickerVisible(false)}
      />

      <SubjectDetailModal
        schedule={selectedSchedule}
        visible={!!selectedSchedule}
        onClose={() => setSelectedSchedule(null)}
      />

      <TaskDetailModal
        task={selectedTask}
        visible={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        onStartFocus={() =>
          navigation?.navigate('Fokus', { section: 'fokus', nonce: Date.now() })
        }
      />

      <ExamDetailModal
        exam={selectedExam}
        visible={!!selectedExam}
        onClose={() => setSelectedExam(null)}
        onStartFocus={() =>
          navigation?.navigate('Fokus', { section: 'fokus', nonce: Date.now() })
        }
      />

      <AddExamModal
        visible={isExamModalVisible}
        onClose={() => setIsExamModalVisible(false)}
      />

      <AddScheduleOptionsModal
        visible={isAddOptionsModalVisible}
        onClose={() => setIsAddOptionsModalVisible(false)}
        onSelectAddSubject={() => {
          if (onOpenAddSubjectModal) onOpenAddSubjectModal();
        }}
        onSelectAddExam={() => setIsExamModalVisible(true)}
        onSelectAddNote={() => setIsNotesModalVisible(true)}
      />

      <NotesModal
        visible={isNotesModalVisible}
        onClose={() => setIsNotesModalVisible(false)}
        defaultDate={currentActiveDayItem.fullDateStr}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  waveTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  monthTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  waveRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todayChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  todayChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  waveAddBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyWrap: {
    paddingHorizontal: 20,
    marginTop: -22,
    gap: 16,
    zIndex: 5,
    elevation: 5,
  },
  examHeroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  examTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  examTopText: {
    flex: 1,
    minWidth: 0,
  },
  examEyebrow: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  examHeadline: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: -0.2,
  },
  examSubtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
  examAikoBox: {
    width: 96,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examMetricsRow: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  examMetricCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  examCountdownValue: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  examSecondValue: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  examMetricSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyExamHero: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyExamTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  emptyExamPlus: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  sectionCount: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  tasksNotesStack: {
    gap: 8,
  },
  taskNoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1,
  },
  taskIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskMiddle: {
    flex: 1,
    minWidth: 0,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  taskTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  taskDueBadge: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  taskSubMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  emptyNotesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 15,
    borderWidth: 1,
  },
  emptyNotesRowText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
});
