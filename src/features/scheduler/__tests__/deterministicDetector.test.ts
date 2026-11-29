import { describe, it, expect } from 'bun:test';
import { DeterministicDetector } from '../services/deterministicDetector';
import { ScheduleSlot, TaskDeadline } from '../types/schedulerTypes';

describe('DeterministicDetector', () => {
  it('detects overlapping schedule slots on the same day', () => {
    const slots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 2, dayOfWeek: 'Senin', startTime: '09:30', endTime: '11:00', subjectName: 'Kimia' }, // Overlaps with Fisika!
      { id: 3, dayOfWeek: 'Senin', startTime: '11:00', endTime: '12:30', subjectName: 'Biologi' }, // Safe
    ];

    const conflicts = DeterministicDetector.detectConflicts(slots, []);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].type).toBe('OVERLAP');
    expect(conflicts[0].involvedIds).toContain(1);
    expect(conflicts[0].involvedIds).toContain(2);
  });

  it('detects late-night schedule blocks (between 22:00 and 06:00)', () => {
    const slots: ScheduleSlot[] = [
      { id: 4, dayOfWeek: 'Selasa', startTime: '22:30', endTime: '23:30', subjectName: 'Belajar Mandiri' },
    ];

    const conflicts = DeterministicDetector.detectConflicts(slots, []);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].type).toBe('LATE_NIGHT_BLOCK');
    expect(conflicts[0].involvedIds).toContain(4);
  });

  it('detects multiple high priority tasks colliding with an exam on the same day', () => {
    const slots: ScheduleSlot[] = [
      { id: 5, dayOfWeek: 'Rabu', startTime: '08:00', endTime: '11:00', subjectName: 'Ujian Matematika', isExam: true },
    ];

    const tasks: TaskDeadline[] = [
      { id: 10, title: 'Tugas Berat 1', deadlineDate: '2026-11-18', priority: 'high', isCompleted: false },
      { id: 11, title: 'Tugas Berat 2', deadlineDate: '2026-11-18', priority: 'high', isCompleted: false },
    ];

    // Providing day mapping for date 2026-11-18 (which is Wednesday / Rabu)
    const conflicts = DeterministicDetector.detectConflicts(slots, tasks, { '2026-11-18': 'Rabu' });
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    const examConflict = conflicts.find((c) => c.type === 'EXAM_PREP_COLLISION');
    expect(examConflict).toBeDefined();
    expect(examConflict?.involvedIds).toContain(5);
  });

  it('returns empty array when schedule is completely clean', () => {
    const slots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Kamis', startTime: '07:30', endTime: '09:00', subjectName: 'Matematika' },
      { id: 2, dayOfWeek: 'Kamis', startTime: '09:30', endTime: '11:00', subjectName: 'Bahasa Indonesia' },
      { id: 3, dayOfWeek: 'Kamis', startTime: '13:00', endTime: '14:30', subjectName: 'Sejarah' },
    ];

    const conflicts = DeterministicDetector.detectConflicts(slots, []);
    expect(conflicts.length).toBe(0);
  });
});

