import {
  ScheduleSlot,
  TaskDeadline,
  AiScheduleProposal,
} from '../../scheduler/types/schedulerTypes';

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
  tokenToOriginal: Record<string, string>;
}

const escapeRegex = (raw: string): string => raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class PiiSanitizer {
  /**
   * Scrubs all identifiable personal data (names, notes, emails) and assigns
   * unique, collision-free abstract tokens (no modulo wrap-around).
   */
  static sanitize(
    slots: ScheduleSlot[],
    tasks: TaskDeadline[]
  ): { payload: SanitizedPayload; mapping: PiiMapping } {
    const mapping: PiiMapping = {
      slotSubjectNames: {},
      taskTitles: {},
      tokenToOriginal: {},
    };

    const subjectNameToToken = new Map<string, string>();
    let subjectSeq = 1;
    let examSeq = 1;

    const sanitizedSlots = slots.map((s) => {
      const cleanName = (s.subjectName || '').trim();
      if (cleanName) {
        mapping.slotSubjectNames[s.id] = cleanName;
      }

      let categoryToken: string;
      if (s.isExam) {
        categoryToken = `EXAM_${examSeq++}`;
        if (cleanName) {
          mapping.tokenToOriginal[categoryToken] = cleanName;
        }
      } else if (cleanName) {
        const normalizedKey = cleanName.toLowerCase();
        const existingToken = subjectNameToToken.get(normalizedKey);
        if (existingToken) {
          categoryToken = existingToken;
        } else {
          categoryToken = `SUBJECT_${subjectSeq++}`;
          subjectNameToToken.set(normalizedKey, categoryToken);
          mapping.tokenToOriginal[categoryToken] = cleanName;
        }
      } else {
        categoryToken = `SUBJECT_${subjectSeq++}`;
      }

      return {
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        categoryToken,
        isExam: s.isExam,
      };
    });

    const sanitizedTasks = tasks.map((t, idx) => {
      const categoryToken = `TASK_${idx + 1}`;
      mapping.taskTitles[t.id] = t.title;
      mapping.tokenToOriginal[categoryToken] = t.title;
      return {
        id: t.id,
        deadlineDate: t.deadlineDate,
        priority: t.priority,
        categoryToken,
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
   * Restores anonymized tokens (e.g. SUBJECT_1, TASK_2, EXAM_1) back to original
   * subject names and task titles inside AI-generated text.
   * Sorts tokens by descending length so SUBJECT_10 is replaced before SUBJECT_1.
   */
  static desanitizeText(text: string, mapping: PiiMapping): string {
    if (!text) return text;
    const entries = Object.entries(mapping.tokenToOriginal || {});
    if (entries.length === 0) return text;

    let restored = text;
    const sortedEntries = entries.sort((a, b) => b[0].length - a[0].length);
    for (const [token, original] of sortedEntries) {
      if (!original) continue;
      const pattern = new RegExp(`\\b${escapeRegex(token)}\\b`, 'g');
      restored = restored.replace(pattern, original);
    }
    return restored;
  }

  /**
   * Restores original subject/task names inside an AI schedule proposal's reasoning.
   */
  static desanitizeProposal(
    proposal: AiScheduleProposal,
    mapping: PiiMapping
  ): AiScheduleProposal {
    return {
      ...proposal,
      reasoning: this.desanitizeText(proposal.reasoning || '', mapping),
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
