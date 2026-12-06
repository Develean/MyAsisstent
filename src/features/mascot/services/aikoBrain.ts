import { ScheduleWithSubject, ExamWithSubject } from '../../schedule/scheduleSlice';
import { TaskWithSubtasks } from '../../tasks/taskSlice';
import { DeterministicDetector } from '../../scheduler/services/deterministicDetector';
import { ScheduleSlot, TaskDeadline } from '../../scheduler/types/schedulerTypes';
import { formatIndonesianFullDate } from '../../../shared/utils/dateUtils';

export type AikoMood =
  | 'normal'
  | 'happy'
  | 'sparkle'
  | 'surprised'
  | 'sad'
  | 'sleep'
  | 'giggle'
  | 'love'
  | 'dizzy';

export type AikoActionType =
  | 'resolve_conflicts'
  | 'navigate_tab'
  | 'start_focus_task'
  | 'start_focus'
  | 'open_voice'
  | 'open_tasks'
  | 'open_exam';

export interface AikoAction {
  type: AikoActionType;
  label: string;
  tab?: string;
  taskId?: number;
  examId?: number;
  minutes?: number;
}

export type AikoPose =
  | 'fokus'
  | 'sedih'
  | 'semangat'
  | 'senang'
  | 'merayakan'
  | 'tidur'
  | 'catatan'
  | 'diam';

export interface AikoProactiveBrief {
  id: string;
  priority: number;
  categoryTag: string;
  badge: string;
  headline: string;
  metaText?: string;
  message: string;
  mood: AikoMood;
  pose: AikoPose;
  /** Progressive deadline annoyance intensity (0 = calm .. 1 = furious/H-0 or overdue) */
  annoyanceLevel?: number;
  cardBg: string;
  cardBorder: string;
  tagColor: string;
  badgeBg: string;
  badgeText: string;
  subTextColor: string;
  btnBg: string;
  cardPressAction?: AikoAction;
  primaryAction?: AikoAction;
  secondaryAction?: AikoAction;
}

export interface AikoBrainInput {
  userName?: string;
  streakDays?: number;
  currentLevel?: number;
  currentExp?: number;
  maxExp?: number;
  schedules: ScheduleWithSubject[];
  tasks: TaskWithSubtasks[];
  exams: ExamWithSubject[];
  now?: Date;
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad2 = (n: number) => String(n).padStart(2, '0');

const formatDateLocal = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const parseTimeToMinutes = (hhmm?: string): number => {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};

/**
 * Checks if a schedule applies to a given calendar date (supports both recurring weekly & one-off specificDate).
 */
export const doesScheduleMatchDate = (
  sch: ScheduleWithSubject,
  dayName: string,
  dateYYYYMMDD: string
): boolean => {
  if (sch.specificDate) {
    return sch.specificDate === dateYYYYMMDD;
  }
  return sch.dayOfWeek === dayName;
};

/**
 * Computes progressive deadline annoyance intensity (0 = calm .. 1 = very annoyed)
 * as an exam deadline approaches:
 * - <= 0 days (today/overdue): 1.00
 * - 1 day (H-1 tomorrow):      0.86
 * - 2 days (H-2):              0.68
 * - 3 days (H-3):              0.52
 * - 4..5 days:                 0.32
 * - 6..7 days:                 0.18
 * - > 7 days:                  0.00
 */
export const computeDeadlineAnnoyance = (daysLeft: number): number => {
  if (!Number.isFinite(daysLeft)) return 0;
  if (daysLeft <= 0) return 1.0;
  if (daysLeft === 1) return 0.86;
  if (daysLeft === 2) return 0.68;
  if (daysLeft === 3) return 0.52;
  if (daysLeft <= 5) return 0.32;
  if (daysLeft <= 7) return 0.18;
  return 0;
};

export const computeTaskDeadlineAnnoyance = (diffHours: number): number => {
  if (!Number.isFinite(diffHours)) return 0;
  if (diffHours <= 0) return 1.0;
  if (diffHours <= 12) return 0.9;
  if (diffHours <= 24) return 0.78;
  if (diffHours <= 48) return 0.58;
  if (diffHours <= 72) return 0.42;
  if (diffHours <= 120) return 0.25;
  return 0.1;
};

/**
 * Pure proactive intelligence engine for Aiko (cheerful, relaxed student AI mascot).
 * Computes prioritized unified Hero Card states & dynamic actions from live app data.
 */
export const buildAikoProactiveBriefs = (input: AikoBrainInput): AikoProactiveBrief[] => {
  const now = input.now || new Date();
  const name = (input.userName || '').trim().split(' ')[0] || 'Teman';
  const todayDay = DAY_NAMES[now.getDay()];
  const todayDate = formatDateLocal(now);
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const briefs: AikoProactiveBrief[] = [];

  // 1. Detect schedule conflicts across current schedules
  const slots: ScheduleSlot[] = input.schedules.map((s) => ({
    id: s.id,
    dayOfWeek: s.specificDate || s.dayOfWeek,
    startTime: s.startTime,
    endTime: s.endTime || '09:00',
    subjectName: s.subject?.name || 'Mapel',
  }));
  const taskDeadlines: TaskDeadline[] = input.tasks.map((t) => ({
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
  const conflicts = DeterministicDetector.detectConflicts(slots, taskDeadlines);
  const overlapConflicts = conflicts.filter((c) => c.type === 'OVERLAP');

  if (overlapConflicts.length > 0) {
    briefs.push({
      id: 'conflict',
      priority: 100,
      categoryTag: 'BENTROK JADWAL',
      badge: `${overlapConflicts.length} Tabrakan`,
      headline: `Ada ${overlapConflicts.length} Jadwal Bentrok`,
      metaText: 'Aiko bisa bantu rapikan otomatis',
      message: `Eh ${name}, aku nemu ${overlapConflicts.length} jadwal yang waktunya tabrakan nih! Mau aku bantu rapikan otomatis sekarang?`,
      mood: 'surprised',
      pose: 'sedih',
      cardBg: '#FEF2F2',
      cardBorder: '#FECACA',
      tagColor: '#DC2626',
      badgeBg: '#DC2626',
      badgeText: '#FFFFFF',
      subTextColor: '#991B1B',
      btnBg: '#DC2626',
      primaryAction: {
        type: 'resolve_conflicts',
        label: 'Rapikan Jadwal',
      },
      secondaryAction: {
        type: 'navigate_tab',
        tab: 'Jadwal',
        label: 'Lihat Jadwal',
      },
    });
  }

  // 2. Live today's schedules (ongoing OR nearest upcoming class)
  const todaySchedules = input.schedules
    .filter((s) => doesScheduleMatchDate(s, todayDay, todayDate))
    .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

  const ongoingClass = todaySchedules.find((s) => {
    const start = parseTimeToMinutes(s.startTime);
    const end = parseTimeToMinutes(s.endTime || '09:00');
    return nowMins >= start && nowMins < end;
  });

  if (ongoingClass) {
    const minsLeft = Math.max(1, parseTimeToMinutes(ongoingClass.endTime || '09:00') - nowMins);
    const roomInfo = ongoingClass.subject?.room ? ` · ${ongoingClass.subject.room}` : '';
    briefs.push({
      id: `ongoing_${ongoingClass.id}`,
      priority: 95,
      categoryTag: 'SEDANG BERLANGSUNG',
      badge: `Sisa ${minsLeft} Menit`,
      headline: ongoingClass.subject?.name || 'Jadwal Belajar',
      metaText: `${ongoingClass.startTime} - ${ongoingClass.endTime}${roomInfo}`,
      message: `Kelas ${ongoingClass.subject?.name || 'belajar'} lagi jalan${roomInfo ? ` di ${ongoingClass.subject?.room}` : ''} (sisa ${minsLeft} menit lagi). Fokus santai ya, ${name}!`,
      mood: 'sparkle',
      pose: 'fokus',
      cardBg: '#F0FDF4',
      cardBorder: '#BBF7D0',
      tagColor: '#15803D',
      badgeBg: '#16A34A',
      badgeText: '#FFFFFF',
      subTextColor: '#166534',
      btnBg: '#15803D',
      cardPressAction: { type: 'navigate_tab', tab: 'Jadwal', label: 'Jadwal' },
      primaryAction: {
        type: 'navigate_tab',
        tab: 'Jadwal',
        label: 'Cek Jadwal Hari Ini',
      },
    });
  } else {
    const nextClass = todaySchedules.find((s) => parseTimeToMinutes(s.startTime) > nowMins);
    if (nextClass) {
      const diffMins = parseTimeToMinutes(nextClass.startTime) - nowMins;
      const roomInfo = nextClass.subject?.room ? ` · ${nextClass.subject.room}` : '';
      const timeLabel =
        diffMins < 60
          ? `${diffMins} menit lagi`
          : `${Math.floor(diffMins / 60)} jam ${diffMins % 60 > 0 ? `${diffMins % 60} mnt ` : ''}lagi`;
      const isSoon = diffMins <= 45;
      briefs.push({
        id: `upcoming_${nextClass.id}`,
        priority: isSoon ? 92 : 84,
        categoryTag: 'JADWAL TERDEKAT',
        badge: isSoon ? 'Sebentar Lagi!' : timeLabel,
        headline: nextClass.subject?.name || 'Jadwal Berikutnya',
        metaText: `${todayDay}, ${nextClass.startTime} - ${nextClass.endTime}${roomInfo}`,
        message: isSoon
          ? `Hei ${name}, ${timeLabel} ada ${nextClass.subject?.name} jam ${nextClass.startTime}! Siap-siap yuk~`
          : `Jadwal terdekatmu hari ini: ${nextClass.subject?.name} jam ${nextClass.startTime} (${timeLabel}). Santai dulu, nanti aku ingetin!`,
        mood: isSoon ? 'surprised' : 'happy',
        pose: isSoon ? 'semangat' : 'catatan',
        cardBg: isSoon ? '#FFFBEB' : '#EFF6FF',
        cardBorder: isSoon ? '#FDE68A' : '#BFDBFE',
        tagColor: isSoon ? '#B45309' : '#1D4ED8',
        badgeBg: isSoon ? '#D97706' : '#2563EB',
        badgeText: '#FFFFFF',
        subTextColor: isSoon ? '#92400E' : '#1E40AF',
        btnBg: isSoon ? '#D97706' : '#2563EB',
        cardPressAction: { type: 'navigate_tab', tab: 'Jadwal', label: 'Jadwal' },
        primaryAction: {
          type: 'navigate_tab',
          tab: 'Jadwal',
          label: 'Lihat Jadwal',
        },
      });
    }
  }

  // 3. Nearest Upcoming Exam (Unified Hero Exam Style!)
  const upcomingExams = input.exams
    .filter((e) => e.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  if (upcomingExams.length > 0) {
    const nearestExam = upcomingExams[0];
    const isCritical = nearestExam.daysLeft <= 1;
    const isWarning = nearestExam.daysLeft >= 2 && nearestExam.daysLeft <= 3;
    const isNotice = nearestExam.daysLeft >= 4 && nearestExam.daysLeft <= 7;
    const urgencyLabel =
      nearestExam.daysLeft === 0
        ? 'Hari Ini!'
        : nearestExam.daysLeft === 1
          ? 'H-1 Besok!'
          : `H-${nearestExam.daysLeft} (${nearestExam.daysLeft} Hari Lagi)`;
    const displayTitle = nearestExam.subject?.name
      ? `${nearestExam.subject.name} - ${nearestExam.title}`
      : nearestExam.title;

    const examAnnoyance = computeDeadlineAnnoyance(nearestExam.daysLeft);

    briefs.push({
      id: `exam_${nearestExam.id}`,
      priority: isCritical ? 90 : isWarning ? 86 : 75,
      categoryTag: 'JADWAL UJIAN',
      badge: urgencyLabel,
      headline: displayTitle,
      metaText: formatIndonesianFullDate(nearestExam.examDate),
      message:
        nearestExam.daysLeft === 0
          ? `Hari ini ada ${displayTitle}! Tarik napas santai, kamu pasti bisa ${name}!`
          : `${nearestExam.daysLeft} hari lagi ada ${displayTitle}. Yuk review materi tipis-tipis bareng Aiko biar makin pede!`,
      mood: isCritical ? 'surprised' : isWarning ? 'sparkle' : 'happy',
      pose: examAnnoyance > 0 ? 'fokus' : 'senang',
      annoyanceLevel: examAnnoyance,
      cardBg: isCritical ? '#FEF2F2' : isWarning ? '#FFFBEB' : isNotice ? '#EFF6FF' : '#ECFDF5',
      cardBorder: isCritical ? '#FECACA' : isWarning ? '#FDE68A' : isNotice ? '#BFDBFE' : '#A7F3D0',
      tagColor: isCritical ? '#DC2626' : isWarning ? '#D97706' : isNotice ? '#2563EB' : '#059669',
      badgeBg: isCritical ? '#DC2626' : isWarning ? '#F59E0B' : isNotice ? '#2563EB' : '#10B981',
      badgeText: '#FFFFFF',
      subTextColor: isCritical ? '#991B1B' : isWarning ? '#92400E' : isNotice ? '#1E40AF' : '#065F46',
      btnBg: isCritical ? '#DC2626' : isWarning ? '#D97706' : isNotice ? '#2563EB' : '#059669',
      cardPressAction: { type: 'open_exam', examId: nearestExam.id, label: 'Detail Ujian' },
      primaryAction: {
        type: 'start_focus',
        minutes: 25,
        label: 'Review Materi Ujian',
      },
    });
  }

  // 4. Urgent / Nearest Pending Task
  const pendingTasks = input.tasks
    .filter((t) => !t.isCompleted)
    .sort((a, b) => new Date(a.deadlineDate).getTime() - new Date(b.deadlineDate).getTime());

  if (pendingTasks.length > 0) {
    const nearestTask = pendingTasks[0];
    const diffHours = Math.round(
      (new Date(nearestTask.deadlineDate).getTime() - now.getTime()) / (1000 * 60 * 60)
    );
    const isUrgent = nearestTask.priority === 'urgent' || diffHours <= 24;
    const duePhrase =
      diffHours < 0
        ? 'udah lewat tenggatnya'
        : diffHours <= 3
          ? 'tinggal beberapa jam lagi'
          : diffHours <= 24
            ? 'kurang dari sehari lagi'
            : 'udah siap dicicil';

    const taskAnnoyance = computeTaskDeadlineAnnoyance(diffHours);

    briefs.push({
      id: `task_${nearestTask.id}`,
      priority: isUrgent ? 88 : 72,
      categoryTag: isUrgent ? 'TUGAS MEPET' : 'TARGET TUGAS',
      badge: isUrgent ? 'Penting' : `${pendingTasks.length} Tugas Aktif`,
      headline: nearestTask.title,
      metaText: `Tenggat ${duePhrase}`,
      message: `Tugas "${nearestTask.title}" ${duePhrase} lho, ${name}! Mau langsung kita cicil 25 menit bareng Aiko?`,
      mood: diffHours < 0 ? 'sad' : isUrgent ? 'surprised' : 'normal',
      pose: 'fokus',
      annoyanceLevel: taskAnnoyance,
      cardBg: isUrgent ? '#FFF1F2' : '#EFF6FF',
      cardBorder: isUrgent ? '#FECDD3' : '#BFDBFE',
      tagColor: isUrgent ? '#E11D48' : '#1D4ED8',
      badgeBg: isUrgent ? '#E11D48' : '#2563EB',
      badgeText: '#FFFFFF',
      subTextColor: isUrgent ? '#9F1239' : '#1E40AF',
      btnBg: isUrgent ? '#E11D48' : '#2563EB',
      cardPressAction: { type: 'open_tasks', label: 'Semua Tugas' },
      primaryAction: {
        type: 'start_focus_task',
        taskId: nearestTask.id,
        label: 'Cicil Sekarang',
      },
    });
  }

  // 5. Time-of-day cheerful greeting + streak/EXP motivation (always present as fallback & tap rotation)
  const hour = now.getHours();
  const expLeft = Math.max(0, (input.maxExp || 100) - (input.currentExp || 0));

  if (hour >= 22 || hour < 5) {
    briefs.push({
      id: 'late_night',
      priority: 65,
      categoryTag: 'AIKO · ISTIRAHAT',
      badge: 'Sudah Malam',
      headline: `Jangan begadang ya, ${name}~`,
      metaText: 'Istirahat cukup bikin hafalan makin nempel',
      message: `Udah malem nih, ${name}~ Jangan begadang kelamaan ya, besok kita lanjut belajar lagi bareng Aiko!`,
      mood: 'sleep',
      pose: 'tidur',
      cardBg: '#EEF2FF',
      cardBorder: '#C7D2FE',
      tagColor: '#4338CA',
      badgeBg: '#4F46E5',
      badgeText: '#FFFFFF',
      subTextColor: '#3730A3',
      btnBg: '#4F46E5',
      primaryAction: {
        type: 'open_voice',
        label: 'Ngobrol sama Aiko',
      },
    });
  } else {
    const greeting =
      hour < 11
        ? `Pagi ${name}!`
        : hour < 15
          ? `Siang ${name}!`
          : hour < 18
            ? `Sore ${name}!`
            : `Malam ${name}!`;
    const streakNote =
      (input.streakDays || 0) > 0
        ? `Streak ${input.streakDays} hari kamu kece banget! Tinggal ${expLeft} EXP lagi naik ke Level ${(input.currentLevel || 1) + 1}.`
        : `Semua jadwal & tugas masih aman terkendali. Mau atur jadwal baru atau mulai 1 sesi fokus biar streak nyala?`;

    briefs.push({
      id: 'greeting_daily',
      priority: 60,
      categoryTag: 'AIKO · TEMAN BELAJAR',
      badge: (input.streakDays || 0) > 0 ? `Streak ${input.streakDays} Hari` : 'Siap Bantu',
      headline: greeting,
      metaText: streakNote,
      message: `${greeting} ${streakNote}`,
      mood: (input.streakDays || 0) > 0 ? 'happy' : 'normal',
      pose: (input.streakDays || 0) > 0 ? 'merayakan' : 'diam',
      cardBg: '#EFF6FF',
      cardBorder: '#BFDBFE',
      tagColor: '#1D4ED8',
      badgeBg: '#2563EB',
      badgeText: '#FFFFFF',
      subTextColor: '#1E40AF',
      btnBg: '#2563EB',
      primaryAction: {
        type: 'start_focus',
        minutes: 25,
        label: 'Mulai Fokus 25 Menit',
      },
    });
  }

  briefs.sort((a, b) => b.priority - a.priority);
  return briefs;
};

/**
 * Dynamic companion status for Aiko on FocusScreen.
 */
export const getAikoFocusBrief = (params: {
  isRunning: boolean;
  remainingSeconds: number;
  durationMinutes: number;
  activeTaskTitle?: string | null;
  justCompleted: boolean;
}): { mood: AikoMood; badge: string; message: string } => {
  if (params.justCompleted) {
    return {
      mood: 'sparkle',
      badge: 'Sesi Tuntas!',
      message: 'Yeay keren banget! +10 EXP masuk kantong. Minum air dulu bentar yuk~',
    };
  }

  const totalSec = Math.max(60, (params.durationMinutes || 25) * 60);
  const ratioDone = (totalSec - params.remainingSeconds) / totalSec;

  if (params.isRunning) {
    if (ratioDone >= 0.75) {
      return {
        mood: 'sparkle',
        badge: 'Dikit Lagi!',
        message: params.activeTaskTitle
          ? `Tanggung dikit lagi kelar nih buat "${params.activeTaskTitle}"! Aku temenin sampai bunyi~`
          : 'Dikit lagi finish nih! Tahan fokusnya ya, kamu hebat!',
      };
    }
    return {
      mood: 'happy',
      badge: 'Aiko Nemenin',
      message: params.activeTaskTitle
        ? `Santai tapi fokus ya ngerjain "${params.activeTaskTitle}". Aku jagain waktunya!`
        : 'Mode fokus nyala! Singkirkan distraksi dulu, aku temenin dari sini~',
    };
  }

  return {
    mood: 'normal',
    badge: 'Siap Mulai?',
    message: params.activeTaskTitle
      ? `Mau mulai nyicil "${params.activeTaskTitle}" sekarang? Pencet mulai, aku temenin!`
      : 'Pilih durasi santaimu, terus pencet mulai. Biar Aiko yang jagain timer-nya!',
  };
};
