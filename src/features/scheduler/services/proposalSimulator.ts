import {
  ScheduleSlot,
  TaskDeadline,
  AiScheduleProposal,
  SimulationResult,
} from '../types/schedulerTypes';
import { DeterministicDetector } from './deterministicDetector';

export class ProposalSimulator {
  /**
   * Simulates applying an AI proposal in-memory and validates against strict business constraints.
   */
  static simulate(
    currentSlots: ScheduleSlot[],
    currentTasks: TaskDeadline[],
    proposal: AiScheduleProposal,
    dateToDayMap: Record<string, string> = {}
  ): SimulationResult {
    const conflictsBefore = DeterministicDetector.detectConflicts(
      currentSlots,
      currentTasks,
      dateToDayMap
    ).length;

    // Constraint 1: Maximum 5 operations per batch
    if (!proposal.operations || proposal.operations.length === 0) {
      return {
        isValid: false,
        rejectReason: 'Proposal tidak memiliki operasi.',
        conflictsBefore,
        conflictsAfter: conflictsBefore,
      };
    }

    if (proposal.operations.length > 5) {
      return {
        isValid: false,
        rejectReason: 'Maksimal 5 operasi per proposal diizinkan.',
        conflictsBefore,
        conflictsAfter: conflictsBefore,
      };
    }

    // In-memory clone of slots and tasks
    const simulatedSlots: ScheduleSlot[] = currentSlots.map((s) => ({ ...s }));
    const simulatedTasks: TaskDeadline[] = currentTasks.map((t) => ({ ...t }));

    // Apply each operation in-memory with strict checks
    for (const op of proposal.operations) {
      if (op.entityType === 'schedules') {
        const slot = simulatedSlots.find((s) => s.id === op.entityId);
        if (!slot) {
          return {
            isValid: false,
            rejectReason: `Jadwal dengan ID ${op.entityId} tidak ditemukan.`,
            conflictsBefore,
            conflictsAfter: conflictsBefore,
          };
        }

        // Constraint 2: Exams are strictly immutable
        if (slot.isExam) {
          return {
            isValid: false,
            rejectReason: `Jadwal ujian bersifat kebal (immutable) dan tidak boleh diubah oleh AI.`,
            conflictsBefore,
            conflictsAfter: conflictsBefore,
          };
        }

        // Apply new values
        if (op.newValues.startTime) slot.startTime = op.newValues.startTime;
        if (op.newValues.endTime) slot.endTime = op.newValues.endTime;
        if (op.newValues.dayOfWeek) slot.dayOfWeek = op.newValues.dayOfWeek;
      } else if (op.entityType === 'tasks') {
        const task = simulatedTasks.find((t) => t.id === op.entityId);
        if (!task) {
          return {
            isValid: false,
            rejectReason: `Tugas dengan ID ${op.entityId} tidak ditemukan.`,
            conflictsBefore,
            conflictsAfter: conflictsBefore,
          };
        }

        // Constraint 3: Completed tasks cannot be moved or modified
        if (task.isCompleted) {
          return {
            isValid: false,
            rejectReason: `Tugas yang sudah selesai tidak boleh diubah.`,
            conflictsBefore,
            conflictsAfter: conflictsBefore,
          };
        }

        // Apply new values
        if (op.newValues.deadlineDate) task.deadlineDate = op.newValues.deadlineDate;
        if (op.newValues.priority) task.priority = op.newValues.priority;
      }
    }

    // Re-run deterministic detector on simulated state
    const conflictsAfterList = DeterministicDetector.detectConflicts(
      simulatedSlots,
      simulatedTasks,
      dateToDayMap
    );
    const conflictsAfter = conflictsAfterList.length;

    // Constraint 4: Must reduce conflicts and not introduce new ones
    if (conflictsAfter >= conflictsBefore) {
      return {
        isValid: false,
        rejectReason: `Proposal tidak mengurangi jumlah konflik (Sebelum: ${conflictsBefore}, Sesudah: ${conflictsAfter}).`,
        conflictsBefore,
        conflictsAfter,
      };
    }

    return {
      isValid: true,
      conflictsBefore,
      conflictsAfter,
    };
  }
}

