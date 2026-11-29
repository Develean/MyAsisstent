import { describe, it, expect, beforeEach, mock } from 'bun:test';
import * as nodeCrypto from 'node:crypto';
import { Database } from 'bun:sqlite';

const secureStoreMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  setItemAsync: async (key: string, value: string) => {
    secureStoreMap.set(key, value);
  },
  getItemAsync: async (key: string) => {
    return secureStoreMap.get(key) || null;
  },
  deleteItemAsync: async (key: string) => {
    secureStoreMap.delete(key);
  },
  setItem: (key: string, value: string) => {
    secureStoreMap.set(key, value);
  },
  getItem: (key: string) => {
    return secureStoreMap.get(key) || null;
  },
}));

mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
    if (!array) return array;
    const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    nodeCrypto.randomFillSync(buffer);
    return array;
  },
  digestStringAsync: async (_algorithm: string, data: string): Promise<string> => {
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
}));

let testDb: Database;

const mockDbAdapter = {
  runSync: (sql: string, params: any[] = []) => {
    const query = testDb.query(sql);
    query.run(...params);
  },
  getFirstSync: <T>(sql: string, params: any[] = []): T | null => {
    const query = testDb.query(sql);
    return (query.get(...params) as T) || null;
  },
  getAllSync: <T>(sql: string, params: any[] = []): T[] => {
    const query = testDb.query(sql);
    return (query.all(...params) as T[]) || [];
  },
  execSync: (sql: string) => {
    testDb.exec(sql);
  },
};

mock.module('../client', () => ({
  getDb: () => mockDbAdapter,
  getRawDb: () => mockDbAdapter,
}));

const { LocalDataRepository } = await import('../repository');

describe('Soft-Delete Query Audit & Visibility', () => {
  beforeEach(() => {
    testDb = new Database(':memory:');
    testDb.exec('PRAGMA foreign_keys = ON;');
    testDb.exec(`
      CREATE TABLE subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        room TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#2563EB',
        bg_color TEXT NOT NULL DEFAULT '#DBEAFE',
        initial TEXT NOT NULL DEFAULT 'M',
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );

      CREATE TABLE schedules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL,
        day_of_week TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL DEFAULT '09:00',
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );

      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        title TEXT NOT NULL,
        deadline_date TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'normal',
        is_completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );

      CREATE TABLE subtasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        is_completed INTEGER NOT NULL DEFAULT 0,
        order_idx INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );

      CREATE TABLE exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        title TEXT NOT NULL,
        exam_date TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );

      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        date TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );
    `);
  });

  it('excludes soft-deleted subjects from loadSubjects()', () => {
    testDb.exec(`
      INSERT INTO subjects (id, name, deleted_at) VALUES (1, 'Matematika', NULL);
      INSERT INTO subjects (id, name, deleted_at) VALUES (2, 'Biologi', '2026-11-16T10:00:00.000Z');
    `);

    const subjects = LocalDataRepository.loadSubjects();
    expect(subjects.length).toBe(1);
    expect(subjects[0].name).toBe('Matematika');
  });

  it('excludes soft-deleted tasks and soft-deleted subtasks from loadTasks()', () => {
    testDb.exec(`
      INSERT INTO tasks (id, title, deadline_date, priority, is_completed, created_at, deleted_at)
      VALUES (10, 'Tugas Fisika', '2026-11-20', 'high', 0, '2026-11-16T10:00:00.000Z', NULL);

      INSERT INTO subtasks (id, task_id, title, is_completed, order_idx, deleted_at)
      VALUES (101, 10, 'Latihan Bab 1', 0, 1, NULL);

      INSERT INTO subtasks (id, task_id, title, is_completed, order_idx, deleted_at)
      VALUES (102, 10, 'Latihan Bab 2 (Dihapus)', 0, 2, '2026-11-16T10:00:00.000Z');

      INSERT INTO tasks (id, title, deadline_date, priority, is_completed, created_at, deleted_at)
      VALUES (20, 'Tugas Kimia Dihapus', '2026-11-21', 'normal', 0, '2026-11-16T11:00:00.000Z', '2026-11-16T11:00:00.000Z');
    `);

    const tasks = LocalDataRepository.loadTasks();
    expect(tasks.length).toBe(1);
    expect(tasks[0].id).toBe(10);
    expect(tasks[0].title).toBe('Tugas Fisika');
    expect(tasks[0].subtasks.length).toBe(1);
    expect(tasks[0].subtasks[0].id).toBe(101);
  });

  it('excludes soft-deleted schedules from loadSchedules()', () => {
    testDb.exec(`
      INSERT INTO subjects (id, name, deleted_at) VALUES (5, 'Bahasa Inggris', NULL);
      INSERT INTO schedules (id, subject_id, day_of_week, start_time, end_time, deleted_at)
      VALUES (50, 5, 'Senin', '08:00', '09:30', NULL);
      INSERT INTO schedules (id, subject_id, day_of_week, start_time, end_time, deleted_at)
      VALUES (51, 5, 'Rabu', '10:00', '11:30', '2026-11-16T10:00:00.000Z');
    `);

    const schedules = LocalDataRepository.loadSchedules();
    expect(schedules.length).toBe(1);
    expect(schedules[0].id).toBe(50);
  });

  it('excludes soft-deleted exams and notes', () => {
    testDb.exec(`
      INSERT INTO exams (id, title, exam_date, deleted_at) VALUES (1, 'UTS Matematika', '2026-11-25', NULL);
      INSERT INTO exams (id, title, exam_date, deleted_at) VALUES (2, 'UAS Biologi', '2026-12-01', '2026-11-16T10:00:00.000Z');

      INSERT INTO notes (id, date, content, created_at, deleted_at) VALUES (1, '2026-11-16', 'Catatan aktif', '2026-11-16', NULL);
      INSERT INTO notes (id, date, content, created_at, deleted_at) VALUES (2, '2026-11-16', 'Catatan terhapus', '2026-11-16', '2026-11-16T10:00:00.000Z');
    `);

    const exams = LocalDataRepository.loadExams();
    expect(exams.length).toBe(1);
    expect(exams[0].id).toBe(1);

    const notes = LocalDataRepository.loadNotes();
    expect(notes.length).toBe(1);
    expect(notes[0].id).toBe(1);
  });
});
