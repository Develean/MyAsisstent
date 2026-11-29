export type ConflictType = 'OVERLAP' | 'EXAM_PREP_COLLISION' | 'LATE_NIGHT_BLOCK';

export interface ScheduleSlot {
  id: number;
  dayOfWeek: string;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  subjectName?: string;
  isExam?: boolean;
}

export interface TaskDeadline {
  id: number;
  title: string;
  deadlineDate: string; // "YYYY-MM-DD" or UTC ISO
  priority: 'low' | 'normal' | 'high';
  isCompleted: boolean;
  subjectId?: number | null;
}

export interface DetectedConflict {
  type: ConflictType;
  description: string;
  involvedIds: number[];
  dayOfWeek?: string;
}

export interface AiScheduleOperation {
  action: 'MOVE_TASK' | 'ADJUST_SCHEDULE';
  entityType: 'tasks' | 'schedules';
  entityId: number;
  previousValues: Record<string, any>;
  newValues: Record<string, any>;
}

export interface AiScheduleProposal {
  proposalHash: string;
  reasoning: string;
  operations: AiScheduleOperation[];
}

export interface SimulationResult {
  isValid: boolean;
  rejectReason?: string;
  conflictsBefore: number;
  conflictsAfter: number;
}

