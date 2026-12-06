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
import {
  Play,
  Pause,
  RotateCcw,
  ChevronDown,
  SlidersHorizontal,
  CheckCircle2,
  BookOpen,
} from 'lucide-react-native';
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
import { CATEGORY_MAP, MicroBook } from '../learn/data/mockBooks';
import { BookReadingStatus } from '../learn/services/bookProgress';
import { TopicBookIllustration } from '../learn/components/TopicBookIllustration';

export interface FocusSyncedBook {
  book: MicroBook;
  status: BookReadingStatus;
  readChaptersCount: number;
}

export interface FocusScreenProps {
  /** Shared masthead rendered by LearnHubScreen so Pustaka & Fokus align without layout jump */
  embeddedHeader?: React.ReactNode;
  /** Synced active or next-up micro-book from Belajar Pustaka */
  companionBook?: FocusSyncedBook | null;
  /** Overall Belajar catalog reading completion stats */
  readingStats?: { completed: number; total: number };
  /** Opens a micro-book directly while keeping the focus session alive */
  onOpenBook?: (book: MicroBook) => void;
  /** Switches to the Pustaka section */
  onOpenPustaka?: () => void;
}

export const FocusScreen: React.FC<FocusScreenProps> = ({
  embeddedHeader,
  companionBook,
  readingStats,
  onOpenBook,
  onOpenPustaka,
}) => {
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
  const isEmbedded = Boolean(embeddedHeader);
  const topPadding = layout.getTopPadding(isEmbedded ? 10 : 6);
  const bottomScrollPadding = layout.bottomScrollPadding;

  const focusStatusMeta = sessionCompletedCelebration
    ? {
        label: 'Tuntas',
        bg: theme.dark ? 'rgba(34, 197, 94, 0.24)' : 'rgba(220, 252, 231, 0.94)',
        text: theme.dark ? '#86EFAC' : '#15803D',
        dot: '#22C55E',
      }
    : focus.isRunning
      ? {
          label: 'Aktif',
          bg: theme.dark ? 'rgba(34, 197, 94, 0.22)' : 'rgba(220, 252, 231, 0.94)',
          text: theme.dark ? '#86EFAC' : '#15803D',
          dot: '#22C55E',
        }
      : {
          label: 'Siap',
          bg: theme.dark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.72)',
          text: theme.dark ? '#7DD3FC' : '#1D4ED8',
          dot: '#2563EB',
        };

  const heroBg = theme.dark ? '#162544' : '#DCE9FF';
  const heroOutline = theme.dark ? 'rgba(191, 219, 254, 0.26)' : 'rgba(14, 27, 51, 0.22)';
  const heroTitleColor = theme.dark ? '#F1F5FF' : '#121D33';
  const heroSubColor = theme.dark ? '#CBD5E1' : '#334155';

  const companionCat = companionBook ? CATEGORY_MAP[companionBook.book.category] : null;
  const companionCta =
    companionBook?.status === 'reading'
      ? 'LANJUT'
      : companionBook?.status === 'completed'
        ? 'ULANG'
        : 'BACA';

  const renderEmbeddedHeroCard = () => (
    <View style={styles.heroSlotWrap}>
      {/* Signature offset dark-ink wireframe outline matching Belajar BookDiscoveryCard */}
      <View
        pointerEvents="none"
        style={[
          styles.heroWireframeBack,
          { borderColor: heroOutline },
        ]}
      />

      <View style={[styles.heroCardSurface, { backgroundColor: heroBg }]}>
        {/* Top Row: Subject / Task selector pill left + Live status pill right */}
        <View style={styles.heroTopRow}>
          <TouchableOpacity
            style={[
              styles.heroTagPill,
              {
                backgroundColor: theme.dark
                  ? 'rgba(255,255,255,0.1)'
                  : 'rgba(255,255,255,0.74)',
              },
            ]}
            onPress={() => {
              triggerHaptic('selection');
              setIsTaskPickerOpen(true);
            }}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Pilih tugas atau sesi fokus"
          >
            <View style={[styles.heroTagDot, { backgroundColor: theme.accent }]} />
            <Text
              style={[
                styles.heroTagText,
                { color: theme.dark ? '#E2E8F0' : '#1E293B' },
              ]}
              numberOfLines={1}
            >
              {getTaskSubjectName(activeTask)}
            </Text>
            <ChevronDown size={13} color={theme.dark ? '#CBD5E1' : '#334155'} strokeWidth={2.4} />
          </TouchableOpacity>

          <View style={[styles.heroStatusPill, { backgroundColor: focusStatusMeta.bg }]}>
            {sessionCompletedCelebration ? (
              <CheckCircle2 size={11} color={focusStatusMeta.text} strokeWidth={2.5} />
            ) : (
              <View style={[styles.heroStatusDot, { backgroundColor: focusStatusMeta.dot }]} />
            )}
            <Text style={[styles.heroStatusText, { color: focusStatusMeta.text }]}>
              {focusStatusMeta.label}
            </Text>
          </View>
        </View>

        {/* Center Stage: Live Aiko + Crisp Tabular Timer & Target EXP */}
        <View style={styles.heroMainRow}>
          <View
            style={[
              styles.aikoHalo,
              {
                backgroundColor: theme.dark
                  ? 'rgba(56, 189, 248, 0.12)'
                  : 'rgba(255, 255, 255, 0.56)',
              },
            ]}
          >
            <AikoLiveAvatar
              size={84}
              onDark={theme.dark}
              pose={aikoPose}
              mood={aikoFocus.mood}
            />
          </View>

          <View style={styles.heroTimerCol}>
            <Text style={[styles.heroTimerCaption, { color: heroSubColor }]}>
              Timer fokus
            </Text>
            <Text style={[styles.heroTimerDigits, { color: heroTitleColor }]}>
              {timeString}
            </Text>
            <Text style={[styles.heroTaskSubtitle, { color: heroSubColor }]} numberOfLines={1}>
              {activeTask ? activeTask.title : 'Ketuk tag di atas untuk hubungkan tugas'}
            </Text>
          </View>
        </View>

        {/* Progress track when session is active/paused mid-way */}
        {progressRatio > 0 ? (
          <View
            style={[
              styles.heroProgressTrack,
              {
                backgroundColor: theme.dark
                  ? 'rgba(255,255,255,0.12)'
                  : 'rgba(14,27,51,0.1)',
              },
            ]}
          >
            <View
              style={[
                styles.heroProgressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: theme.accent,
                },
              ]}
            />
          </View>
        ) : null}

        {/* Bottom Meta Strip: Target EXP + Bonus note */}
        <View
          style={[
            styles.heroFooterStrip,
            {
              backgroundColor: theme.dark
                ? 'rgba(13, 22, 40, 0.55)'
                : 'rgba(255, 255, 255, 0.68)',
              borderColor: theme.dark
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(14,27,51,0.06)',
            },
          ]}
        >
          <View style={styles.heroFooterLeft}>
            <Text style={[styles.heroFooterLabel, { color: heroSubColor }]}>
              Target selesai
            </Text>
            <Text style={[styles.heroFooterNote, { color: theme.dark ? '#94A3B8' : '#475569' }]}>
              {expSub}
            </Text>
          </View>
          <View
            style={[
              styles.heroExpBadge,
              {
                backgroundColor: theme.dark ? '#0F1A2E' : '#FFFFFF',
                borderColor: theme.dark
                  ? 'rgba(255,255,255,0.14)'
                  : 'rgba(15,23,42,0.06)',
              },
            ]}
          >
            <Text style={[styles.heroExpBadgeText, { color: theme.accent }]}>
              +{exp.totalExp} XP
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderCompanionBookCard = () => {
    if (!companionBook || !companionCat || !onOpenBook) return null;
    const { book, status, readChaptersCount } = companionBook;
    const bookProgressRatio =
      status === 'completed'
        ? 1
        : status === 'reading' && book.chapters.length > 0
          ? Math.max(0.18, Math.min(0.95, readChaptersCount / book.chapters.length))
          : 0;

    return (
      <View
        style={[
          styles.companionCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.companionHeaderRow}>
          <View style={styles.companionTitleWrap}>
            <BookOpen size={14} color={theme.accent} strokeWidth={2.2} />
            <Text style={[styles.companionHeaderTitle, { color: theme.text }]}>
              {status === 'reading' ? 'Lanjut baca saat fokus' : 'Bacaan pendamping fokus'}
            </Text>
          </View>
          {readingStats ? (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic('selection');
                onOpenPustaka?.();
              }}
              style={[styles.companionCountPill, { backgroundColor: theme.accentSoft }]}
              activeOpacity={0.82}
            >
              <Text style={[styles.companionCountText, { color: theme.accentSoftText }]}>
                {readingStats.completed}/{readingStats.total} buku
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic('light');
            onOpenBook(book);
          }}
          activeOpacity={0.86}
          style={[
            styles.companionBookRow,
            {
              backgroundColor: theme.dark ? companionCat.cardBgDark : companionCat.cardBgLight,
              borderColor: theme.dark ? companionCat.inkOutlineDark : 'rgba(14,27,51,0.07)',
            },
          ]}
        >
          <View
            style={[
              styles.companionThumb,
              {
                backgroundColor: theme.dark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(255,255,255,0.68)',
              },
            ]}
          >
            <TopicBookIllustration
              category={book.category}
              variant={book.illustrationVariant}
              size={38}
            />
          </View>

          <View style={styles.companionInfo}>
            <View style={styles.companionMetaRow}>
              <View style={[styles.companionCatDot, { backgroundColor: companionCat.accent }]} />
              <Text
                style={[
                  styles.companionCatLabel,
                  { color: theme.dark ? '#CBD5E1' : '#334155' },
                ]}
              >
                {companionCat.shortLabel} ·{' '}
                {status === 'reading'
                  ? `Bab ${Math.max(1, readChaptersCount)}/${book.chapters.length}`
                  : status === 'completed'
                    ? 'Selesai'
                    : `${book.chapters.length} bab · ${book.readMinutes} mnt`}
              </Text>
            </View>
            <Text
              style={[
                styles.companionBookTitle,
                { color: theme.dark ? '#F1F5FF' : '#121D33' },
              ]}
              numberOfLines={1}
            >
              {book.title}
            </Text>
            {bookProgressRatio > 0 ? (
              <View
                style={[
                  styles.companionProgressTrack,
                  {
                    backgroundColor: theme.dark
                      ? 'rgba(255,255,255,0.12)'
                      : 'rgba(14,27,51,0.1)',
                  },
                ]}
              >
                <View
                  style={[
                    styles.companionProgressFill,
                    {
                      width: `${Math.round(bookProgressRatio * 100)}%`,
                      backgroundColor:
                        status === 'completed' ? '#22C55E' : companionCat.accent,
                    },
                  ]}
                />
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.companionCtaPill,
              {
                backgroundColor: theme.dark ? '#0F1A2E' : '#FFFFFF',
                borderColor: theme.dark
                  ? 'rgba(255,255,255,0.14)'
                  : 'rgba(15,23,42,0.06)',
              },
            ]}
          >
            <Text
              style={[
                styles.companionCtaText,
                { color: theme.dark ? '#F1F5FF' : '#0E1B33' },
              ]}
            >
              {companionCta}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.safeArea,
        { backgroundColor: theme.canvas, paddingTop: isEmbedded ? topPadding : 0 },
      ]}
    >
      <ScrollView
        contentContainerStyle={
          isEmbedded
            ? [
                styles.embeddedScrollContent,
                layout.contentFrameStyle,
                {
                  paddingHorizontal: layout.horizontalPadding,
                  paddingBottom: bottomScrollPadding,
                },
              ]
            : { paddingBottom: bottomScrollPadding }
        }
        showsVerticalScrollIndicator={false}
      >
        {isEmbedded ? (
          <>
            {embeddedHeader}
            {renderEmbeddedHeroCard()}
          </>
        ) : (
          /* Standalone fallback: original WaterWaveHeader */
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
        )}

        {/* BODY CONTENT */}
        <View
          style={
            isEmbedded
              ? styles.embeddedBodyWrap
              : [
                  styles.bodyWrap,
                  layout.contentFrameStyle,
                  { paddingHorizontal: layout.horizontalPadding },
                ]
          }
        >
          {/* Standalone-only split card (embedded mode integrates Timer & EXP into the Pastel Hero Card) */}
          {!isEmbedded ? (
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
          ) : null}

          {/* DIRECT MANIPULATION SLIDER (10 mnt · 50 mnt · 90 mnt) + PRIMARY ACTION */}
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

          {/* SYNCED BELAJAR COMPANION BOOK CARD */}
          {renderCompanionBookCard()}

          {/* LINKED TASK SUBTASKS (When a task is linked) */}
          {activeTask ? (
            <FocusSubtaskList
              subtasks={activeTask.subtasks || []}
              onToggleSubtask={handleToggleSubtask}
              newSubtaskTitle={newSubtaskTitle}
              onChangeNewSubtaskTitle={setNewSubtaskTitle}
              onAddNewSubtask={handleAddNewSubtask}
            />
          ) : null}

          {/* WIDE ROUNDED-RECTANGLE WEEKLY STUDY BAR CHART (Values Above Every Bar) */}
          <WeeklyStudyChart dailyFocusMinutes={dailyFocusMinutes} />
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
  embeddedScrollContent: {
    paddingTop: 6,
    gap: 16,
  },
  embeddedBodyWrap: {
    gap: 14,
  },
  heroSlotWrap: {
    position: 'relative',
    marginTop: 4,
    marginBottom: 4,
    marginHorizontal: 3,
  },
  heroWireframeBack: {
    position: 'absolute',
    top: -4,
    left: -5,
    right: 6,
    bottom: 6,
    borderRadius: 22,
    borderWidth: 1.15,
    backgroundColor: 'transparent',
    transform: [{ rotate: '-1.6deg' }],
  },
  heroCardSurface: {
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingTop: 13,
    paddingBottom: 14,
    gap: 12,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    flexShrink: 1,
  },
  heroTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    includeFontPadding: false,
    flexShrink: 1,
  },
  heroStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    flexShrink: 0,
  },
  heroStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroStatusText: {
    fontSize: 11,
    fontWeight: '800',
    includeFontPadding: false,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  aikoHalo: {
    width: 96,
    height: 96,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTimerCol: {
    flex: 1,
    gap: 2,
  },
  heroTimerCaption: {
    fontSize: 11.5,
    fontWeight: '600',
    includeFontPadding: false,
  },
  heroTimerDigits: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1.1,
    lineHeight: 43,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  heroTaskSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    includeFontPadding: false,
  },
  heroProgressTrack: {
    height: 4.5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 99,
  },
  heroFooterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  heroFooterLeft: {
    flex: 1,
    gap: 1,
  },
  heroFooterLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  heroFooterNote: {
    fontSize: 11,
    fontWeight: '500',
    includeFontPadding: false,
  },
  heroExpBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 10,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  heroExpBadgeText: {
    fontSize: 12.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  companionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  companionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  companionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6.5,
    flex: 1,
  },
  companionHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    includeFontPadding: false,
  },
  companionCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  companionCountText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  companionBookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  companionThumb: {
    width: 50,
    height: 50,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  companionInfo: {
    flex: 1,
    gap: 3,
  },
  companionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  companionCatDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  companionCatLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  companionBookTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  companionProgressTrack: {
    height: 3.5,
    borderRadius: 99,
    overflow: 'hidden',
    marginTop: 2,
  },
  companionProgressFill: {
    height: '100%',
    borderRadius: 99,
  },
  companionCtaPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    flexShrink: 0,
  },
  companionCtaText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    includeFontPadding: false,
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
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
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
