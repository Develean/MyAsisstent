import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useAppSelector, useAppDispatch } from '../../store/store';
import { selectIsEffectiveOffline } from '../network/networkSlice';
import { applySuggestedDuration, setActiveTask } from '../focus/focusSlice';
import { setSchedules, ScheduleWithSubject, ExamWithSubject } from '../schedule/scheduleSlice';
import { AiGatewayClient } from '../ai/services/aiGatewayClient';
import {
  buildAikoProactiveBriefs,
  doesScheduleMatchDate,
  AikoAction,
} from '../mascot/services/aikoBrain';
import { AikoProactiveCard } from '../mascot/components/AikoProactiveCard';
import { TaskWithSubtasks, toggleTaskCompletion } from '../tasks/taskSlice';
import { addExp, recordDailyActivity } from '../user/userSlice';
import { TaskDetailModal } from '../tasks/components/TaskDetailModal';
import { SubjectDetailModal } from '../schedule/components/SubjectDetailModal';
import { LocalDataRepository } from '../../db/repository';
import { useAppTheme } from '../../shared/theme/appTheme';
import {
  Flame,
  Calendar,
  CheckCircle2,
  PlayCircle,
  Clock,
  Plus,
  Check,
  History,
  FileText,
  Sparkles,
} from 'lucide-react-native';
import { ActionFeedbackToast, ToastType } from '../../shared/components/ActionFeedbackToast';
import { formatDeadlineDisplay } from '../../shared/utils/dateUtils';
import { triggerHaptic } from '../../shared/utils/haptics';
import { NotesModal } from '../notes/components/NotesModal';
import { ExamDetailModal } from '../schedule/components/ExamDetailModal';
import { AllTasksModal } from '../tasks/components/AllTasksModal';
import { updateNeedsCredentials } from '../auth/authSlice';
import { SecureCredentialsBanner } from '../auth/components/SecureCredentialsBanner';
import { CompleteCredentialsModal } from '../auth/components/CompleteCredentialsModal';
import { AutonomousController } from '../ai/services/autonomousController';
import { PendingProposalModal } from '../ai/components/PendingProposalModal';
import { ActivityLogModal } from '../ai/components/ActivityLogModal';

interface HomeScreenProps {
  onOpenAddModal?: (mode?: 'task' | 'exam' | 'subject') => void;
  onNavigateTab?: (tab: string) => void;
  onOpenAikoVoice?: () => void;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const parseMins = (t?: string) => {
  if (!t) return 0;
  const [h, m] = t.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenAddModal,
  onNavigateTab,
  onOpenAikoVoice,
}) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const layout = useScreenLayoutMetrics();
  const isEffectiveOffline = useAppSelector(selectIsEffectiveOffline);
  const user = useAppSelector((state) => state.user);
  const authUser = useAppSelector((state) => state.auth.user);
  const tasks = useAppSelector((state) => state.tasks.tasks);
  const schedules = useAppSelector((state) => state.schedule.schedules);
  const subjects = useAppSelector((state) => state.schedule.subjects);
  const exams = useAppSelector((state) => state.schedule.exams);

  const [homeSegment, setHomeSegment] = useState<'today' | 'tasks'>('today');
  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleWithSubject | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskWithSubtasks | null>(null);
  const [selectedExam, setSelectedExam] = useState<ExamWithSubject | null>(null);
  const [isAllTasksModalOpen, setIsAllTasksModalOpen] = useState(false);
  const [isCompleteModalVisible, setIsCompleteModalVisible] = useState(false);
  const [isNotesModalVisible, setIsNotesModalVisible] = useState(false);
  const [pendingProposals, setPendingProposals] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [isPendingModalVisible, setIsPendingModalVisible] = useState(false);
  const [isActivityLogModalVisible, setIsActivityLogModalVisible] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    subMessage?: string;
    type: ToastType;
  }>({ visible: false, message: '', subMessage: '', type: 'success' });

  const [nowTick, setNowTick] = useState(() => new Date());

  const refreshAiState = () => {
    setPendingProposals(AutonomousController.getPendingProposals());
    setActivityLogs(AutonomousController.getActivityLogs());
  };

  useEffect(() => {
    refreshAiState();
    const timer = setInterval(() => setNowTick(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const showToast = (message: string, subMessage?: string, type: ToastType = 'success') => {
    setToast({ visible: true, message, subMessage, type });
  };

  const activeTasks = useMemo(() => tasks.filter((t) => !t.isCompleted), [tasks]);
  const upcomingExams = useMemo(
    () => exams.filter((e) => e.daysLeft >= 0).sort((a, b) => a.daysLeft - b.daysLeft),
    [exams]
  );
  const nearestExam = upcomingExams.length > 0 ? upcomingExams[0] : null;

  const currentDayName = DAY_NAMES[nowTick.getDay()];
  const currentDateISO = `${nowTick.getFullYear()}-${String(nowTick.getMonth() + 1).padStart(2, '0')}-${String(nowTick.getDate()).padStart(2, '0')}`;
  const curMins = nowTick.getHours() * 60 + nowTick.getMinutes();

  const todaySchedules = useMemo(
    () =>
      schedules
        .filter((s) => doesScheduleMatchDate(s, currentDayName, currentDateISO))
        .sort((a, b) => parseMins(a.startTime) - parseMins(b.startTime)),
    [schedules, currentDayName, currentDateISO]
  );

  const aikoBriefs = useMemo(
    () =>
      buildAikoProactiveBriefs({
        userName: user.name,
        streakDays: user.streakDays,
        currentLevel: user.currentLevel,
        currentExp: user.currentExp,
        maxExp: user.maxExp,
        schedules,
        tasks,
        exams,
        now: nowTick,
      }),
    [user.name, user.streakDays, user.currentLevel, user.currentExp, user.maxExp, schedules, tasks, exams, nowTick]
  );

  const handleAikoAction = async (action: AikoAction) => {
    switch (action.type) {
      case 'navigate_tab':
        if (action.tab && onNavigateTab) onNavigateTab(action.tab);
        break;
      case 'start_focus_task':
        if (action.taskId) dispatch(setActiveTask({ taskId: action.taskId }));
        if (onNavigateTab) onNavigateTab('Fokus');
        break;
      case 'start_focus':
        if (action.minutes) dispatch(applySuggestedDuration(action.minutes));
        if (onNavigateTab) onNavigateTab('Fokus');
        break;
      case 'open_tasks':
        setHomeSegment('tasks');
        break;
      case 'open_exam': {
        const targetExam = action.examId
          ? exams.find((e) => e.id === action.examId) || null
          : nearestExam;
        if (targetExam) setSelectedExam(targetExam);
        break;
      }
      case 'open_voice':
        if (isEffectiveOffline) {
          showToast('Aiko Lagi Offline', 'Sambungkan internet untuk memakai perintah AI.', 'info');
        } else {
          onOpenAikoVoice?.();
        }
        break;
      case 'resolve_conflicts': {
        AiGatewayClient.resetSnapshotCache();
        const slots = schedules.map((s) => ({
          id: s.id,
          dayOfWeek: s.specificDate || s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime || '09:00',
          subjectName: s.subject?.name || 'Mapel',
        }));
        const taskDeadlines = tasks.map((t) => ({
          id: t.id,
          title: t.title,
          deadlineDate: t.deadlineDate,
          priority: (t.priority === 'urgent' || t.priority === 'high'
            ? 'high'
            : t.priority === 'low'
              ? 'low'
              : 'normal') as 'low' | 'normal' | 'high',
          isCompleted: t.isCompleted,
        }));
        const res = await AiGatewayClient.optimizeSchedule(slots, taskDeadlines);
        if (!res.skipped && res.proposal) {
          await AutonomousController.handleGeneratedProposal(res.proposal, 'Minta Konfirmasi');
          refreshAiState();
          setIsPendingModalVisible(true);
        } else {
          showToast('Jadwal Dicek Aiko', res.reason || 'Semua jadwal aman terkendali!', 'info');
        }
        break;
      }
    }
  };

  const handleApplyPendingProposal = async () => {
    if (pendingProposals.length > 0) {
      const prop = pendingProposals[0];
      await AutonomousController.handleGeneratedProposal(
        {
          proposalHash: prop.proposal_hash,
          reasoning: prop.reasoning,
          operations: JSON.parse(prop.diff_payload),
        },
        'Otomatis Penuh'
      );
      dispatch(setSchedules(LocalDataRepository.loadSchedules()));
      refreshAiState();
      setIsPendingModalVisible(false);
      showToast('Usulan Aiko Diterapkan', 'Jadwal berhasil dirapikan!');
    }
  };

  const handleRejectPendingProposal = async () => {
    if (pendingProposals.length > 0) {
      const prop = pendingProposals[0];
      await AutonomousController.executeUndo('', prop.proposal_hash);
      refreshAiState();
      setIsPendingModalVisible(false);
      showToast('Usulan Ditolak', 'Jadwal dipertahankan seperti semula.', 'info');
    }
  };

  const handleToggleTask = (task: TaskWithSubtasks) => {
    const willComplete = !task.isCompleted;
    triggerHaptic(willComplete ? 'success' : 'light');
    dispatch(toggleTaskCompletion(task.id));
    LocalDataRepository.updateTaskCompletion(task.id, willComplete);
    if (willComplete) {
      dispatch(addExp(20));
      dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(20);
      showToast('Tugas Selesai!', '+20 EXP ditambahkan ke profilmu', 'exp');
    } else {
      showToast('Status Tugas Diperbarui', 'Tugas dikembalikan ke antrean aktif', 'info');
    }
  };

  const topPadding = layout.getTopPadding(10);
  const bottomScrollPadding = layout.bottomScrollPadding;

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.canvas, paddingTop: topPadding }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          layout.contentFrameStyle,
          {
            paddingHorizontal: layout.horizontalPadding,
            paddingBottom: bottomScrollPadding,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. CLEAN MASTHEAD: Title "Beranda" ONLY (no date above) + Vector Flame Streak Chip */}
        <View style={styles.mastheadRow}>
          <Text style={[styles.mastheadTitle, { color: theme.text }]}>Beranda</Text>

          <View style={styles.mastheadRight}>
            {activityLogs.length > 0 ? (
              <TouchableOpacity
                style={[
                  styles.iconChipBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
                onPress={() => setIsActivityLogModalVisible(true)}
                activeOpacity={0.8}
                accessibilityLabel="Riwayat Aktivitas AI"
              >
                <History size={15} color={theme.textSub} strokeWidth={1.85} />
              </TouchableOpacity>
            ) : null}

            <View
              style={[
                styles.streakChip,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Flame color={theme.flameColor} size={15} strokeWidth={2} />
              <Text style={[styles.streakChipText, { color: theme.text }]}>
                {user.streakDays ?? 0} hari
              </Text>
            </View>
          </View>
        </View>

        {/* Pending AI Proposal Banner */}
        {pendingProposals.length > 0 ? (
          <TouchableOpacity
            style={[
              styles.pendingBanner,
              { backgroundColor: theme.accentSoft, borderColor: theme.borderActive },
            ]}
            onPress={() => setIsPendingModalVisible(true)}
            activeOpacity={0.85}
          >
            <View style={styles.pendingLeft}>
              <Sparkles size={15} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.pendingTitle, { color: theme.text }]}>
                  Usulan Optimasi Jadwal
                </Text>
                <Text style={[styles.pendingSub, { color: theme.textSub }]} numberOfLines={1}>
                  {pendingProposals[0].reasoning}
                </Text>
              </View>
            </View>
            <View style={styles.pendingPill}>
              <Text style={styles.pendingPillText}>Tinjau</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Security Migration Banner */}
        {authUser?.needsCredentials ? (
          <SecureCredentialsBanner onPress={() => setIsCompleteModalVisible(true)} />
        ) : null}

        {/* 2. ONE BRIGHT MOMENT: Clear-Water Hero Card with 60fps Water-Droplet Aiko */}
        <AikoProactiveCard briefs={aikoBriefs} onExecuteAction={handleAikoAction} />

        {/* 3. NESTED-RADIUS SEGMENTED SWITCHER: Jadwal hari ini | Tugas */}
        <View style={[styles.segmentTrack, { backgroundColor: theme.surfaceSoft }]}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              homeSegment === 'today' && { backgroundColor: theme.surface },
            ]}
            onPress={() => {
              triggerHaptic('selection');
              setHomeSegment('today');
            }}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentText,
                { color: homeSegment === 'today' ? theme.text : theme.textSub },
              ]}
            >
              Jadwal hari ini
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              homeSegment === 'tasks' && { backgroundColor: theme.surface },
            ]}
            onPress={() => {
              triggerHaptic('selection');
              setHomeSegment('tasks');
            }}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentText,
                { color: homeSegment === 'tasks' ? theme.text : theme.textSub },
              ]}
            >
              Tugas ({activeTasks.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4. SEGMENT CONTENT */}
        {homeSegment === 'today' ? (
          <View style={styles.listSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionSubLabel, { color: theme.textSub }]}>Hari ini</Text>
              <TouchableOpacity
                onPress={() => onNavigateTab && onNavigateTab('Jadwal')}
                activeOpacity={0.75}
              >
                <Text style={[styles.sectionLink, { color: theme.accent }]}>Semua jadwal</Text>
              </TouchableOpacity>
            </View>

            {todaySchedules.length > 0 ? (
              <View style={styles.cardsStack}>
                {todaySchedules.map((sch) => {
                  const startM = parseMins(sch.startTime);
                  const endM = parseMins(sch.endTime || '09:00');
                  const isDone = curMins >= endM;
                  const isNow = curMins >= startM && curMins < endM;

                  const iconBg = isDone
                    ? theme.doneBg
                    : isNow
                      ? theme.accentSoft
                      : theme.nextBg;
                  const iconColor = isDone
                    ? theme.doneText
                    : isNow
                      ? theme.accent
                      : theme.nextText;
                  const statusLabel = isDone ? 'Selesai' : isNow ? 'Berjalan' : 'Berikutnya';
                  const statusColor = iconColor;

                  return (
                    <TouchableOpacity
                      key={sch.id}
                      style={[
                        styles.itemRowCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: isNow ? theme.borderActive : theme.border,
                        },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        setSelectedSchedule(sch);
                      }}
                      activeOpacity={0.78}
                    >
                      <View style={[styles.stateIconBox, { backgroundColor: iconBg }]}>
                        {isDone ? (
                          <CheckCircle2 size={18} color={iconColor} strokeWidth={1.85} />
                        ) : isNow ? (
                          <PlayCircle size={18} color={iconColor} strokeWidth={1.85} />
                        ) : (
                          <Clock size={18} color={iconColor} strokeWidth={1.8} />
                        )}
                      </View>

                      <View style={styles.itemMiddle}>
                        <Text
                          style={[
                            styles.itemTitle,
                            { color: isDone ? theme.textSub : theme.text },
                          ]}
                          numberOfLines={1}
                        >
                          {sch.subject?.name || 'Mata Pelajaran'}
                        </Text>
                        <Text
                          style={[
                            styles.itemStatusText,
                            { color: statusColor, fontWeight: isNow ? '600' : '500' },
                          ]}
                          numberOfLines={1}
                        >
                          {statusLabel}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.itemTimeText,
                          {
                            color: isNow ? theme.accent : theme.textMuted,
                            fontWeight: isNow ? '700' : '500',
                          },
                        ]}
                      >
                        {sch.startTime}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={[styles.emptyIconCircle, { backgroundColor: theme.accentSoft }]}>
                  <Calendar size={20} color={theme.accent} strokeWidth={1.8} />
                </View>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {currentDayName === 'Minggu'
                    ? 'Hari libur akhir pekan'
                    : 'Belum ada jadwal hari ini'}
                </Text>
                <Text style={[styles.emptyDesc, { color: theme.textSub }]}>
                  {currentDayName === 'Minggu'
                    ? 'Waktu yang pas untuk istirahat atau cicil materi ujian dengan santai.'
                    : 'Tambahkan jadwal pelajaranmu supaya Aiko bisa mengingatkan tepat waktu.'}
                </Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() =>
                    onNavigateTab
                      ? onNavigateTab('Jadwal')
                      : onOpenAddModal && onOpenAddModal('subject')
                  }
                  activeOpacity={0.85}
                >
                  <Plus size={14} color="#FFFFFF" />
                  <Text style={styles.emptyPrimaryBtnText}>Atur jadwal</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.listSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionSubLabel, { color: theme.textSub }]}>
                Tugas aktif · +20 XP / selesai
              </Text>
              <TouchableOpacity
                onPress={() => setIsAllTasksModalOpen(true)}
                activeOpacity={0.75}
              >
                <Text style={[styles.sectionLink, { color: theme.accent }]}>Semua</Text>
              </TouchableOpacity>
            </View>

            {activeTasks.length > 0 ? (
              <View style={styles.cardsStack}>
                {activeTasks.slice(0, 5).map((t) => {
                  const sub =
                    subjects.find((s) => s.id === t.subjectId) ||
                    schedules.find((s) => s.subjectId === t.subjectId)?.subject;
                  const metaLine = [sub?.name, formatDeadlineDisplay(t.deadlineDate)]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[
                        styles.itemRowCard,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                      onPress={() => {
                        triggerHaptic('light');
                        setSelectedTask(t);
                      }}
                      activeOpacity={0.78}
                    >
                      <TouchableOpacity
                        style={[
                          styles.taskCheckBox,
                          {
                            borderColor: t.isCompleted ? '#2474EB' : theme.textMuted,
                            backgroundColor: t.isCompleted ? '#2474EB' : 'transparent',
                          },
                        ]}
                        onPress={() => handleToggleTask(t)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={`Tandai selesai ${t.title}`}
                      >
                        {t.isCompleted ? <Check size={12} color="#FFFFFF" strokeWidth={2.5} /> : null}
                      </TouchableOpacity>

                      <View style={styles.itemMiddle}>
                        <Text
                          style={[styles.itemTitle, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {t.title}
                        </Text>
                        <Text
                          style={[styles.itemMetaText, { color: theme.textMuted }]}
                          numberOfLines={1}
                        >
                          {metaLine || 'Tugas belajar'}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={[styles.focusMiniPill, { backgroundColor: theme.doneBg }]}
                        onPress={() => handleToggleTask(t)}
                        activeOpacity={0.8}
                        accessibilityLabel={`Selesaikan ${t.title} untuk mendapatkan 20 EXP`}
                      >
                        <Check size={12} color={theme.doneText} strokeWidth={2.4} />
                        <Text style={[styles.focusMiniText, { color: theme.doneText }]}>
                          Selesai
                        </Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <View style={[styles.emptyIconCircle, { backgroundColor: theme.doneBg }]}>
                  <CheckCircle2 size={20} color={theme.doneText} strokeWidth={1.85} />
                </View>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>Semua tugas tuntas</Text>
                <Text style={[styles.emptyDesc, { color: theme.textSub }]}>
                  Catat PR atau target belajar baru supaya ritme belajarmu terus terjaga.
                </Text>
                <TouchableOpacity
                  style={styles.emptyPrimaryBtn}
                  onPress={() => onOpenAddModal && onOpenAddModal('task')}
                  activeOpacity={0.85}
                >
                  <Plus size={14} color="#FFFFFF" />
                  <Text style={styles.emptyPrimaryBtnText}>Tambah tugas</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* 5. QUIET QUICK ACTIONS ROW (Manual CRUD Always Accessible) */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={() => setIsNotesModalVisible(true)}
            activeOpacity={0.8}
          >
            <FileText size={14} color={theme.accent} strokeWidth={1.85} />
            <Text style={[styles.quickActionText, { color: theme.textSub }]}>Catatan cepat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={() => onOpenAddModal && onOpenAddModal('task')}
            activeOpacity={0.8}
          >
            <Plus size={14} color={theme.accent} strokeWidth={2} />
            <Text style={[styles.quickActionText, { color: theme.textSub }]}>Tambah tugas</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Progressive Disclosure Modals (Room, Teacher, Subtasks & Notes revealed on tap!) */}
      <SubjectDetailModal
        schedule={selectedSchedule}
        visible={!!selectedSchedule}
        onClose={() => setSelectedSchedule(null)}
      />

      <TaskDetailModal
        task={selectedTask}
        visible={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        onStartFocus={() => {
          setSelectedTask(null);
          if (onNavigateTab) onNavigateTab('Fokus');
        }}
      />

      <NotesModal
        visible={isNotesModalVisible}
        onClose={() => setIsNotesModalVisible(false)}
      />

      <ExamDetailModal
        exam={selectedExam}
        visible={!!selectedExam}
        onClose={() => setSelectedExam(null)}
        onStartFocus={() => onNavigateTab && onNavigateTab('Fokus')}
      />

      <AllTasksModal
        visible={isAllTasksModalOpen}
        onClose={() => setIsAllTasksModalOpen(false)}
        tasks={tasks}
        subjects={subjects.length > 0 ? subjects : schedules.map((s) => s.subject)}
        isManualInputEnabled
        onSelectTask={(task) => setSelectedTask(task)}
        onToggleTask={(task) => handleToggleTask(task)}
        onOpenQuickAdd={() => onOpenAddModal && onOpenAddModal('task')}
      />

      <ActionFeedbackToast
        visible={toast.visible}
        message={toast.message}
        subMessage={toast.subMessage}
        type={toast.type}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
        topOffset={topPadding + 8}
      />

      {authUser ? (
        <CompleteCredentialsModal
          visible={isCompleteModalVisible}
          userId={authUser.id}
          onSuccess={() => {
            setIsCompleteModalVisible(false);
            dispatch(updateNeedsCredentials(false));
            Alert.alert(
              'Kredensial Tersimpan',
              'Akunmu sekarang terlindungi dengan email dan kata sandi baru.',
              [{ text: 'OK', style: 'default' }]
            );
          }}
          onDismiss={() => setIsCompleteModalVisible(false)}
          canDismiss
        />
      ) : null}

      <PendingProposalModal
        visible={isPendingModalVisible}
        proposal={pendingProposals[0] || null}
        onApply={handleApplyPendingProposal}
        onReject={handleRejectPendingProposal}
        onClose={() => setIsPendingModalVisible(false)}
      />

      <ActivityLogModal
        visible={isActivityLogModalVisible}
        logs={activityLogs}
        onRefresh={refreshAiState}
        onClose={() => setIsActivityLogModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  mastheadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mastheadTitle: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  mastheadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconChipBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  streakChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  pendingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  pendingSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  pendingPill: {
    backgroundColor: '#2474EB',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pendingPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  segmentTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    includeFontPadding: false,
  },
  listSection: {
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionSubLabel: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  sectionLink: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  cardsStack: {
    gap: 8,
  },
  itemRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1,
  },
  stateIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemMiddle: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemStatusText: {
    fontSize: 11.5,
    marginTop: 2,
  },
  itemMetaText: {
    fontSize: 11.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  itemTimeText: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  taskCheckBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  focusMiniText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  emptyPrimaryBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2474EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
