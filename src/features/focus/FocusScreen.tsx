import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  AppState,
} from 'react-native';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useAppSelector, useAppDispatch } from '../../store/store';
import {
  setDuration,
  setCustomDuration,
  togglePlayPause,
  resetTimer,
  tick,
  syncFromBackground,
  setActiveTask,
  clearActiveTask,
} from './focusSlice';
import {
  toggleSubtaskCompletion,
  addSubtask,
  TaskWithSubtasks,
} from '../tasks/taskSlice';
import { addExp, recordDailyActivity } from '../user/userSlice';
import { LocalDataRepository } from '../../db/repository';
import { LocalNotificationService } from '../../shared/notifications/notificationService';
import { generateId } from '../../shared/utils/idGenerator';
import { triggerHaptic } from '../../shared/utils/haptics';
import { Play, Pause, RotateCcw, ChevronDown, SlidersHorizontal } from 'lucide-react-native';
import { ActionFeedbackToast, ToastType } from '../../shared/components/ActionFeedbackToast';
import { WaterWaveHeader } from '../../shared/components/WaterWaveHeader';
import { useAppTheme } from '../../shared/theme/appTheme';
import { FocusDurationSlider } from './components/FocusDurationSlider';
import { WeeklyStudyChart } from './components/WeeklyStudyChart';
import { FocusSubtaskList } from './components/FocusSubtaskList';
import { TaskPickerModal } from './components/TaskPickerModal';
import { CustomDurationModal } from './components/CustomDurationModal';
import { AikoLiveAvatar } from '../mascot/components/AikoLiveAvatar';
import { getAikoFocusBrief } from '../mascot/services/aikoBrain';
import { calculateFocusExp, FocusExpBreakdown } from './focusExp';
import { FocusCelebrationOverlay } from '../mascot/moments/FocusCelebrationOverlay';
import { revealPendingStreakCelebration } from '../user/userSlice';

export const FocusScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const focus = useAppSelector((state) => state.focus);
  const tasks = useAppSelector((state) => state.tasks.tasks);
  const subjects = useAppSelector((state) => state.schedule.subjects);
  const dailyFocusMinutes = useAppSelector((state) => state.settings.dailyFocusMinutes);
  const focusNotifEnabled = useAppSelector((state) => state.settings.notifications.focus);

  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customInputText, setCustomInputText] = useState('');
  const [isTaskPickerOpen, setIsTaskPickerOpen] = useState(false);
  const [sessionCompletedCelebration, setSessionCompletedCelebration] = useState(false);
  const [celebrationReward, setCelebrationReward] = useState<FocusExpBreakdown | null>(null);

  const focusNotificationIdRef = useRef<string | null>(null);
  const prevCompletedSessionsRef = useRef(focus.completedSessions);

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    subMessage?: string;
    type: ToastType;
  }>({ visible: false, message: '', subMessage: '', type: 'success' });

  const showToast = (message: string, subMessage?: string, type: ToastType = 'success') => {
    setToast({ visible: true, message, subMessage, type });
  };

  // Background Recovery: sync wall-clock on app resume
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        dispatch(syncFromBackground());
      }
    });
    return () => subscription.remove();
  }, [dispatch]);

  // Wall-clock Timer Tick
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (focus.isRunning) {
      interval = setInterval(() => {
        dispatch(tick());
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [focus.isRunning, dispatch]);

  // Celebrate when a session finishes (EXP & weekly minutes are claimed once globally in App.tsx)
  // M6 stays open until user taps KLAIM EXP (Bab 10.1 — never auto-dismisses after 4.5s)
  useEffect(() => {
    if (focus.completedSessions > prevCompletedSessionsRef.current) {
      prevCompletedSessionsRef.current = focus.completedSessions;
      const completedMins =
        focus.completedDurationMinutes ??
        focus.lastCompletedDurationMinutes ??
        focus.durationMinutes ??
        25;
      const reward = calculateFocusExp(completedMins);
      setCelebrationReward(reward);
      setSessionCompletedCelebration(true);
      const bonusNote = reward.bonusExp > 0 ? ` (+${reward.bonusExp} bonus fokus)` : '';
      showToast(
        'Sesi Fokus Tuntas!',
        `+${reward.totalExp} EXP diklaim${bonusNote} & streak diperbarui`,
        'exp'
      );
      return;
    }
    prevCompletedSessionsRef.current = focus.completedSessions;
  }, [focus.completedSessions, focus.completedDurationMinutes, focus.lastCompletedDurationMinutes, focus.durationMinutes]);

  const handleCloseCelebration = () => {
    setSessionCompletedCelebration(false);
    setCelebrationReward(null);
    // If this completed session changed streakDays, reveal M7 immediately after M6 KLAIM EXP (Bab 10.3 & 11.1)
    dispatch(revealPendingStreakCelebration());
  };

  const activeTask = focus.activeTaskId
    ? tasks.find((t) => t.id === focus.activeTaskId) || null
    : null;

  const getTaskSubjectName = (task?: TaskWithSubtasks | null) => {
    if (!task) return 'Sesi bebas';
    if (task.subjectId) {
      const s = subjects.find((sub) => sub.id === task.subjectId);
      if (s) return s.name;
    }
    const lower = task.title.toLowerCase();
    if (lower.includes('fisika')) return 'Fisika';
    if (lower.includes('matematika') || lower.includes('mtk')) return 'Matematika';
    if (lower.includes('biologi')) return 'Biologi';
    if (lower.includes('kimia')) return 'Kimia';
    if (lower.includes('inggris')) return 'Bahasa Inggris';
    return 'Tugas';
  };

  const handleToggleSubtask = (subtaskId: number, currentCompleted: boolean) => {
    if (!activeTask) return;
    triggerHaptic(!currentCompleted ? 'success' : 'light');
    dispatch(toggleSubtaskCompletion({ taskId: activeTask.id, subtaskId }));
    LocalDataRepository.updateSubtaskCompletion(subtaskId, !currentCompleted);
    if (!currentCompleted) {
      dispatch(addExp(5));
      dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(5);
      showToast('Langkah Mini Tuntas!', '+5 EXP ditambahkan', 'exp');
    }
  };

  const handleAddNewSubtask = () => {
    if (!newSubtaskTitle.trim() || !activeTask) return;
    triggerHaptic('medium');
    const title = newSubtaskTitle.trim();
    const subtaskId = generateId();
    dispatch(addSubtask({ taskId: activeTask.id, title, id: subtaskId }));
    LocalDataRepository.saveSubtask({
      id: subtaskId,
      taskId: activeTask.id,
      title,
      isCompleted: false,
      orderIdx: activeTask.subtasks.length,
    });
    setNewSubtaskTitle('');
  };

  const handleTogglePlay = async () => {
    const nextRunning = !focus.isRunning;
    triggerHaptic(nextRunning ? 'medium' : 'light');
    dispatch(togglePlayPause());
    if (nextRunning) {
      if (focusNotifEnabled) {
        const notifId = await LocalNotificationService.scheduleFocusEndReminder(
          focus.remainingSeconds,
          activeTask?.title
        );
        if (notifId) focusNotificationIdRef.current = notifId;
      }
    } else if (focusNotificationIdRef.current) {
      await LocalNotificationService.cancelNotification(focusNotificationIdRef.current);
      focusNotificationIdRef.current = null;
    }
  };

  const handleResetTimer = async () => {
    triggerHaptic('medium');
    dispatch(resetTimer());
    if (focusNotificationIdRef.current) {
      await LocalNotificationService.cancelNotification(focusNotificationIdRef.current);
      focusNotificationIdRef.current = null;
    }
  };

  const handleApplyCustomMinutes = () => {
    const val = parseInt(customInputText, 10);
    if (isNaN(val) || val <= 0 || val > 180) {
      Alert.alert('Durasi Tidak Valid', 'Masukkan angka durasi antara 1 sampai 180 menit.');
      return;
    }
    const exp = calculateFocusExp(val);
    dispatch(setCustomDuration(val));
    setIsCustomModalOpen(false);
    setCustomInputText('');
    showToast('Durasi Disetel', `${val} menit · target +${exp.totalExp} XP`, 'info');
  };

  const minutes = Math.floor(focus.remainingSeconds / 60);
  const seconds = focus.remainingSeconds % 60;
  const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  const totalSeconds = (focus.durationMinutes || 25) * 60;
  const progressRatio =
    totalSeconds > 0
      ? Math.max(0, Math.min(1, (totalSeconds - focus.remainingSeconds) / totalSeconds))
      : 0;
  const canReset = focus.isRunning || focus.remainingSeconds !== totalSeconds;

  const exp = calculateFocusExp(focus.durationMinutes || 25);
  const expSub = exp.tierLabel
    ? `${exp.tierLabel} · +${exp.bonusExp}`
    : 'Bonus mulai 30m';

  const aikoFocus = getAikoFocusBrief({
    isRunning: focus.isRunning,
    remainingSeconds: focus.remainingSeconds,
    durationMinutes: focus.durationMinutes,
    activeTaskTitle: activeTask?.title,
    justCompleted: sessionCompletedCelebration,
  });
  const aikoPose = sessionCompletedCelebration
    ? 'merayakan'
    : focus.isRunning
      ? 'fokus'
      : 'diam';

  const layout = useScreenLayoutMetrics();
  const topPadding = layout.getTopPadding(6);
  const bottomScrollPadding = layout.bottomScrollPadding;

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomScrollPadding }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. CLEAR-WATER WAVE HEADER WITH LIVING TRANSLUCENT AIKO */}
        <WaterWaveHeader
          waveStart={theme.waveStart}
          waveEnd={theme.waveEnd}
          canvasColor={theme.canvas}
          paddingTop={topPadding}
          paddingBottom={34}
          showRipples
          rippleAlign="center"
        >
          <View style={styles.waveCenter}>
            <AikoLiveAvatar
              size={92}
              onDark
              pose={aikoPose}
              mood={aikoFocus.mood}
            />
            <TouchableOpacity
              style={styles.waveTitleBtn}
              onPress={() => setIsTaskPickerOpen(true)}
              activeOpacity={0.82}
            >
              <Text style={styles.waveTitle} numberOfLines={1}>
                Mode fokus · {getTaskSubjectName(activeTask)}
              </Text>
              <ChevronDown size={15} color="#D6ECFF" />
            </TouchableOpacity>
            <Text style={styles.waveSub} numberOfLines={1}>
              {activeTask ? activeTask.title : 'Ketuk di atas untuk hubungkan tugas'}
            </Text>
          </View>
        </WaterWaveHeader>

        {/* BODY CONTENT */}
        <View
          style={[
            styles.bodyWrap,
            layout.contentFrameStyle,
            { paddingHorizontal: layout.horizontalPadding },
          ]}
        >
          {/* 2. SPLIT TIMER & PROGRESSIVE DURATION-SCALED EXP CARD */}
          <View
            style={[
              styles.splitCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.splitLeft}>
              <Text style={[styles.metaLabel, { color: theme.textMuted }]}>Timer sesi</Text>
              <Text style={[styles.timerDigits, { color: theme.text }]}>{timeString}</Text>
              {progressRatio > 0 ? (
                <View style={[styles.progressTrack, { backgroundColor: theme.rangeTrack }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.round(progressRatio * 100)}%`,
                        backgroundColor: theme.accent,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>

            <View style={[styles.splitRight, { borderLeftColor: theme.border }]}>
              <Text style={[styles.metaLabel, { color: theme.textMuted }]}>Target selesai</Text>
              <Text style={[styles.expValue, { color: theme.accent }]}>+{exp.totalExp} XP</Text>
              <Text
                style={[
                  styles.expSubLabel,
                  { color: exp.bonusExp > 0 ? theme.cyan : theme.textMuted },
                ]}
                numberOfLines={1}
              >
                {expSub}
              </Text>
            </View>
          </View>

          {/* 3. DIRECT MANIPULATION SLIDER (10 mnt · 50 mnt · 90 mnt) + PRIMARY ACTION */}
          <View
            style={[
              styles.sliderCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.sliderHeaderRow}>
              <Text style={[styles.sliderLabel, { color: theme.textSub }]}>
                Atur durasi langsung
              </Text>
              <TouchableOpacity
                style={styles.minsValueBtn}
                onPress={() => {
                  if (!focus.isRunning) setIsCustomModalOpen(true);
                }}
                disabled={focus.isRunning}
                activeOpacity={0.75}
              >
                <Text style={[styles.minsValueText, { color: theme.accent }]}>
                  {focus.durationMinutes} menit
                </Text>
                <SlidersHorizontal size={12} color={theme.accent} />
              </TouchableOpacity>
            </View>

            <FocusDurationSlider
              value={focus.durationMinutes}
              min={10}
              max={90}
              step={5}
              disabled={focus.isRunning}
              onChange={(m) => dispatch(setDuration(m))}
            />

            <View style={styles.ctaRow}>
              <TouchableOpacity
                style={[
                  styles.primaryCta,
                  {
                    backgroundColor: focus.isRunning ? theme.ctaPauseBg : theme.ctaBg,
                  },
                ]}
                onPress={handleTogglePlay}
                activeOpacity={0.86}
              >
                {focus.isRunning ? (
                  <Pause size={16} color={theme.ctaPauseText} fill={theme.ctaPauseText} />
                ) : (
                  <Play size={16} color={theme.ctaText} fill={theme.ctaText} />
                )}
                <Text
                  style={[
                    styles.primaryCtaText,
                    { color: focus.isRunning ? theme.ctaPauseText : theme.ctaText },
                  ]}
                >
                  {focus.isRunning ? 'Jeda sesi fokus' : 'Mulai sesi fokus'}
                </Text>
              </TouchableOpacity>

              {canReset ? (
                <TouchableOpacity
                  style={[
                    styles.resetBtn,
                    { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                  ]}
                  onPress={handleResetTimer}
                  activeOpacity={0.8}
                  accessibilityLabel="Reset timer fokus"
                >
                  <RotateCcw size={17} color={theme.textSub} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* 4. WIDE ROUNDED-RECTANGLE WEEKLY STUDY BAR CHART (Values Above Every Bar) */}
          <WeeklyStudyChart dailyFocusMinutes={dailyFocusMinutes} />

          {/* 5. LINKED TASK SUBTASKS (When a task is linked) */}
          {activeTask ? (
            <FocusSubtaskList
              subtasks={activeTask.subtasks || []}
              onToggleSubtask={handleToggleSubtask}
              newSubtaskTitle={newSubtaskTitle}
              onChangeNewSubtaskTitle={setNewSubtaskTitle}
              onAddNewSubtask={handleAddNewSubtask}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Modals */}
      <TaskPickerModal
        visible={isTaskPickerOpen}
        onClose={() => setIsTaskPickerOpen(false)}
        activeTaskId={focus.activeTaskId}
        tasks={tasks}
        subjects={subjects}
        onSelectTask={(id) => dispatch(setActiveTask({ taskId: id }))}
        onClearTask={() => dispatch(clearActiveTask())}
      />

      <CustomDurationModal
        visible={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        customInputText={customInputText}
        onChangeCustomInputText={setCustomInputText}
        onApplyCustomMinutes={handleApplyCustomMinutes}
      />

      <FocusCelebrationOverlay
        visible={sessionCompletedCelebration}
        reward={celebrationReward}
        onComplete={handleCloseCelebration}
      />

      <ActionFeedbackToast
        visible={toast.visible}
        message={toast.message}
        subMessage={toast.subMessage}
        type={toast.type}
        onDismiss={() => setToast((prev) => ({ ...prev, visible: false }))}
        topOffset={topPadding + 8}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  waveCenter: {
    alignItems: 'center',
  },
  waveTitleBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  waveTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  waveSub: {
    fontSize: 12,
    color: '#D6ECFF',
    marginTop: 1,
  },
  bodyWrap: {
    paddingHorizontal: 20,
    marginTop: 6,
    gap: 12,
  },
  celebrationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  celebrationText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  splitCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  splitLeft: {
    flex: 1,
    paddingRight: 12,
  },
  splitRight: {
    flex: 1,
    paddingLeft: 14,
    borderLeftWidth: 1,
    alignItems: 'flex-end',
  },
  metaLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  timerDigits: {
    fontSize: 28,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  progressTrack: {
    marginTop: 8,
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  expValue: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  expSubLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  sliderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  sliderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  minsValueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  minsValueText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  primaryCta: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: {
    fontSize: 13.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  resetBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default FocusScreen;
