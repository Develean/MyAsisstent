import { ScheduleSlot, TaskDeadline, DetectedConflict } from '../types/schedulerTypes';

/**
 * Converts HH:mm time string to minutes since midnight for easy comparison.
 */
export const timeToMinutes = (timeStr: string): number => {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export class DeterministicDetector {
  /**
   * Deterministically detects overlaps, late night violations, and exam prep collisions.
   */
  static detectConflicts(
    slots: ScheduleSlot[],
    tasks: TaskDeadline[],
    dateToDayMap: Record<string, string> = {}
  ): DetectedConflict[] {
    const conflicts: DetectedConflict[] = [];

    // Group slots by dayOfWeek
    const slotsByDay = new Map<string, ScheduleSlot[]>();
    for (const slot of slots) {
      const day = slot.dayOfWeek;
      const current = slotsByDay.get(day) || [];
      current.push(slot);
      slotsByDay.set(day, current);
    }

    // 1. Detect slot overlaps per day
    for (const [day, daySlots] of slotsByDay.entries()) {
      for (let i = 0; i < daySlots.length; i++) {
        const slotA = daySlots[i];
        const startA = timeToMinutes(slotA.startTime);
        const endA = timeToMinutes(slotA.endTime);

        for (let j = i + 1; j < daySlots.length; j++) {
          const slotB = daySlots[j];
          const startB = timeToMinutes(slotB.startTime);
          const endB = timeToMinutes(slotB.endTime);

          // Overlap condition: startA < endB && endA > startB
          if (startA < endB && endA > startB) {
            conflicts.push({
              type: 'OVERLAP',
              description: `Jadwal bentrok antara ${slotA.subjectName || 'Jadwal'} (${slotA.startTime}-${slotA.endTime}) dan ${slotB.subjectName || 'Jadwal'} (${slotB.startTime}-${slotB.endTime}) di hari ${day}.`,
              involvedIds: [slotA.id, slotB.id],
              dayOfWeek: day,
            });
          }
        }
      }
    }

    // 2. Detect late-night blocks (22:00 to 06:00)
    for (const slot of slots) {
      const startMin = timeToMinutes(slot.startTime);
      const endMin = timeToMinutes(slot.endTime);

      const isLateNight = startMin >= 22 * 60 || startMin < 6 * 60 || endMin > 22 * 60;
      if (isLateNight) {
        conflicts.push({
          type: 'LATE_NIGHT_BLOCK',
          description: `Jadwal ${slot.subjectName || 'Sesi'} (${slot.startTime}-${slot.endTime}) berada pada jam istirahat malam (22:00-06:00).`,
          involvedIds: [slot.id],
          dayOfWeek: slot.dayOfWeek,
        });
      }
    }

    // 3. Detect high-priority task deadlines colliding with exams on the same day
    const examSlots = slots.filter((s) => s.isExam);
    for (const exam of examSlots) {
      // Find tasks whose deadline maps to the exam's day
      const collidingTasks = tasks.filter((t) => {
        if (t.isCompleted) return false;
        if (t.priority !== 'high') return false;
        const taskDay = dateToDayMap[t.deadlineDate];
        return taskDay === exam.dayOfWeek;
      });

      if (collidingTasks.length >= 2) {
        conflicts.push({
          type: 'EXAM_PREP_COLLISION',
          description: `Ada ${collidingTasks.length} tugas prioritas tinggi bertepatan dengan ujian ${exam.subjectName || 'Ujian'} di hari ${exam.dayOfWeek}.`,
          involvedIds: [exam.id, ...collidingTasks.map((t) => t.id)],
          dayOfWeek: exam.dayOfWeek,
        });
      }
    }

    return conflicts;
  }
}

