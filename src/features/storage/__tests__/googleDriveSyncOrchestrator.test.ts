import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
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

const { supabase } = await import('../../auth/services/supabaseAuth');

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

mock.module('../../../db/client', () => ({
  getDb: () => mockDbAdapter,
  getRawDb: () => mockDbAdapter,
}));

const { LocalDataRepository } = await import('../../../db/repository');
const { SecureStorageAdapter } = await import('../../../shared/utils/secureStorage');
const { OfflineSyncQueueService } = await import('../../network/services/offlineSyncQueue');
const { GoogleDriveSyncOrchestrator } = await import('../services/googleDriveSyncOrchestrator');
const { DriveSyncEngine } = await import('../services/driveSyncEngine');

let supaSpies: Array<{ mockRestore: () => void }> = [];

describe('GoogleDriveSyncOrchestrator - Per-Account Google Drive Storage', () => {
  beforeEach(async () => {
    secureStoreMap.clear();
    await SecureStorageAdapter.removeItem('gdrive_access_token');
    await SecureStorageAdapter.removeItem('gdrive_refresh_token');
    await SecureStorageAdapter.removeItem('gdrive_account_email');
    await SecureStorageAdapter.removeItem('gdrive_last_sync_at');
    supaSpies = [
      spyOn(supabase.auth, 'getSession').mockImplementation(
        async () => ({ data: { session: null }, error: null }) as any
      ),
      spyOn(supabase.auth, 'signOut').mockImplementation(
        async () => ({ error: null }) as any
      ),
    ];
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
      CREATE TABLE user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL,
        school TEXT NOT NULL DEFAULT '',
        grade TEXT NOT NULL DEFAULT '',
        current_level INTEGER NOT NULL DEFAULT 1,
        level_title TEXT NOT NULL DEFAULT 'Pelajar Baru',
        current_exp INTEGER NOT NULL DEFAULT 0,
        max_exp INTEGER NOT NULL DEFAULT 100,
        streak_days INTEGER NOT NULL DEFAULT 0,
        last_active_date TEXT NOT NULL DEFAULT '',
        has_completed_onboarding INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        device_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT '',
        deleted_at TEXT
      );
      CREATE TABLE user_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        needs_credentials INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        last_login TEXT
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

    await SecureStorageAdapter.setItem('gdrive_access_token', 'valid_google_token');
    await SecureStorageAdapter.setItem('gdrive_refresh_token', 'valid_refresh_token');
    await SecureStorageAdapter.setItem('gdrive_account_email', 'akmal@gmail.com');
  });

  afterEach(() => {
    for (const s of supaSpies) s.mockRestore();
    supaSpies = [];
  });

  it('exports ONLY domain tables and strictly excludes credentials', () => {
    testDb.exec(`
      INSERT INTO user_accounts (name, email, password_hash, salt, created_at)
      VALUES ('Akmal', 'akmal@gmail.com', 'super_secret_hash', 'super_secret_salt', '2026-11-16T00:00:00.000Z');
    `);
    LocalDataRepository.saveTask(
      {
        id: 1,
        title: 'Tugas Matematika',
        deadlineDate: '2026-12-01',
        priority: 'high',
        isCompleted: false,
        createdAt: '2026-11-27T10:00:00.000Z',
        subtasks: [],
      },
      'user'
    );

    const bundle = LocalDataRepository.exportSyncBundle();
    expect(() => DriveSyncEngine.validateSecurityBoundary(bundle)).not.toThrow();
    const json = JSON.stringify(bundle);
    expect(json).not.toContain('super_secret_hash');
    expect(json).not.toContain('super_secret_salt');
    expect(bundle.tasks.length).toBe(1);
    expect(bundle.tasks[0].title).toBe('Tugas Matematika');
  });

  it('creates initial myasisten_sync.json in personal Drive appDataFolder for a brand new Google user', async () => {
    LocalDataRepository.saveUserProfile({ name: 'Akmal', hasCompletedOnboarding: true }, 'user');
    expect(OfflineSyncQueueService.getPendingCount()).toBeGreaterThan(0);

    let uploadedMethod = '';
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any, init?: any) => {
      const url = String(input);
      if (url.includes('spaces=appDataFolder')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url.includes('/upload/drive/v3/files')) {
        uploadedMethod = init?.method || 'POST';
        return new Response(
          JSON.stringify({ id: 'drive_file_1', modifiedTime: '2026-11-27T15:00:00.000Z' }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    }) as any;

    try {
      const res = await GoogleDriveSyncOrchestrator.syncNow();
      expect(res.ok).toBe(true);
      expect(res.hadRemoteData).toBe(false);
      expect(uploadedMethod).toBe('POST');
      expect(OfflineSyncQueueService.getPendingCount()).toBe(0);
      expect(await SecureStorageAdapter.getItem('gdrive_last_sync_at')).toBe('2026-11-27T15:00:00.000Z');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('downloads and merges remote Drive data into local SQLite with zero sync echo', async () => {
    const remoteBundle = {
      schemaVersion: 1,
      lastModified: '2026-11-27T14:00:00.000Z',
      subjects: [
        {
          id: 7,
          name: 'Kalkulus',
          room: 'Lab 2',
          color: '#2563EB',
          bgColor: '#DBEAFE',
          initial: 'K',
          version: 2,
          deviceId: 'dev_old_phone',
          updatedAt: '2026-11-27T14:00:00.000Z',
          deletedAt: null,
        },
      ],
      schedules: [],
      tasks: [
        {
          id: 99,
          subjectId: 7,
          title: 'PR Integral dari HP Lama',
          deadlineDate: '2026-12-05',
          priority: 'high',
          isCompleted: false,
          createdAt: '2026-11-27T13:00:00.000Z',
          version: 1,
          deviceId: 'dev_old_phone',
          updatedAt: '2026-11-27T14:00:00.000Z',
          deletedAt: null,
        },
      ],
      subtasks: [],
      exams: [],
      notes: [],
      userProfile: {
        id: 1,
        name: 'Akmal',
        currentLevel: 5,
        levelTitle: 'Wisudawan',
        currentExp: 40,
        maxExp: 300,
        streakDays: 21,
        hasCompletedOnboarding: true,
        version: 3,
        deviceId: 'dev_old_phone',
        updatedAt: '2026-11-27T14:00:00.000Z',
        deletedAt: null,
      },
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      if (url.includes('spaces=appDataFolder')) {
        return new Response(
          JSON.stringify({ files: [{ id: 'drive_file_99', name: 'myasisten_sync.json' }] }),
          { status: 200 }
        );
      }
      if (url.includes('/drive/v3/files/drive_file_99?alt=media')) {
        return new Response(JSON.stringify(remoteBundle), { status: 200 });
      }
      if (url.includes('/upload/drive/v3/files/drive_file_99')) {
        return new Response(
          JSON.stringify({ id: 'drive_file_99', modifiedTime: '2026-11-27T15:30:00.000Z' }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    }) as any;

    try {
      const res = await GoogleDriveSyncOrchestrator.syncNow();
      expect(res.ok).toBe(true);
      expect(res.hadRemoteData).toBe(true);

      const tasks = LocalDataRepository.loadTasks();
      expect(tasks.length).toBe(1);
      expect(tasks[0].title).toBe('PR Integral dari HP Lama');

      const profile = LocalDataRepository.loadUserProfile();
      expect(profile?.currentLevel).toBe(5);
      expect(profile?.streakDays).toBe(21);

      // Zero sync echo
      expect(OfflineSyncQueueService.getPendingCount()).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('automatically refreshes expired Google Drive token on HTTP 401 and retries sync', async () => {
    let findAttempts = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any) => {
      const url = String(input);
      if (url.includes('spaces=appDataFolder')) {
        findAttempts++;
        if (findAttempts === 1) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
        }
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'brand_new_drive_token' }), {
          status: 200,
        });
      }
      if (url.includes('/upload/drive/v3/files')) {
        return new Response(
          JSON.stringify({ id: 'drive_file_new', modifiedTime: '2026-11-27T16:00:00.000Z' }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    }) as any;

    try {
      const res = await GoogleDriveSyncOrchestrator.syncNow();
      expect(res.ok).toBe(true);
      expect(findAttempts).toBe(2);
      expect(await SecureStorageAdapter.getItem('gdrive_access_token')).toBe('brand_new_drive_token');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

