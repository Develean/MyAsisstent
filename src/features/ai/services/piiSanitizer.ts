import { ScheduleSlot, TaskDeadline } from '../../scheduler/types/schedulerTypes';

export interface SanitizedPayload {
  slots: Array<{
    id: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    categoryToken: string;
    isExam?: boolean;
  }>;
  tasks: Array<{
    id: number;
    deadlineDate: string;
    priority: string;
    categoryToken: string;
  }>;
}

export interface PiiMapping {
  slotSubjectNames: Record<number, string>;
  taskTitles: Record<number, string>;
}

export class PiiSanitizer {
  /**
   * Scrubs all identifiable personal data (names, notes, emails) and converts to abstract tokens.
   */
  static sanitize(
    slots: ScheduleSlot[],
    tasks: TaskDeadline[]
  ): { payload: SanitizedPayload; mapping: PiiMapping } {
    const mapping: PiiMapping = {
      slotSubjectNames: {},
      taskTitles: {},
    };

    const sanitizedSlots = slots.map((s, idx) => {
      if (s.subjectName) {
        mapping.slotSubjectNames[s.id] = s.subjectName;
      }
      return {
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        categoryToken: s.isExam ? 'EXAM_SUBJECT' : `SUBJECT_${(idx % 5) + 1}`,
        isExam: s.isExam,
      };
    });

    const sanitizedTasks = tasks.map((t, idx) => {
      mapping.taskTitles[t.id] = t.title;
      return {
        id: t.id,
        deadlineDate: t.deadlineDate,
        priority: t.priority,
        categoryToken: `TASK_${(idx % 5) + 1}`,
      };
    });

    return {
      payload: {
        slots: sanitizedSlots,
        tasks: sanitizedTasks,
      },
      mapping,
    };
  }

  /**
   * Retrieves original subject name from mapping.
   */
  static getOriginalSubjectName(slotId: number, mapping: PiiMapping): string {
    return mapping.slotSubjectNames[slotId] || 'Mata Pelajaran';
  }

  /**
   * Retrieves original task title from mapping.
   */
  static getOriginalTaskTitle(taskId: number, mapping: PiiMapping): string {
    return mapping.taskTitles[taskId] || 'Tugas';
  }
}

