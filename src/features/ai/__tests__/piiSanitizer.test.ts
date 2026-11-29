import { describe, it, expect } from 'bun:test';
import { PiiSanitizer } from '../services/piiSanitizer';
import { ScheduleSlot, TaskDeadline } from '../../scheduler/types/schedulerTypes';

describe('PiiSanitizer', () => {
  it('scrubs student names, personal notes, and emails into anonymized tokens', () => {
    const rawSlots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika Pak Budi Ruang 102' },
      { id: 2, dayOfWeek: 'Senin', startTime: '09:30', endTime: '11:00', subjectName: 'Les Matematika Bu Siti' },
    ];

    const rawTasks: TaskDeadline[] = [
      { id: 10, title: 'Kerjakan PR hal 50 kirim ke email budi@sekolah.sch.id', deadlineDate: '2026-11-20', priority: 'high', isCompleted: false },
    ];

    const sanitized = PiiSanitizer.sanitize(rawSlots, rawTasks);

    // Verify zero PII leakage
    const payloadString = JSON.stringify(sanitized.payload);
    expect(payloadString).not.toContain('Pak Budi');
    expect(payloadString).not.toContain('Bu Siti');
    expect(payloadString).not.toContain('budi@sekolah.sch.id');
    expect(payloadString).not.toContain('Ruang 102');

    // Verify structural properties preserved
    expect(sanitized.payload.slots.length).toBe(2);
    expect(sanitized.payload.tasks.length).toBe(1);
    expect(sanitized.payload.slots[0].startTime).toBe('08:00');
    expect(sanitized.payload.slots[0].endTime).toBe('10:00');
  });

  it('restores original entity references upon desanitizing', () => {
    const rawSlots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika Pak Budi' },
    ];

    const sanitized = PiiSanitizer.sanitize(rawSlots, []);
    const restoredTitle = PiiSanitizer.getOriginalSubjectName(1, sanitized.mapping);
    expect(restoredTitle).toBe('Fisika Pak Budi');
  });
});

