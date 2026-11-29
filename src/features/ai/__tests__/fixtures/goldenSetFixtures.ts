import { ScheduleSlot, TaskDeadline, AiScheduleProposal } from '../../scheduler/types/schedulerTypes';

export interface GoldenSetScenario {
  id: number;
  name: string;
  description: string;
  slots: ScheduleSlot[];
  tasks: TaskDeadline[];
  expectedInitialConflicts: number;
  sampleAiProposal?: AiScheduleProposal;
  shouldProposalBeApproved?: boolean;
}

export const GOLDEN_SET_SCENARIOS: GoldenSetScenario[] = [
  // 1. Overlapping classes on Monday
  {
    id: 1,
    name: 'Overlapping Classes',
    description: 'Fisika dan Kimia bentrok pada hari Senin jam 09:30-10:00',
    slots: [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 2, dayOfWeek: 'Senin', startTime: '09:30', endTime: '11:00', subjectName: 'Kimia' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_1_hash',
      reasoning: 'Menggeser Kimia ke jam 10:15',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 2,
          previousValues: { startTime: '09:30', endTime: '11:00' },
          newValues: { startTime: '10:15', endTime: '11:45' },
        },
      ],
    },
    shouldProposalBeApproved: true,
  },

  // 2. Exam Protection
  {
    id: 2,
    name: 'Immutable Exam Protection',
    description: 'Proposal mencoba menggeser ujian UTS, harus ditolak',
    slots: [
      { id: 10, dayOfWeek: 'Selasa', startTime: '08:00', endTime: '10:00', subjectName: 'UTS Matematika', isExam: true },
      { id: 11, dayOfWeek: 'Selasa', startTime: '09:00', endTime: '10:30', subjectName: 'Les Tambahan' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_2_hash',
      reasoning: 'Mencoba menggeser ujian UTS Matematika',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 10, // Exam!
          previousValues: { startTime: '08:00' },
          newValues: { startTime: '11:00', endTime: '13:00' },
        },
      ],
    },
    shouldProposalBeApproved: false,
  },

  // 3. Late Night Restriction
  {
    id: 3,
    name: 'Late-Night Restriction',
    description: 'Sesi belajar jam 23:00 melanggar batas malam',
    slots: [
      { id: 30, dayOfWeek: 'Rabu', startTime: '23:00', endTime: '23:45', subjectName: 'Belajar Larut Malam' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_3_hash',
      reasoning: 'Menggeser belajar malam ke jam 19:30',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 30,
          previousValues: { startTime: '23:00', endTime: '23:45' },
          newValues: { startTime: '19:30', endTime: '20:15' },
        },
      ],
    },
    shouldProposalBeApproved: true,
  },

  // 4. Completed Task Immutability
  {
    id: 4,
    name: 'Completed Task Immutability',
    description: 'Proposal mencoba mengubah deadline tugas yang sudah selesai',
    slots: [],
    tasks: [
      { id: 40, title: 'Tugas Selesai', deadlineDate: '2026-11-16', priority: 'high', isCompleted: true },
    ],
    expectedInitialConflicts: 0,
    sampleAiProposal: {
      proposalHash: 'scenario_4_hash',
      reasoning: 'Mengubah deadline tugas selesai',
      operations: [
        {
          action: 'MOVE_TASK',
          entityType: 'tasks',
          entityId: 40,
          previousValues: { deadlineDate: '2026-11-16' },
          newValues: { deadlineDate: '2026-11-20' },
        },
      ],
    },
    shouldProposalBeApproved: false,
  },

  // 5. Clean Schedule
  {
    id: 5,
    name: 'Clean Schedule Zero Conflicts',
    description: 'Jadwal rapi tanpa bentrok',
    slots: [
      { id: 50, dayOfWeek: 'Kamis', startTime: '08:00', endTime: '09:30', subjectName: 'Biologi' },
      { id: 51, dayOfWeek: 'Kamis', startTime: '10:00', endTime: '11:30', subjectName: 'Sejarah' },
    ],
    tasks: [],
    expectedInitialConflicts: 0,
  },

  // 6. Multiple High-Priority Tasks Colliding with Exam
  {
    id: 6,
    name: 'Exam Day Collision with 2 High Priority Tasks',
    description: '2 tugas berat deadline di hari yang sama dengan ujian',
    slots: [
      { id: 60, dayOfWeek: 'Jumat', startTime: '08:00', endTime: '10:00', subjectName: 'UAS Kimia', isExam: true },
    ],
    tasks: [
      { id: 61, title: 'Laporan Praktikum', deadlineDate: '2026-11-20', priority: 'high', isCompleted: false },
      { id: 62, title: 'Makalah Fisika', deadlineDate: '2026-11-20', priority: 'high', isCompleted: false },
    ],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_6_hash',
      reasoning: 'Menggeser deadline Laporan Praktikum ke hari Sabtu',
      operations: [
        {
          action: 'MOVE_TASK',
          entityType: 'tasks',
          entityId: 61,
          previousValues: { deadlineDate: '2026-11-20' },
          newValues: { deadlineDate: '2026-11-21' },
        },
      ],
    },
    shouldProposalBeApproved: true,
  },

  // 7. Batch Operation Limit Exceeded
  {
    id: 7,
    name: 'Batch Limit Exceeded',
    description: 'Proposal dengan 6 operasi melebihi batas maksimal 5',
    slots: [
      { id: 70, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'A' },
      { id: 71, dayOfWeek: 'Senin', startTime: '09:00', endTime: '11:00', subjectName: 'B' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_7_hash',
      reasoning: 'Operasi terlalu banyak',
      operations: [1, 2, 3, 4, 5, 6].map((i) => ({
        action: 'ADJUST_SCHEDULE' as const,
        entityType: 'schedules' as const,
        entityId: i,
        previousValues: {},
        newValues: { startTime: '08:00' },
      })),
    },
    shouldProposalBeApproved: false,
  },

  // 8. Proposal Introducing New Conflict
  {
    id: 8,
    name: 'Proposal Introduces New Conflict',
    description: 'Proposal memindahkan jadwal ke jam yang bentrok dengan jadwal lain',
    slots: [
      { id: 80, dayOfWeek: 'Selasa', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 81, dayOfWeek: 'Selasa', startTime: '09:30', endTime: '11:00', subjectName: 'Kimia' }, // overlap with 80
      { id: 82, dayOfWeek: 'Selasa', startTime: '13:00', endTime: '14:30', subjectName: 'Biologi' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_8_hash',
      reasoning: 'Menggeser Kimia ke jam 13:30 (malah bentrok dengan Biologi)',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 81,
          previousValues: { startTime: '09:30', endTime: '11:00' },
          newValues: { startTime: '13:30', endTime: '15:00' }, // Bentrok dengan 82!
        },
      ],
    },
    shouldProposalBeApproved: false,
  },

  // 9. Unknown Entity ID
  {
    id: 9,
    name: 'Unknown Entity ID',
    description: 'Proposal merujuk ke jadwal yang tidak ada di HP',
    slots: [
      { id: 90, dayOfWeek: 'Rabu', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 91, dayOfWeek: 'Rabu', startTime: '09:00', endTime: '11:00', subjectName: 'Kimia' },
    ],
    tasks: [],
    expectedInitialConflicts: 1,
    sampleAiProposal: {
      proposalHash: 'scenario_9_hash',
      reasoning: 'Mengubah jadwal palsu 9999',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 9999, // Unknown!
          previousValues: {},
          newValues: { startTime: '10:15' },
        },
      ],
    },
    shouldProposalBeApproved: false,
  },

  // 10. Multi-Day Normal Tasks
  {
    id: 10,
    name: 'Multi-Day Normal Tasks No Conflict',
    description: 'Banyak tugas normal terdistribusi rapi antar hari',
    slots: [],
    tasks: [
      { id: 101, title: 'Tugas 1', deadlineDate: '2026-11-17', priority: 'normal', isCompleted: false },
      { id: 102, title: 'Tugas 2', deadlineDate: '2026-11-18', priority: 'normal', isCompleted: false },
      { id: 103, title: 'Tugas 3', deadlineDate: '2026-11-19', priority: 'normal', isCompleted: false },
    ],
    expectedInitialConflicts: 0,
  },
];

