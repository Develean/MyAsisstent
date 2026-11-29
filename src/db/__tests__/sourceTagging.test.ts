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
const { OfflineSyncQueueService } = await import('../../features/network/services/offlineSyncQueue');

describe('Source Tagging, Versioning & Offline Sync Queue', () => {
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

      CREATE TABLE offline_drive_sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
      );
    `);
  });

  it('enqueues task to offline sync queue when written by user', () => {
    LocalDataRepository.saveTask(
      {
        id: 1,
        title: 'Tugas User Baru',
        deadlineDate: '2026-11-20',
        priority: 'high',
        isCompleted: false,
        createdAt: '2026-11-16T10:00:00.000Z',
        subtasks: [],
      },
      'user'
    );

    const pending = OfflineSyncQueueService.getPendingItems();
    expect(pending.length).toBe(1);
    expect(pending[0].entityType).toBe('tasks');
    expect(pending[0].entityId).toBe(1);
    expect(pending[0].action).toBe('UPSERT');

    const row = testDb.query('SELECT version, device_id, updated_at FROM tasks WHERE id = 1;').get() as any;
    expect(row.version).toBe(1);
    expect(row.device_id.length).toBeGreaterThan(0);
    expect(row.updated_at.length).toBeGreaterThan(0);
  });

  it('does NOT enqueue to offline sync queue when written by sync engine (prevents sync echo)', () => {
    LocalDataRepository.saveTask(
      {
        id: 2,
        title: 'Tugas dari Remote Drive',
        deadlineDate: '2026-11-22',
        priority: 'normal',
        isCompleted: false,
        createdAt: '2026-11-16T10:00:00.000Z',
        subtasks: [],
      },
      'sync'
    );

    const pending = OfflineSyncQueueService.getPendingItems();
    expect(pending.length).toBe(0);
  });

  it('enqueues DELETE operation when task is soft-deleted by user', () => {
    LocalDataRepository.saveTask(
      {
        id: 3,
        title: 'Tugas yang akan dihapus',
        deadlineDate: '2026-11-25',
        priority: 'normal',
        isCompleted: false,
        createdAt: '2026-11-16T10:00:00.000Z',
        subtasks: [],
      },
      'user'
    );

    OfflineSyncQueueService.clearQueue();

    LocalDataRepository.deleteTask(3, 'user');

    const row = testDb.query('SELECT deleted_at, version FROM tasks WHERE id = 3;').get() as any;
    expect(row.deleted_at).not.toBeNull();
    expect(row.version).toBe(2);

    const pending = OfflineSyncQueueService.getPendingItems();
    expect(pending.length).toBe(1);
    expect(pending[0].action).toBe('DELETE');
    expect(pending[0].entityId).toBe(3);
  });
});

