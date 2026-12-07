import { describe, it, expect, beforeEach } from 'bun:test';
import fs from 'fs';
import path from 'path';
import scheduleReducer, {
  setSchedules,
  setExams,
  deleteSchedule,
  deleteExam,
} from '../scheduleSlice';
import taskReducer, { setTasks, deleteTask } from '../../tasks/taskSlice';
import noteReducer, { setNotes, deleteNote } from '../../notes/noteSlice';
import { LocalDataRepository } from '../../../db/repository';
import { resetWebDb } from '../../../db/webFallbackStore';

const MODAL_FILES = [
  'src/features/schedule/components/SubjectDetailModal.tsx',
  'src/features/schedule/components/ExamDetailModal.tsx',
  'src/features/tasks/components/TaskDetailModal.tsx',
  'src/features/tasks/components/AllTasksModal.tsx',
  'src/features/notes/components/NotesModal.tsx',
];

describe('Manual delete flows (schedule, exam, task, note)', () => {
  beforeEach(() => {
    resetWebDb();
  });

  it('removes schedule, exam, task, and note from both Redux slices and persisted LocalDataRepository', () => {
    const subject = {
      id: 10,
      name: 'Matematika',
      room: 'R-101',
      teacher: 'Pak Budi',
      color: '#2563EB',
      bgColor: '#DBEAFE',
      initial: 'M',
    };
    const schedule = {
      id: 101,
      subjectId: 10,
      dayOfWeek: 'Senin',
      startTime: '08:00',
      endTime: '09:30',
      subject,
    };
    const exam = {
      id: 201,
      subjectId: 10,
      title: 'UTS Matematika',
      examDate: '2026-12-15',
      daysLeft: 9,
      subject,
    };
    const task = {
      id: 301,
      subjectId: 10,
      title: 'PR Integral',
      deadlineDate: '2026-12-12T23:59:00.000Z',
      priority: 'normal' as const,
      isCompleted: false,
      createdAt: '2026-12-06T10:00:00.000Z',
      subtasks: [
        { id: 3011, taskId: 301, title: 'Kerjakan nomor 1-5', isCompleted: false, orderIdx: 0 },
      ],
    };
    const note = {
      id: 401,
      subjectId: 10,
      date: '2026-12-06',
      content: 'Rumus integral parsial',
      createdAt: '2026-12-06T10:00:00.000Z',
      subject,
    };

    LocalDataRepository.saveSubject(subject, 'user');
    LocalDataRepository.saveSchedule(schedule, 'user');
    LocalDataRepository.saveExam(exam, 'user');
    LocalDataRepository.saveTask(task, 'user');
    LocalDataRepository.saveNote(note, 'user');

    let schState = scheduleReducer(undefined, setSchedules([schedule]));
    schState = scheduleReducer(schState, setExams([exam]));
    let tState = taskReducer(undefined, setTasks([task]));
    let nState = noteReducer(undefined, setNotes([note]));

    schState = scheduleReducer(schState, deleteSchedule(schedule.id));
    LocalDataRepository.deleteSchedule(schedule.id, 'user');

    schState = scheduleReducer(schState, deleteExam(exam.id));
    LocalDataRepository.deleteExam(exam.id, 'user');

    tState = taskReducer(tState, deleteTask(task.id));
    LocalDataRepository.deleteTask(task.id, 'user');

    nState = noteReducer(nState, deleteNote(note.id));
    LocalDataRepository.deleteNote(note.id, 'user');

    expect(schState.schedules).toHaveLength(0);
    expect(schState.exams).toHaveLength(0);
    expect(tState.tasks).toHaveLength(0);
    expect(nState.notes).toHaveLength(0);

    expect(LocalDataRepository.loadSchedules().some((s) => s.id === schedule.id)).toBe(false);
    expect(LocalDataRepository.loadExams().some((e) => e.id === exam.id)).toBe(false);
    expect(LocalDataRepository.loadTasks().some((t) => t.id === task.id)).toBe(false);
    expect(LocalDataRepository.loadNotes().some((n) => n.id === note.id)).toBe(false);
  });

  it('does not use Web-broken Alert.alert or nested TouchableWithoutFeedback in delete-capable modals', () => {
    const repoRoot = path.resolve(__dirname, '../../../..');
    for (const rel of MODAL_FILES) {
      const content = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
      expect(content).not.toContain('Alert.alert(');
      expect(content).not.toContain('TouchableWithoutFeedback');
    }
  });
});

