import { describe, it, expect } from 'bun:test';
import {
  buildAikoProactiveBriefs,
  computeDeadlineAnnoyance,
  computeTaskDeadlineAnnoyance,
  doesScheduleMatchDate,
  getAikoFocusBrief,
} from '../services/aikoBrain';
import { ScheduleWithSubject, ExamWithSubject } from '../../schedule/scheduleSlice';
import { TaskWithSubtasks } from '../../tasks/taskSlice';

const makeSubject = (id: number, name: string, room = 'R101') => ({
  id,
  name,
  room,
  color: '#2563EB',
  bgColor: '#DBEAFE',
  initial: name.charAt(0).toUpperCase(),
});

describe('aikoBrain - Proactive Mascot AI Engine', () => {
  it('prioritizes schedule overlap conflicts first with resolve_conflicts action', () => {
    const subA = makeSubject(1, 'Matematika');
    const subB = makeSubject(2, 'Fisika');
    const schedules: ScheduleWithSubject[] = [
      { id: 1, subjectId: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '09:30', subject: subA },
      { id: 2, subjectId: 2, dayOfWeek: 'Senin', startTime: '09:00', endTime: '10:30', subject: subB },
    ];

    const briefs = buildAikoProactiveBriefs({
      userName: 'Budi Santoso',
      schedules,
      tasks: [],
      exams: [],
      now: new Date('2026-11-30T07:30:00'),
    });

    expect(briefs[0].id).toBe('conflict');
    expect(briefs[0].mood).toBe('surprised');
    expect(briefs[0].primaryAction?.type).toBe('resolve_conflicts');
    expect(briefs[0].message).toContain('tabrakan');
  });

  it('proactively reminds nearest upcoming class today (within 45 mins) and ongoing class', () => {
    const sub = makeSubject(1, 'Kimia', 'Lab 2');
    const schedules: ScheduleWithSubject[] = [
      { id: 10, subjectId: 1, dayOfWeek: 'Senin', startTime: '09:00', endTime: '10:30', subject: sub },
    ];

    // 20 minutes before class
    const beforeBriefs = buildAikoProactiveBriefs({
      userName: 'Siti',
      schedules,
      tasks: [],
      exams: [],
      now: new Date('2026-11-30T08:40:00'), // Monday
    });
    expect(beforeBriefs[0].id).toBe('upcoming_10');
    expect(beforeBriefs[0].badge).toBe('Sebentar Lagi!');
    expect(beforeBriefs[0].message).toContain('20 menit lagi');
    expect(beforeBriefs[0].message).toContain('Kimia');

    // During class
    const duringBriefs = buildAikoProactiveBriefs({
      userName: 'Siti',
      schedules,
      tasks: [],
      exams: [],
      now: new Date('2026-11-30T09:15:00'),
    });
    expect(duringBriefs[0].id).toBe('ongoing_10');
    expect(duringBriefs[0].mood).toBe('sparkle');
    expect(duringBriefs[0].message).toContain('lagi jalan');
  });

  it('matches both recurring weekly schedules and one-off specificDate schedules accurately', () => {
    const sub = makeSubject(1, 'Les Tambahan');
    const oneOff: ScheduleWithSubject = {
      id: 99,
      subjectId: 1,
      dayOfWeek: 'Rabu',
      specificDate: '2026-12-02',
      startTime: '16:00',
      endTime: '17:30',
      subject: sub,
    };
    const weekly: ScheduleWithSubject = {
      id: 100,
      subjectId: 1,
      dayOfWeek: 'Rabu',
      specificDate: null,
      startTime: '08:00',
      endTime: '09:00',
      subject: sub,
    };

    expect(doesScheduleMatchDate(oneOff, 'Rabu', '2026-12-02')).toBe(true);
    expect(doesScheduleMatchDate(oneOff, 'Rabu', '2026-12-09')).toBe(false);
    expect(doesScheduleMatchDate(weekly, 'Rabu', '2026-12-09')).toBe(true);
  });

  it('surfaces urgent tasks, exams, late-night sleep mood, and dynamic Focus companion briefs', () => {
    const tasks: TaskWithSubtasks[] = [
      {
        id: 5,
        subjectId: null,
        title: 'PR Biologi Bab 4',
        deadlineDate: '2026-11-30T12:00:00',
        priority: 'urgent',
        isCompleted: false,
        createdAt: '2026-11-29T00:00:00Z',
        subtasks: [],
      },
    ];
    const exams: ExamWithSubject[] = [
      { id: 7, subjectId: null, title: 'UTS Fisika', examDate: '2026-12-02', daysLeft: 2 },
    ];

    const briefs = buildAikoProactiveBriefs({
      userName: 'Dina',
      streakDays: 5,
      schedules: [],
      tasks,
      exams,
      now: new Date('2026-11-30T09:00:00'),
    });

    expect(briefs.some((b) => b.id === 'task_5' && b.primaryAction?.type === 'start_focus_task')).toBe(true);
    expect(briefs.some((b) => b.id === 'exam_7')).toBe(true);

    const lateNight = buildAikoProactiveBriefs({
      userName: 'Dina',
      schedules: [],
      tasks: [],
      exams: [],
      now: new Date('2026-11-30T23:10:00'),
    });
    expect(lateNight[0].mood).toBe('sleep');

    const focusDone = getAikoFocusBrief({
      isRunning: false,
      remainingSeconds: 0,
      durationMinutes: 25,
      activeTaskTitle: 'PR Biologi',
      justCompleted: true,
    });
    expect(focusDone.mood).toBe('sparkle');
    expect(focusDone.message).toContain('+10 EXP');
  });

  it('escalates warning card annoyance progressively as exam or task deadline gets closer', () => {
    expect(computeDeadlineAnnoyance(10)).toBe(0);
    expect(computeDeadlineAnnoyance(7)).toBeLessThan(computeDeadlineAnnoyance(3));
    expect(computeDeadlineAnnoyance(3)).toBeLessThan(computeDeadlineAnnoyance(1));
    expect(computeDeadlineAnnoyance(1)).toBeLessThan(computeDeadlineAnnoyance(0));
    expect(computeDeadlineAnnoyance(0)).toBe(1);

    expect(computeTaskDeadlineAnnoyance(96)).toBeLessThan(computeTaskDeadlineAnnoyance(24));
    expect(computeTaskDeadlineAnnoyance(24)).toBeLessThan(computeTaskDeadlineAnnoyance(-2));
  });
});

