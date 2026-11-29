import { describe, it, expect } from 'bun:test';
import { ProposalSimulator } from '../services/proposalSimulator';
import { ScheduleSlot, TaskDeadline, AiScheduleProposal } from '../types/schedulerTypes';

describe('ProposalSimulator', () => {
  const baseSlots: ScheduleSlot[] = [
    { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
    { id: 2, dayOfWeek: 'Senin', startTime: '09:30', endTime: '11:00', subjectName: 'Kimia' }, // Overlap
  ];

  const baseTasks: TaskDeadline[] = [
    { id: 10, title: 'Tugas Selesai', deadlineDate: '2026-11-20', priority: 'normal', isCompleted: true },
    { id: 20, title: 'Tugas Aktif', deadlineDate: '2026-11-21', priority: 'normal', isCompleted: false },
  ];

  it('approves valid proposal that successfully resolves an overlap conflict', () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_resolve_overlap_1',
      reasoning: 'Menggeser jadwal Kimia ke 10:15 agar tidak bentrok dengan Fisika',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 2,
          previousValues: { startTime: '09:30', endTime: '11:00' },
          newValues: { startTime: '10:15', endTime: '11:45' },
        },
      ],
    };

    const res = ProposalSimulator.simulate(baseSlots, baseTasks, proposal);
    expect(res.isValid).toBe(true);
    expect(res.conflictsBefore).toBe(1);
    expect(res.conflictsAfter).toBe(0);
  });

  it('rejects proposal attempting to move an immutable exam', () => {
    const examSlots: ScheduleSlot[] = [
      { id: 5, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'UTS Fisika', isExam: true },
      { id: 6, dayOfWeek: 'Senin', startTime: '09:00', endTime: '10:30', subjectName: 'Les' },
    ];

    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_move_exam',
      reasoning: 'Menggeser ujian',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 5, // Attempting to move exam slot!
          previousValues: { startTime: '08:00' },
          newValues: { startTime: '11:00' },
        },
      ],
    };

    const res = ProposalSimulator.simulate(examSlots, baseTasks, proposal);
    expect(res.isValid).toBe(false);
    expect(res.rejectReason).toContain('Jadwal ujian bersifat kebal');
  });

  it('rejects proposal attempting to move a completed task', () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_move_completed',
      reasoning: 'Mengubah deadline tugas selesai',
      operations: [
        {
          action: 'MOVE_TASK',
          entityType: 'tasks',
          entityId: 10, // Completed task!
          previousValues: { deadlineDate: '2026-11-20' },
          newValues: { deadlineDate: '2026-11-25' },
        },
      ],
    };

    const res = ProposalSimulator.simulate(baseSlots, baseTasks, proposal);
    expect(res.isValid).toBe(false);
    expect(res.rejectReason).toContain('Tugas yang sudah selesai tidak boleh diubah');
  });

  it('rejects proposal with more than 5 operations per batch', () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_too_many_ops',
      reasoning: 'Batch terlalu besar',
      operations: [1, 2, 3, 4, 5, 6].map((i) => ({
        action: 'ADJUST_SCHEDULE' as const,
        entityType: 'schedules' as const,
        entityId: i,
        previousValues: {},
        newValues: { startTime: '08:00' },
      })),
    };

    const res = ProposalSimulator.simulate(baseSlots, baseTasks, proposal);
    expect(res.isValid).toBe(false);
    expect(res.rejectReason).toContain('Maksimal 5 operasi');
  });

  it('rejects proposal targeting non-existent entity IDs', () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_unknown_id',
      reasoning: 'ID palsu',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 9999, // Unknown ID
          previousValues: {},
          newValues: { startTime: '08:00' },
        },
      ],
    };

    const res = ProposalSimulator.simulate(baseSlots, baseTasks, proposal);
    expect(res.isValid).toBe(false);
    expect(res.rejectReason).toContain('tidak ditemukan');
  });

  it('rejects proposal if it introduces a new conflict or fails to reduce conflicts', () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_bad_shift',
      reasoning: 'Menggeser jadwal ke jam malam',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 2,
          previousValues: { startTime: '09:30', endTime: '11:00' },
          newValues: { startTime: '23:00', endTime: '23:45' }, // Shifts into late night!
        },
      ],
    };

    const res = ProposalSimulator.simulate(baseSlots, baseTasks, proposal);
    expect(res.isValid).toBe(false);
    expect(res.rejectReason).toContain('tidak mengurangi jumlah konflik');
  });
});

