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

describe('LocalDataRepository - Google Registration & Login', () => {
  beforeEach(() => {
    secureStoreMap.clear();
    testDb = new Database(':memory:');
    testDb.exec('PRAGMA foreign_keys = ON;');
    testDb.exec(`
      CREATE TABLE user_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        needs_credentials INTEGER NOT NULL DEFAULT 0,
        auth_provider TEXT NOT NULL DEFAULT 'email',
        avatar_url TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        last_login TEXT
      );

      CREATE TABLE active_sessions (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL,
        logged_in_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
      );

      CREATE TABLE auth_rate_limit (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until_ms INTEGER NOT NULL DEFAULT 0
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

  it('registers a brand new student account using Google and establishes active session', async () => {
    const res = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'Akmal@gmail.com',
      avatarUrl: 'https://lh3.googleusercontent.com/avatar.png',
    });

    expect(res.ok).toBe(true);
    expect(res.isNewAccount).toBe(true);
    expect(res.user?.email).toBe('akmal@gmail.com');
    expect(res.user?.authProvider).toBe('google');
    expect(res.user?.needsCredentials).toBe(false);

    const active = await LocalDataRepository.getActiveSessionUser();
    expect(active).not.toBeNull();
    expect(active?.email).toBe('akmal@gmail.com');
    expect(active?.authProvider).toBe('google');
  });

  it('logs in returning Google user without resetting existing profile level & streak', async () => {
    await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'akmal@gmail.com',
    });

    LocalDataRepository.saveUserProfile({
      name: 'Akmal Zeg',
      currentLevel: 4,
      levelTitle: 'Master Belajar',
      currentExp: 65,
      maxExp: 200,
      streakDays: 12,
      hasCompletedOnboarding: true,
    });

    await LocalDataRepository.clearActiveSession();

    const relogin = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'AKMAL@gmail.com',
    });

    expect(relogin.ok).toBe(true);
    expect(relogin.isNewAccount).toBe(false);

    const profile = LocalDataRepository.loadUserProfile();
    expect(profile?.currentLevel).toBe(4);
    expect(profile?.streakDays).toBe(12);
  });

  it('rejects a DIFFERENT Google account on a single-user device to prevent data collision', async () => {
    await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Siswa Pertama',
      email: 'siswa1@gmail.com',
    });

    const res = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Siswa Kedua',
      email: 'siswa2@gmail.com',
    });

    expect(res.ok).toBe(false);
    expect(res.code).toBe('DIFFERENT_ACCOUNT_EXISTS');
    expect(res.existingEmail).toBe('siswa1@gmail.com');
  });

  it('guides Google-only account users if they attempt password login', async () => {
    await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'akmal@gmail.com',
    });

    const loginAttempt = await LocalDataRepository.authenticateUser(
      'akmal@gmail.com',
      'SomePassword123'
    );

    expect(loginAttempt.ok).toBe(false);
    expect(loginAttempt.code).toBe('GOOGLE_ONLY_ACCOUNT');
    expect(loginAttempt.error).toContain('Google');
  });

  it('marks hasCompletedOnboarding true on returning Google login even if existing named profile was false', async () => {
    await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'akmal@gmail.com',
    });

    // Simulate existing named profile whose onboarding flag was still false
    LocalDataRepository.saveUserProfile({
      name: 'Akmal Zeg',
      hasCompletedOnboarding: false,
    });
    await LocalDataRepository.clearActiveSession();

    const relogin = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Akmal Zeg',
      email: 'akmal@gmail.com',
    });

    expect(relogin.ok).toBe(true);
    expect(relogin.isNewAccount).toBe(false);
    const profile = LocalDataRepository.loadUserProfile();
    expect(profile?.hasCompletedOnboarding).toBe(true);
  });

  it('seamlessly upgrades a legacy needs_credentials = 1 account when signing in with Google', async () => {
    testDb.exec(`
      INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at)
      VALUES ('Siswa Lama', 'local_user_123@myasisten.local', '', '', 1, '2026-01-01T00:00:00.000Z');
    `);

    const res = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Siswa Lama',
      email: 'siswalama@gmail.com',
    });

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('siswalama@gmail.com');
    expect(res.user?.needsCredentials).toBe(false);
  });
});

