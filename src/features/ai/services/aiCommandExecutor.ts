import { AppDispatch, RootState } from '../../../store/store';
import { addTask, updateTask, toggleTaskCompletion, deleteTask } from '../../tasks/taskSlice';
import {
  addSubject,
  updateSubject,
  addSchedule,
  updateSchedule,
  deleteSchedule,
  addExam,
  updateExam,
  deleteExam,
} from '../../schedule/scheduleSlice';
import { DeterministicDetector } from '../../scheduler/services/deterministicDetector';
import { ScheduleSlot } from '../../scheduler/types/schedulerTypes';
import { addNote } from '../../notes/noteSlice';
import {
  setCustomDuration,
  togglePlayPause,
  stopTimer,
  resetTimer,
} from '../../focus/focusSlice';
import { addExp, recordDailyActivity } from '../../user/userSlice';
import { autoGenerateSubtasks } from '../../tasks/subtaskEngine';
import { LocalDataRepository } from '../../../db/repository';
import { generateId } from '../../../shared/utils/idGenerator';
import {
  buildLocalDeadlineISO,
  calculateDaysLeft,
  getDateOnlyString,
  isValidDateString,
  formatDeadlineDisplay,
} from '../../../shared/utils/dateUtils';
import {
  AiVoiceToolCall,
  ConversationTurn,
  ParsedVoiceIntent,
  parseIndonesianVoiceCommand,
} from './voiceCommandParser';
import { CATEGORY_MAP, MOCK_MICRO_BOOKS } from '../../learn/data/mockBooks';
import {
  detectLearnCategory,
  isBookSearchRequestText,
  normalizeBookSearchQuery,
  searchMicroBooksForAi,
  wantsDirectOpenBook,
} from '../../learn/services/bookSearch';

export interface NavigateTabParams {
  section?: 'pustaka' | 'fokus';
  searchQuery?: string;
  category?: string;
  bookId?: string;
  nonce?: number;
}

export interface CommandExecutionOutcome {
  ok: boolean;
  summary: string;
  badge?: string;
  mutatedData?: boolean;
  hasConflict?: boolean;
  navigatedTab?: string;
  navigatedParams?: NavigateTabParams;
}

const detectScheduleOverlapWarning = (state: RootState): string | null => {
  const slots: ScheduleSlot[] = state.schedule.schedules.map((s) => ({
    id: s.id,
    dayOfWeek: s.specificDate || s.dayOfWeek,
    startTime: s.startTime,
    endTime: s.endTime || '09:00',
    subjectName: s.subject?.name || 'Mapel',
  }));
  const conflicts = DeterministicDetector.detectConflicts(slots, []).filter(
    (c) => c.type === 'OVERLAP'
  );
  if (conflicts.length === 0) return null;
  return `Catatan Aiko: ada ${conflicts.length} jadwal yang waktunya bentrok nih. Cek kartu Aiko di Beranda untuk rapikan otomatis ya!`;
};

const SUBJECT_PALETTE = [
  { color: '#2563EB', bgColor: '#DBEAFE' },
  { color: '#7C3AED', bgColor: '#EDE9FE' },
  { color: '#059669', bgColor: '#D1FAE5' },
  { color: '#D97706', bgColor: '#FEF3C7' },
  { color: '#DC2626', bgColor: '#FEE2E2' },
  { color: '#0891B2', bgColor: '#CFFAFE' },
];

const VALID_DAYS = new Set(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']);

const normalizeTime = (t?: string, fallback = '08:00'): string => {
  if (!t || typeof t !== 'string') return fallback;
  const m = t.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return fallback;
  const h = Math.max(0, Math.min(23, parseInt(m[1], 10)));
  const min = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
};

export interface CommandContextDeps {
  dispatch: AppDispatch;
  getState: () => RootState;
  onNavigateTab?: (tab: string, params?: NavigateTabParams) => void;
  onScheduleTaskNotification?: (taskId: number, title: string, deadlineISO: string) => void;
  onBackgroundDriveSync?: () => void;
}

/**
 * Finds an existing subject by fuzzy name or creates a new one cleanly in Redux + SQLite.
 */
const findOrCreateSubject = (
  subjectName: string,
  room: string,
  deps: CommandContextDeps
) => {
  const cleanName = subjectName.trim().slice(0, 60) || 'Mata Pelajaran';
  const existing = deps
    .getState()
    .schedule.subjects.find((s) => s.name.toLowerCase() === cleanName.toLowerCase());

  if (existing) {
    return existing;
  }

  const paletteIdx = deps.getState().schedule.subjects.length % SUBJECT_PALETTE.length;
  const palette = SUBJECT_PALETTE[paletteIdx];
  const newSubject = {
    id: generateId(),
    name: cleanName,
    room: room.trim().slice(0, 40),
    color: palette.color,
    bgColor: palette.bgColor,
    initial: cleanName.charAt(0).toUpperCase() || 'M',
  };

  deps.dispatch(addSubject(newSubject));
  LocalDataRepository.saveSubject(newSubject, 'ai');
  return newSubject;
};

/**
 * Unified Command Layer executed by the AI Voice Assistant.
 * Every mutation updates Redux + SQLite/WebFallbackStore (`source: 'ai'`) + triggers background Drive sync.
 */
export const executeAiToolCall = (
  call: AiVoiceToolCall,
  deps: CommandContextDeps
): CommandExecutionOutcome => {
  const state = deps.getState();
  const args = call.args || {};

  switch (call.tool) {
    case 'add_schedule': {
      const subjectName = String(args.subjectName || 'Belajar Mandiri').trim();
      const specificDate = isValidDateString(args.specificDate) ? String(args.specificDate) : null;
      const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const dayOfWeek = specificDate
        ? dayNames[new Date(`${specificDate}T12:00:00`).getDay()]
        : VALID_DAYS.has(args.dayOfWeek)
          ? args.dayOfWeek
          : 'Senin';
      const startTime = normalizeTime(args.startTime, '08:00');
      const endTime = normalizeTime(args.endTime, '09:30');
      const room = String(args.room || '').trim();

      const subject = findOrCreateSubject(subjectName, room, deps);
      const newSchedule = {
        id: generateId(),
        subjectId: subject.id,
        dayOfWeek,
        startTime,
        endTime,
        specificDate,
        subject,
      };

      deps.dispatch(addSchedule(newSchedule));
      LocalDataRepository.saveSchedule(newSchedule, 'ai');
      deps.onBackgroundDriveSync?.();

      const conflictWarning = detectScheduleOverlapWarning(deps.getState());
      const whenLabel = specificDate ? `tanggal ${specificDate} (${dayOfWeek})` : `hari ${dayOfWeek}`;

      return {
        ok: true,
        mutatedData: true,
        hasConflict: Boolean(conflictWarning),
        badge: conflictWarning ? 'Jadwal Ditambah (Bentrok!)' : 'Jadwal Ditambahkan',
        summary: `Sip! Jadwal ${subject.name} ${whenLabel} (${startTime} - ${endTime}${room ? `, ${room}` : ''}) sudah disimpan.${conflictWarning ? `\n\n${conflictWarning}` : ''}`,
      };
    }

    case 'update_schedule': {
      const query = String(args.query || args.subjectName || '').trim().toLowerCase();
      const targetId = Number(args.id) || 0;
      const target =
        (targetId ? state.schedule.schedules.find((s) => s.id === targetId) : undefined) ||
        (query
          ? state.schedule.schedules.find((s) =>
              (s.subject?.name || '').toLowerCase().includes(query)
            )
          : state.schedule.schedules[state.schedule.schedules.length - 1]);

      if (!target) {
        return {
          ok: false,
          summary: `Hmm, aku belum nemu jadwal yang cocok dengan "${args.query || args.subjectName || ''}".`,
        };
      }

      const nextSubjectName = String(args.newSubjectName || target.subject.name).trim();
      const nextRoom =
        typeof args.room === 'string' ? args.room.trim() : target.subject.room || '';
      const updatedSubject = {
        ...target.subject,
        name: nextSubjectName,
        room: nextRoom,
        initial: nextSubjectName.charAt(0).toUpperCase() || target.subject.initial,
      };

      const specificDate =
        args.specificDate === null
          ? null
          : isValidDateString(args.specificDate)
            ? String(args.specificDate)
            : target.specificDate ?? null;
      const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const nextDay = specificDate
        ? dayNames[new Date(`${specificDate}T12:00:00`).getDay()]
        : VALID_DAYS.has(args.dayOfWeek)
          ? args.dayOfWeek
          : target.dayOfWeek;
      const nextStart = args.startTime ? normalizeTime(args.startTime, target.startTime) : target.startTime;
      const nextEnd = args.endTime ? normalizeTime(args.endTime, target.endTime) : target.endTime;

      const updatedSchedule = {
        ...target,
        dayOfWeek: nextDay,
        startTime: nextStart,
        endTime: nextEnd,
        specificDate,
        subject: updatedSubject,
      };

      deps.dispatch(updateSubject(updatedSubject));
      LocalDataRepository.saveSubject(updatedSubject, 'ai');
      deps.dispatch(updateSchedule(updatedSchedule));
      LocalDataRepository.saveSchedule(updatedSchedule, 'ai');
      deps.onBackgroundDriveSync?.();

      const conflictWarning = detectScheduleOverlapWarning(deps.getState());
      return {
        ok: true,
        mutatedData: true,
        hasConflict: Boolean(conflictWarning),
        badge: conflictWarning ? 'Jadwal Diubah (Bentrok!)' : 'Jadwal Diperbarui',
        summary: `Beres! Jadwal ${updatedSubject.name} diperbarui ke ${specificDate ? `tanggal ${specificDate}` : `hari ${nextDay}`} (${nextStart} - ${nextEnd}${nextRoom ? `, ${nextRoom}` : ''}).${conflictWarning ? `\n\n${conflictWarning}` : ''}`,
      };
    }

    case 'update_task': {
      const query = String(args.query || args.title || '').trim().toLowerCase();
      const targetId = Number(args.id) || 0;
      const target =
        (targetId ? state.tasks.tasks.find((t) => t.id === targetId) : undefined) ||
        (query
          ? state.tasks.tasks.find((t) => t.title.toLowerCase().includes(query))
          : state.tasks.tasks.find((t) => !t.isCompleted));

      if (!target) {
        return { ok: false, summary: `Aku belum nemu tugas "${args.query || ''}" untuk diubah.` };
      }

      const nextTitle = String(args.newTitle || target.title).trim().slice(0, 120);
      const nextPriority: 'low' | 'normal' | 'urgent' =
        args.priority === 'urgent' || args.priority === 'low' || args.priority === 'normal'
          ? args.priority
          : (target.priority as 'low' | 'normal' | 'urgent');

      let nextDeadlineISO = target.deadlineDate;
      if (isValidDateString(args.deadlineDate) || args.deadlineTime) {
        const currentDatePart = target.deadlineDate.split('T')[0] || getDateOnlyString(1);
        const datePart = isValidDateString(args.deadlineDate) ? args.deadlineDate : currentDatePart;
        const timePart = normalizeTime(args.deadlineTime, '23:59');
        nextDeadlineISO = buildLocalDeadlineISO(datePart, timePart);
      }

      const updated = {
        ...target,
        title: nextTitle,
        priority: nextPriority,
        deadlineDate: nextDeadlineISO,
      };
      deps.dispatch(updateTask(updated));
      LocalDataRepository.saveTask(updated, 'ai');
      deps.onScheduleTaskNotification?.(updated.id, updated.title, nextDeadlineISO);
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Tugas Diperbarui',
        summary: `Oke! Tugas "${updated.title}" sudah diperbarui (deadline ${formatDeadlineDisplay(nextDeadlineISO)}).`,
      };
    }

    case 'update_exam': {
      const query = String(args.query || args.title || '').trim().toLowerCase();
      const targetId = Number(args.id) || 0;
      const target =
        (targetId ? state.schedule.exams.find((e) => e.id === targetId) : undefined) ||
        (query
          ? state.schedule.exams.find((e) => e.title.toLowerCase().includes(query))
          : state.schedule.exams[0]);

      if (!target) {
        return { ok: false, summary: `Aku belum nemu ujian "${args.query || ''}" untuk diubah.` };
      }

      const nextTitle = String(args.newTitle || target.title).trim().slice(0, 100);
      const nextDate = isValidDateString(args.examDate) ? args.examDate : target.examDate;
      const updated = {
        ...target,
        title: nextTitle,
        examDate: nextDate,
        daysLeft: calculateDaysLeft(nextDate),
      };
      deps.dispatch(updateExam(updated));
      LocalDataRepository.saveExam(updated, 'ai');
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Ujian Diperbarui',
        summary: `Sip! Ujian "${updated.title}" diperbarui ke tanggal ${nextDate} (H-${Math.max(0, updated.daysLeft)}).`,
      };
    }

    case 'create_task': {
      const title = String(args.title || '').trim().slice(0, 120);
      if (!title) {
        return { ok: false, summary: 'Judul tugas tidak boleh kosong.' };
      }

      const deadlineDate = isValidDateString(args.deadlineDate)
        ? args.deadlineDate
        : getDateOnlyString(1);
      const deadlineTime = normalizeTime(args.deadlineTime, '23:59');
      const priority: 'low' | 'normal' | 'urgent' =
        args.priority === 'urgent' || args.priority === 'low' ? args.priority : 'normal';

      const matchedSubject = args.subjectName
        ? state.schedule.subjects.find((s) =>
            s.name.toLowerCase().includes(String(args.subjectName).toLowerCase())
          )
        : undefined;

      const taskId = generateId();
      const generated =
        args.autoSubtasks !== false ? autoGenerateSubtasks(title, matchedSubject?.name) : [];
      const subtasks = generated.map((g) => ({
        id: generateId(),
        taskId,
        title: g.title,
        isCompleted: false,
        orderIdx: g.orderIdx,
      }));

      const deadlineISO = buildLocalDeadlineISO(deadlineDate, deadlineTime);
      const newTask = {
        id: taskId,
        subjectId: matchedSubject?.id ?? null,
        title,
        deadlineDate: deadlineISO,
        priority,
        isCompleted: false,
        createdAt: new Date().toISOString(),
        subtasks,
      };

      deps.dispatch(addTask(newTask));
      LocalDataRepository.saveTask(newTask, 'ai');
      deps.onScheduleTaskNotification?.(taskId, title, deadlineISO);
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Tugas Dibuat',
        summary: `Sip! ${title} sudah aku catat (deadline ${formatDeadlineDisplay(deadlineISO)}) plus ${subtasks.length} langkah cicil biar gampang dikerjain.`,
      };
    }

    case 'complete_task': {
      const query = String(args.query || '').trim().toLowerCase();
      const activeTasks = state.tasks.tasks.filter((t) => !t.isCompleted);
      if (activeTasks.length === 0) {
        return { ok: false, summary: 'Semua tugasmu sudah selesai! Tidak ada tugas aktif yang tersisa.' };
      }

      const target = query
        ? activeTasks.find((t) => t.title.toLowerCase().includes(query))
        : activeTasks[0];

      if (!target) {
        return {
          ok: false,
          summary: `Tidak menemukan tugas aktif yang cocok dengan "${args.query}".`,
        };
      }

      deps.dispatch(toggleTaskCompletion(target.id));
      LocalDataRepository.updateTaskCompletion(target.id, true, 'ai');
      deps.dispatch(addExp(20));
      deps.dispatch(recordDailyActivity());
      LocalDataRepository.recordExpAndActivity(20);
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Tugas Selesai (+20 EXP)',
        summary: `Mantap! Tugas "${target.title}" ditandai selesai dan kamu mendapat +20 EXP.`,
      };
    }

    case 'create_exam': {
      const title = String(args.title || 'Ujian Sekolah').trim().slice(0, 100);
      const examDate = isValidDateString(args.examDate) ? args.examDate : getDateOnlyString(3);
      const subjectName = String(args.subjectName || '').trim();
      const matchedSubject = subjectName
        ? state.schedule.subjects.find((s) =>
            s.name.toLowerCase().includes(subjectName.toLowerCase())
          )
        : undefined;

      const newExam = {
        id: generateId(),
        subjectId: matchedSubject?.id ?? null,
        title,
        examDate,
        daysLeft: Math.max(0, calculateDaysLeft(examDate)),
        subject: matchedSubject,
      };

      deps.dispatch(addExam(newExam));
      LocalDataRepository.saveExam(newExam, 'ai');
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Ujian Dijadwalkan',
        summary: `Ujian "${title}" disimpan untuk ${examDate} (H-${newExam.daysLeft}).`,
      };
    }

    case 'add_note': {
      const content = String(args.content || '').trim().slice(0, 2000);
      if (!content) {
        return { ok: false, summary: 'Isi catatan masih kosong.' };
      }
      const date = isValidDateString(args.date) ? args.date : getDateOnlyString(0);
      const newNote = {
        id: generateId(),
        subjectId: null,
        date,
        content,
        createdAt: new Date().toISOString(),
      };

      deps.dispatch(addNote(newNote));
      LocalDataRepository.saveNote(newNote, 'ai');
      deps.onBackgroundDriveSync?.();

      return {
        ok: true,
        mutatedData: true,
        badge: 'Catatan Tersimpan',
        summary: `Catatan berhasil disimpan: "${content.slice(0, 80)}${content.length > 80 ? '...' : ''}"`,
      };
    }

    case 'start_focus': {
      const mins = Math.max(1, Math.min(180, Number(args.minutes) || 25));
      deps.dispatch(setCustomDuration(mins));
      deps.dispatch(togglePlayPause());
      deps.onNavigateTab?.('Fokus');

      return {
        ok: true,
        badge: `Fokus ${mins} Menit`,
        navigatedTab: 'Fokus',
        summary: `Sesi fokus ${mins} menit telah dimulai! Semangat belajarnya.`,
      };
    }

    case 'pause_focus': {
      deps.dispatch(stopTimer());
      return {
        ok: true,
        badge: 'Timer Dijeda',
        summary: 'Timer fokus telah dijeda.',
      };
    }

    case 'reset_focus': {
      deps.dispatch(resetTimer());
      return {
        ok: true,
        badge: 'Timer Direset',
        summary: 'Timer fokus dikembalikan ke durasi awal.',
      };
    }

    case 'delete_task': {
      const query = String(args.query || '').trim().toLowerCase();
      const target = query
        ? state.tasks.tasks.find((t) => t.title.toLowerCase().includes(query))
        : state.tasks.tasks[0];
      if (!target) {
        return { ok: false, summary: `Tugas "${args.query || ''}" tidak ditemukan.` };
      }
      deps.dispatch(deleteTask(target.id));
      LocalDataRepository.deleteTask(target.id, 'ai');
      deps.onBackgroundDriveSync?.();
      return {
        ok: true,
        mutatedData: true,
        badge: 'Tugas Dihapus',
        summary: `Tugas "${target.title}" telah dihapus.`,
      };
    }

    case 'delete_schedule': {
      const query = String(args.query || '').trim().toLowerCase();
      const dayFilter = args.dayOfWeek ? String(args.dayOfWeek).toLowerCase() : '';
      const target = state.schedule.schedules.find((s) => {
        const nameMatch = !query || (s.subject?.name || '').toLowerCase().includes(query);
        const dayMatch = !dayFilter || s.dayOfWeek.toLowerCase() === dayFilter;
        return nameMatch && dayMatch;
      });
      if (!target) {
        return { ok: false, summary: 'Jadwal yang dimaksud tidak ditemukan.' };
      }
      deps.dispatch(deleteSchedule(target.id));
      LocalDataRepository.deleteSchedule(target.id, 'ai');
      deps.onBackgroundDriveSync?.();
      return {
        ok: true,
        mutatedData: true,
        badge: 'Jadwal Dihapus',
        summary: `Jadwal ${target.subject?.name || 'pelajaran'} hari ${target.dayOfWeek} (${target.startTime}) telah dihapus.`,
      };
    }

    case 'delete_exam': {
      const query = String(args.query || '').trim().toLowerCase();
      const target = query
        ? state.schedule.exams.find((e) => e.title.toLowerCase().includes(query))
        : state.schedule.exams[0];
      if (!target) {
        return { ok: false, summary: `Ujian "${args.query || ''}" tidak ditemukan.` };
      }
      deps.dispatch(deleteExam(target.id));
      LocalDataRepository.deleteExam(target.id, 'ai');
      deps.onBackgroundDriveSync?.();
      return {
        ok: true,
        mutatedData: true,
        badge: 'Ujian Dihapus',
        summary: `Ujian "${target.title}" telah dihapus.`,
      };
    }

    case 'query_summary': {
      const topic = String(args.topic || 'all');
      const dayOfWeek = String(args.dayOfWeek || '');
      const parts: string[] = [];

      if (topic === 'schedules' || topic === 'all') {
        const daySchedules = state.schedule.schedules.filter(
          (s) => !dayOfWeek || s.dayOfWeek.toLowerCase() === dayOfWeek.toLowerCase()
        );
        if (daySchedules.length === 0) {
          parts.push(`Tidak ada jadwal pelajaran untuk hari ${dayOfWeek || 'ini'}.`);
        } else {
          const list = daySchedules
            .map((s) => `- ${s.subject?.name || 'Mapel'} (${s.startTime}-${s.endTime})`)
            .join('\n');
          parts.push(`Jadwal hari ${dayOfWeek || 'ini'} (${daySchedules.length}):\n${list}`);
        }
      }

      if (topic === 'tasks' || topic === 'all') {
        const pending = state.tasks.tasks.filter((t) => !t.isCompleted);
        if (pending.length === 0) {
          parts.push('Tidak ada tugas aktif yang belum selesai.');
        } else {
          const list = pending
            .slice(0, 5)
            .map((t) => `- ${t.title} (${formatDeadlineDisplay(t.deadlineDate)})`)
            .join('\n');
          parts.push(`Tugas aktif (${pending.length}):\n${list}`);
        }
      }

      if (topic === 'exams' || topic === 'all') {
        const upcoming = state.schedule.exams.filter((e) => e.daysLeft >= 0);
        if (upcoming.length === 0) {
          parts.push('Belum ada jadwal ujian terdekat.');
        } else {
          const list = upcoming
            .slice(0, 3)
            .map((e) => `- ${e.title} (H-${e.daysLeft}, ${e.examDate})`)
            .join('\n');
          parts.push(`Ujian terdekat:\n${list}`);
        }
      }

      return {
        ok: true,
        badge: 'Ringkasan Data',
        summary: parts.join('\n\n'),
      };
    }

    case 'search_books': {
      const rawQuery = String(args.query || args.topic || args.title || '').trim();
      const explicitCategory = typeof args.category === 'string' ? args.category.trim() : undefined;
      const openBook = args.openBook === true || wantsDirectOpenBook(rawQuery);
      const { books, matchedCategory, cleanQuery } = searchMicroBooksForAi(
        rawQuery,
        explicitCategory
      );

      const shouldAutoOpen =
        books.length > 0 && (openBook || (books.length === 1 && cleanQuery.length > 0));
      const navParams: NavigateTabParams = {
        section: 'pustaka',
        searchQuery: cleanQuery,
        category: matchedCategory || 'all',
        bookId: shouldAutoOpen ? books[0].id : undefined,
        nonce: Date.now(),
      };

      deps.onNavigateTab?.('Belajar', navParams);

      if (books.length === 0) {
        return {
          ok: true,
          navigatedTab: 'Belajar',
          navigatedParams: navParams,
          badge: 'Menu Belajar',
          summary: `Aku sudah bukakan menu Belajar. Belum ada buku yang persis cocok dengan "${cleanQuery || rawQuery}", tapi kamu bisa jelajahi 25 buku di kategori Basic Knowledge, Life Skill, Math, Informatika, dan Bahasa!`,
        };
      }

      const topList = books
        .slice(0, 3)
        .map((b) => `"${b.title}" (${CATEGORY_MAP[b.category].label}, ${b.chapters.length} bab)`)
        .join(', ');

      const catLabel = matchedCategory ? CATEGORY_MAP[matchedCategory].label : null;
      const intro = shouldAutoOpen
        ? `Ketemu! Aku langsung bukakan buku "${books[0].title}" di menu Belajar ya.`
        : catLabel && !cleanQuery
          ? `Sip! Aku bukakan ${books.length} buku kategori ${catLabel} di menu Belajar: ${topList}.`
          : `Ketemu ${books.length} buku yang cocok di menu Belajar: ${topList}.`;

      return {
        ok: true,
        navigatedTab: 'Belajar',
        navigatedParams: navParams,
        badge: shouldAutoOpen ? 'Buku Dibuka' : `Belajar · ${books.length} Buku`,
        summary: intro,
      };
    }

    case 'navigate_to': {
      const rawTab = String(args.tab || 'Beranda').trim();
      const lowerTab = rawTab.toLowerCase();
      const normalizedTab =
        lowerTab === 'belajar' || lowerTab === 'pustaka' || lowerTab === 'buku'
          ? 'Belajar'
          : lowerTab === 'fokus' || lowerTab === 'timer'
            ? 'Fokus'
            : lowerTab === 'jadwal'
              ? 'Jadwal'
              : lowerTab === 'profil' || lowerTab === 'profile'
                ? 'Profil'
                : 'Beranda';
      const navParams: NavigateTabParams | undefined =
        normalizedTab === 'Belajar'
          ? {
              section: 'pustaka',
              searchQuery: typeof args.searchQuery === 'string' ? args.searchQuery : undefined,
              category: typeof args.category === 'string' ? args.category : undefined,
              bookId: typeof args.bookId === 'string' ? args.bookId : undefined,
              nonce: Date.now(),
            }
          : normalizedTab === 'Fokus'
            ? { section: 'fokus', nonce: Date.now() }
            : undefined;
      deps.onNavigateTab?.(normalizedTab, navParams);
      return {
        ok: true,
        navigatedTab: normalizedTab,
        navigatedParams: navParams,
        badge: `Tab ${normalizedTab}`,
        summary: `Berpindah ke halaman ${normalizedTab}.`,
      };
    }

    default:
      return { ok: false, summary: 'Perintah tidak dikenali.' };
  }
};

/**
 * Builds a compact PII-free context snapshot (<= 2KB) for the Cloud AI Voice Assistant.
 */
export const buildVoiceContextSnapshot = (state: RootState) => {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const now = new Date();
  return {
    todayDate: getDateOnlyString(0),
    todayDay: days[now.getDay()],
    currentTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    userName: (state.user.name || '').split(' ')[0] || 'Teman',
    subjects: state.schedule.subjects.slice(0, 15).map((s) => ({ id: s.id, name: s.name })),
    schedules: state.schedule.schedules.slice(0, 15).map((s) => ({
      id: s.id,
      subject: s.subject?.name || 'Mapel',
      day: s.dayOfWeek,
      specificDate: s.specificDate || null,
      start: s.startTime,
      end: s.endTime,
    })),
    activeTasks: state.tasks.tasks
      .filter((t) => !t.isCompleted)
      .slice(0, 10)
      .map((t) => ({
        id: t.id,
        title: t.title,
        deadline: t.deadlineDate.split('T')[0],
        priority: t.priority,
      })),
    upcomingExams: state.schedule.exams
      .filter((e) => e.daysLeft >= 0)
      .slice(0, 6)
      .map((e) => ({ id: e.id, title: e.title, date: e.examDate, daysLeft: e.daysLeft })),
    activeTasksCount: state.tasks.tasks.filter((t) => !t.isCompleted).length,
    upcomingExamsCount: state.schedule.exams.filter((e) => e.daysLeft >= 0).length,
    todaySchedulesCount: state.schedule.schedules.filter(
      (s) => s.dayOfWeek === days[now.getDay()]
    ).length,
    learnBooks: MOCK_MICRO_BOOKS.map((b) => ({
      id: b.id,
      title: b.title,
      category: b.category,
    })),
  };
};

/**
 * Ensures requests to search/find/open books or visit the Belajar catalog ALWAYS
 * trigger `search_books` / `navigate_to('Belajar')` even if the cloud model answered text-only
 * or an older Edge Function deployment stripped the `search_books` tool.
 */
export const enrichIntentWithLearnAccess = (
  intent: ParsedVoiceIntent,
  fallbackTranscript?: string
): ParsedVoiceIntent => {
  if (intent.needsConfirmation) return intent;
  const transcript = (intent.transcript || fallbackTranscript || '').trim();
  if (!transcript || !isBookSearchRequestText(transcript)) return intent;

  const alreadyHandlesLearn = intent.toolCalls.some(
    (c) =>
      c.tool === 'search_books' ||
      (c.tool === 'navigate_to' &&
        ['belajar', 'pustaka', 'buku'].includes(String(c.args?.tab || '').toLowerCase()))
  );
  if (alreadyHandlesLearn) return intent;

  const cleanQuery = normalizeBookSearchQuery(transcript);
  const category = detectLearnCategory(transcript);
  const openBook = wantsDirectOpenBook(transcript);

  const filteredCalls = intent.toolCalls.filter(
    (c) => !(c.tool === 'navigate_to' && String(c.args?.tab || '').toLowerCase() === 'fokus')
  );

  const learnCall: AiVoiceToolCall =
    !cleanQuery && !category && /\b(buka|ke|pergi|pindah|tampilkan)\b.*\bbelajar\b/i.test(transcript)
      ? {
          tool: 'navigate_to',
          args: { tab: 'Belajar' },
          riskLevel: 'low',
          label: 'Buka Menu Belajar',
        }
      : {
          tool: 'search_books',
          args: {
            query: transcript,
            ...(category ? { category } : {}),
            ...(openBook ? { openBook: true } : {}),
          },
          riskLevel: 'low',
          label: cleanQuery ? `Cari Buku: ${cleanQuery}` : 'Cari Buku di Belajar',
        };

  return {
    ...intent,
    toolCalls: [...filteredCalls, learnCall],
  };
};

/**
 * Attempts Cloud Gemini AI interpretation via Supabase Edge Function (`voice-assistant`),
 * falling back seamlessly to the instant local Indonesian command parser when offline or un-deployed.
 */
/**
 * Guards against lightweight models echoing internal prompt text or context JSON into transcript.
 */
export const sanitizeVoiceTranscript = (raw: unknown, fallback = '(Perintah Suara)'): string => {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('todaydate') ||
    lower.includes('activetaskscount') ||
    lower.includes('dengarkan audio') ||
    lower.includes('transkripsikan') ||
    lower.includes('toolcalls') ||
    trimmed.startsWith('{')
  ) {
    return fallback;
  }
  return trimmed.slice(0, 300);
};

export interface SyncedVoiceAudioResult {
  audioBase64?: string;
  mimeType?: string;
  usedInlineAudio: boolean;
}

/**
 * Resolves Aiko's spoken audio BEFORE revealing the text reply so voice & text appear in lockstep (0ms gap):
 * 1. If inline TTS audio arrived in the same Edge Function response and matches `finalReply`, returns immediately (0ms).
 * 2. Otherwise fetches TTS within a bounded `maxSyncWaitMs` window so UI & audio still start together without ever hanging.
 */
export const resolveSynchronizedVoiceAudio = async (params: {
  finalReply: string;
  voiceEnabled: boolean;
  inlineReplyText?: string;
  inlineAudioBase64?: string;
  inlineMimeType?: string;
  maxSyncWaitMs?: number;
  fetchTts: (
    text: string
  ) => Promise<{ ok: boolean; audioBase64?: string; mimeType?: string }>;
}): Promise<SyncedVoiceAudioResult> => {
  const cleanReply = params.finalReply.trim();
  if (!params.voiceEnabled || !cleanReply) {
    return { usedInlineAudio: false };
  }

  if (
    params.inlineAudioBase64 &&
    params.inlineAudioBase64.length > 0 &&
    (params.inlineReplyText || '').trim() === cleanReply
  ) {
    return {
      audioBase64: params.inlineAudioBase64,
      mimeType: params.inlineMimeType || 'audio/wav',
      usedInlineAudio: true,
    };
  }

  const maxWait = Math.max(0, params.maxSyncWaitMs ?? 3800);
  if (maxWait === 0) {
    return { usedInlineAudio: false };
  }

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  try {
    const res = await Promise.race([
      params.fetchTts(cleanReply).catch(() => ({ ok: false as const })),
      new Promise<{ ok: false }>((resolve) => {
        timeoutId = setTimeout(() => resolve({ ok: false }), maxWait);
      }),
    ]);
    if (res.ok && res.audioBase64) {
      return {
        audioBase64: res.audioBase64,
        mimeType: res.mimeType || 'audio/wav',
        usedInlineAudio: false,
      };
    }
    return { usedInlineAudio: false };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

/**
 * Generates natural human-like Indonesian speech audio (WAV base64) via Gemini 3.8 Flash-Lite TTS.
 */
export const synthesizeGeminiVoiceReply = async (
  text: string,
  options?: {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
    accessToken?: string | null;
    voiceName?: string;
  }
): Promise<{ ok: boolean; audioBase64?: string; mimeType?: string }> => {
  const cleanText = text.trim().slice(0, 420);
  if (!cleanText || !options?.supabaseUrl || !options?.accessToken) {
    return { ok: false };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 11000) : null;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.accessToken}`,
    };
    if (options.supabaseAnonKey) headers.apikey = options.supabaseAnonKey;

    const res = await fetch(`${options.supabaseUrl}/functions/v1/voice-assistant`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'tts',
        text: cleanText,
        voiceName: options.voiceName || 'Leda',
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (typeof data?.audioBase64 === 'string' && data.audioBase64.length > 0) {
      return {
        ok: true,
        audioBase64: data.audioBase64,
        mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav',
      };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Sends every student text/voice command directly to Cloud Gemini AI (`voice-assistant`).
 * Never hijacks natural Indonesian commands with rigid local regex or canned template responses.
 */
export const interpretVoiceCommand = async (
  transcript: string,
  contextSnapshot: ReturnType<typeof buildVoiceContextSnapshot>,
  options?: {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
    accessToken?: string | null;
    conversationHistory?: ConversationTurn[];
    includeTts?: boolean;
    voiceName?: string;
  }
): Promise<ParsedVoiceIntent> => {
  const trimmed = transcript.trim();
  if (!trimmed) {
    return {
      transcript: '',
      replyText: 'Ketik atau ucapkan sesuatu dulu ya.',
      toolCalls: [],
      usedCloudAi: false,
    };
  }

  if (!options?.supabaseUrl || !options?.accessToken) {
    return {
      transcript: trimmed,
      replyText:
        'Aiko AI membutuhkan sesi login cloud (Google/Supabase) yang aktif agar bisa memproses perintahmu dengan Gemini.',
      toolCalls: [],
      usedCloudAi: false,
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 18000) : null;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.accessToken}`,
    };
    if (options.supabaseAnonKey) headers.apikey = options.supabaseAnonKey;

    const res = await fetch(`${options.supabaseUrl}/functions/v1/voice-assistant`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        transcript: trimmed,
        contextSnapshot,
        conversationHistory: (options.conversationHistory || []).slice(-6),
        ...(options.includeTts
          ? { includeTts: true, voiceName: options.voiceName || 'Leda' }
          : {}),
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (res.ok) {
      const data = await res.json();
      if (typeof data?.replyText === 'string' && Array.isArray(data?.toolCalls)) {
        return enrichIntentWithLearnAccess(
          {
            transcript: typeof data.transcript === 'string' ? data.transcript : trimmed,
            replyText: data.replyText,
            toolCalls: data.toolCalls,
            needsConfirmation: data.needsConfirmation === true,
            usedCloudAi: true,
            model: typeof data.model === 'string' ? data.model : 'gemini-3.8-flash',
            ...(typeof data.ttsAudioBase64 === 'string' && data.ttsAudioBase64.length > 0
              ? {
                  ttsAudioBase64: data.ttsAudioBase64,
                  ttsMimeType:
                    typeof data.ttsMimeType === 'string' ? data.ttsMimeType : 'audio/wav',
                }
              : {}),
          },
          trimmed
        );
      }
    }

    const errData = await res.json().catch(() => ({}));
    if (res.status === 429 || errData?.code === 'GEMINI_RATE_LIMIT') {
      return {
        transcript: trimmed,
        replyText: 'Kuota Gemini AI sedang penuh sementara. Tunggu sebentar lalu kirim lagi ya.',
        toolCalls: [],
        usedCloudAi: false,
      };
    }
    if (res.status === 401) {
      return {
        transcript: trimmed,
        replyText: 'Sesi login cloud sudah kedaluwarsa. Silakan masuk ulang agar Aiko AI aktif kembali.',
        toolCalls: [],
        usedCloudAi: false,
      };
    }
    return {
      transcript: trimmed,
      replyText:
        errData?.error ||
        `Server Aiko AI belum merespons (HTTP ${res.status}). Coba kirim ulang sebentar lagi.`,
      toolCalls: [],
      usedCloudAi: false,
    };
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    return {
      transcript: trimmed,
      replyText: isTimeout
        ? 'Koneksi ke Aiko AI sedang lambat (timeout). Coba kirim ulang ya.'
        : 'Gagal terhubung ke server Aiko AI. Periksa koneksi internetmu lalu coba lagi.',
      toolCalls: [],
      usedCloudAi: false,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Sends recorded microphone audio (base64) directly to Gemini 3.8 Flash via the
 * Supabase `voice-assistant` Edge Function for universal speech understanding across all browsers & mobile.
 */
export const interpretVoiceAudio = async (
  audioBase64: string,
  audioMimeType: string,
  contextSnapshot: ReturnType<typeof buildVoiceContextSnapshot>,
  options?: {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
    accessToken?: string | null;
    conversationHistory?: ConversationTurn[];
    includeTts?: boolean;
    voiceName?: string;
  }
): Promise<{ ok: boolean; intent?: ParsedVoiceIntent; error?: string }> => {
  if (!options?.supabaseUrl || !options?.accessToken) {
    return {
      ok: false,
      error:
        'Aiko perlu sesi login akun aktif dan Edge Function voice-assistant untuk memproses perintah suara.',
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 22000) : null;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.accessToken}`,
    };
    if (options.supabaseAnonKey) headers.apikey = options.supabaseAnonKey;

    const res = await fetch(`${options.supabaseUrl}/functions/v1/voice-assistant`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        audioBase64,
        audioMimeType,
        contextSnapshot,
        conversationHistory: (options.conversationHistory || []).slice(-6),
        ...(options.includeTts
          ? { includeTts: true, voiceName: options.voiceName || 'Leda' }
          : {}),
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const rawErrText = `${errData?.error || ''} ${errData?.detail || ''}`.toLowerCase();

      if (res.status === 404) {
        return {
          ok: false,
          error:
            'Edge Function "voice-assistant" belum di-deploy di Supabase. Deploy dulu dengan perintah: npx supabase functions deploy voice-assistant --no-verify-jwt.',
        };
      }
      if (
        errData?.code === 'MISSING_GEMINI_KEY' ||
        rawErrText.includes('gemini_api_key not configured')
      ) {
        return {
          ok: false,
          error:
            'GEMINI_API_KEY belum diset di Secrets Supabase. Jalankan: npx supabase secrets set GEMINI_API_KEY="AIza..." GEMINI_MODEL_ID="gemini-3.8-flash".',
        };
      }
      if (
        res.status === 429 ||
        errData?.code === 'GEMINI_RATE_LIMIT' ||
        rawErrText.includes('resource_exhausted')
      ) {
        return {
          ok: false,
          error:
            'Batas permintaan Gemini AI tercapai sementara. Tunggu beberapa detik lalu tahan mikrofon dan coba lagi.',
        };
      }
      if (
        res.status === 503 ||
        errData?.code === 'GEMINI_OVERLOADED' ||
        rawErrText.includes('high demand') ||
        rawErrText.includes('unavailable') ||
        rawErrText.includes('http 503')
      ) {
        return {
          ok: false,
          error:
            'Server Gemini AI sedang mengalami lonjakan trafik sementara (503). Tunggu beberapa detik lalu tahan mikrofon dan ucapkan ulang.',
        };
      }
      const errParts = [
        typeof errData?.error === 'string' ? errData.error.trim() : '',
        typeof errData?.detail === 'string' ? errData.detail.trim() : '',
      ].filter(Boolean);
      const detailSnippet = errParts.length > 0 ? ` (${errParts.join(': ').slice(0, 110)})` : '';
      return {
        ok: false,
        error: `Gagal memproses suara di Gemini AI (HTTP ${res.status})${detailSnippet}. Coba tahan mikrofon dan ucapkan ulang.`,
      };
    }

    const data = await res.json();
    if (typeof data?.replyText === 'string' && Array.isArray(data?.toolCalls)) {
      const rawTranscript = typeof data.transcript === 'string' ? data.transcript.trim() : '';
      const cleanTranscript = rawTranscript
        ? sanitizeVoiceTranscript(rawTranscript, '')
        : '';
      return {
        ok: true,
        intent: enrichIntentWithLearnAccess(
          {
            transcript: cleanTranscript,
            replyText: data.replyText,
            toolCalls: data.toolCalls,
            needsConfirmation: data.needsConfirmation === true,
            usedCloudAi: true,
            model: typeof data.model === 'string' ? data.model : 'gemini-3.8-flash',
            ...(typeof data.ttsAudioBase64 === 'string' && data.ttsAudioBase64.length > 0
              ? {
                  ttsAudioBase64: data.ttsAudioBase64,
                  ttsMimeType:
                    typeof data.ttsMimeType === 'string' ? data.ttsMimeType : 'audio/wav',
                }
              : {}),
          },
          cleanTranscript
        ),
      };
    }

    return { ok: false, error: 'Respons audio dari Gemini AI tidak valid.' };
  } catch (err: any) {
    return {
      ok: false,
      error:
        err?.name === 'AbortError'
          ? 'Server AI terlalu lama merespons. Pastikan Edge Function voice-assistant terbaru sudah di-deploy, lalu coba bicara lagi.'
          : 'Tidak dapat mengirim rekaman suara ke server AI. Periksa koneksi internet atau ketik perintah di bawah.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const READ_ONLY_TOOLS = new Set([
  'query_summary',
  'search_books',
  'navigate_to',
  'pause_focus',
  'reset_focus',
]);

/**
 * Determines whether Aiko should pause and ask the user to confirm before running tool calls
 * (either because Gemini flagged the command as unclear/ambiguous, or because an audio command
 * with mutating actions arrived with an empty/suspiciously short transcript).
 */
export const shouldRequestVoiceConfirmation = (
  intent: ParsedVoiceIntent,
  userUtterance?: string
): boolean => {
  if (intent.needsConfirmation) return true;
  const hasMutatingCall = intent.toolCalls.some((c) => !READ_ONLY_TOOLS.has(c.tool));
  if (!hasMutatingCall) return false;

  const heard = (intent.transcript ?? userUtterance ?? '').trim();
  if (!heard || heard === '(Perintah Suara)' || heard.length < 5) {
    return true;
  }
  return false;
};

/**
 * Formats a concise Indonesian confirmation prompt when Aiko needs to verify an unclear command.
 */
export const buildConfirmationFeedbackText = (
  intent: ParsedVoiceIntent,
  pendingCalls: AiVoiceToolCall[]
): string => {
  if (intent.needsConfirmation && intent.replyText.trim()) {
    return intent.replyText.trim();
  }
  const actionSummary = pendingCalls
    .map((c) => c.label || c.tool)
    .filter(Boolean)
    .join(', ');
  if (actionSummary) {
    return `Perintah tadi kurang jelas. Pastikan dulu ya — maksudnya mau jalankan: ${actionSummary}?`;
  }
  return intent.replyText || 'Perintahnya kurang jelas nih. Coba ulangi supaya aku nggak salah eksekusi ya!';
};

