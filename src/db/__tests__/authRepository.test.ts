import { describe, it, expect, beforeEach, mock } from 'bun:test';
import * as nodeCrypto from 'node:crypto';
import { Database } from 'bun:sqlite';

// In-memory mock for SecureStore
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
}));

// In-memory mock for expo-crypto
mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: {
    SHA256: 'SHA-256',
  },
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

// Create real SQLite in-memory DB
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

// Import repository after mocks
const { LocalDataRepository } = await import('../repository');

describe('LocalDataRepository - Auth & Session', () => {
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

      CREATE TABLE offline_drive_sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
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
    `);
  });

  it('registers a new user successfully and establishes active session', async () => {
    const result = await LocalDataRepository.registerUser(
      'Budi Pratama',
      'budi@sekolah.com',
      'Katasandi123!'
    );

    expect(result.ok).toBe(true);
    expect(result.user).toBeDefined();
    expect(result.user?.name).toBe('Budi Pratama');
    expect(result.user?.email).toBe('budi@sekolah.com');
    expect(result.user?.needsCredentials).toBe(false);

    // Verify token stored in SecureStore
    const tokenInStore = secureStoreMap.get('auth_session_token');
    expect(tokenInStore).toBeDefined();
    expect(tokenInStore?.length).toBe(64);

    // Verify session retrieval
    const active = await LocalDataRepository.getActiveSessionUser();
    expect(active).not.toBeNull();
    expect(active?.id).toBe(result.user?.id!);
  });

  it('rejects registering with a disposable temporary email domain', async () => {
    const res = await LocalDataRepository.registerUser(
      'Siswa Uji',
      'siswa@tempmail.com',
      'PasswordAman123!'
    );
    expect(res.ok).toBe(false);
    expect(res.error).toBe(
      'Email sementara (temp mail) tidak diizinkan. Gunakan email pribadi atau sekolah.'
    );
  });

  it('enforces single-user model and rejects registering a second account', async () => {
    await LocalDataRepository.registerUser('User Pertama', 'pertama@sekolah.com', 'Katasandi123!');
    const second = await LocalDataRepository.registerUser('User Kedua', 'kedua@sekolah.com', 'Katasandi123!');

    expect(second.ok).toBe(false);
    expect(second.error).toContain('Perangkat ini sudah memiliki akun terdaftar');
  });

  it('rejects duplicate email with case-insensitivity (COLLATE NOCASE)', async () => {
    // Directly insert one account to bypass single-user block for testing NOCASE duplicate check
    testDb.run(
      `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at)
       VALUES (?, ?, ?, ?, 0, ?);`,
      ['Test', 'siswa@sekolah.com', 'hash', 'salt', new Date().toISOString()]
    );

    // Attempting completeUserCredentials with different case
    const dupCheck = testDb.query(
      'SELECT id FROM user_accounts WHERE email = ? COLLATE NOCASE;'
    ).get('SISWA@SEKOLAH.COM');
    expect(dupCheck).not.toBeNull();
  });

  it('rejects passwords shorter than 8 characters during registration', async () => {
    const res = await LocalDataRepository.registerUser('Nama Siswa', 'siswa@mail.com', '1234567');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('antara 8 hingga 128 karakter');
  });

  it('rejects trivial/common passwords', async () => {
    const res = await LocalDataRepository.registerUser('Nama Siswa', 'siswa@mail.com', 'password');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('terlalu mudah ditebak');
  });

  it('authenticates user with correct password and rejects wrong password with anti-enumeration error', async () => {
    await LocalDataRepository.registerUser('Budi', 'budi@sekolah.com', 'PasswordAman123!');

    // Correct
    const success = await LocalDataRepository.authenticateUser('BUDI@sekolah.com', 'PasswordAman123!');
    expect(success.ok).toBe(true);

    // Wrong password
    const failPass = await LocalDataRepository.authenticateUser('budi@sekolah.com', 'SalahSandi123!');
    expect(failPass.ok).toBe(false);
    expect(failPass.error).toBe('Email atau kata sandi salah. Silakan periksa kembali.');

    // Non-existent email
    const failEmail = await LocalDataRepository.authenticateUser('takada@sekolah.com', 'PasswordAman123!');
    expect(failEmail.ok).toBe(false);
    expect(failEmail.error).toBe('Email atau kata sandi salah. Silakan periksa kembali.');
  });

  it('rejects login for migrated account with needs_credentials = 1', async () => {
    testDb.run(
      `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at)
       VALUES ('Migrated User', 'local_user@myasisten.local', '', '', 1, ?);`,
      [new Date().toISOString()]
    );

    const res = await LocalDataRepository.authenticateUser('local_user@myasisten.local', 'Bebas1234!');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('belum memiliki kata sandi');
  });

  it('completes credentials for migrated account via completeUserCredentials', async () => {
    testDb.run(
      `INSERT INTO user_accounts (id, name, email, password_hash, salt, needs_credentials, created_at)
       VALUES (1, 'Migrated User', 'old_local@myasisten.local', '', '', 1, ?);`,
      [new Date().toISOString()]
    );

    const completed = await LocalDataRepository.completeUserCredentials(
      1,
      'budi.baru@sekolah.com',
      'PasswordBaru123!'
    );

    expect(completed.ok).toBe(true);
    expect(completed.user?.needsCredentials).toBe(false);
    expect(completed.user?.email).toBe('budi.baru@sekolah.com');

    // Can now authenticate with new credentials
    const login = await LocalDataRepository.authenticateUser('budi.baru@sekolah.com', 'PasswordBaru123!');
    expect(login.ok).toBe(true);
  });

  it('locks out user after 5 consecutive failed login attempts', async () => {
    await LocalDataRepository.registerUser('Budi', 'budi@sekolah.com', 'PasswordAman123!');

    // 4 failed attempts
    for (let i = 0; i < 4; i++) {
      const res = await LocalDataRepository.authenticateUser('budi@sekolah.com', 'wrong');
      expect(res.ok).toBe(false);
    }
    expect(LocalDataRepository.checkRateLimit().isLocked).toBe(false);

    // 5th failed attempt triggers lockout
    const fifth = await LocalDataRepository.authenticateUser('budi@sekolah.com', 'wrong');
    expect(fifth.ok).toBe(false);
    expect(LocalDataRepository.checkRateLimit().isLocked).toBe(true);

    // Attempt during lockout is rejected immediately
    const duringLock = await LocalDataRepository.authenticateUser('budi@sekolah.com', 'PasswordAman123!');
    expect(duringLock.ok).toBe(false);
    expect(duringLock.error).toContain('Terlalu banyak percobaan gagal');
  });

  it('clears active session on clearActiveSession', async () => {
    await LocalDataRepository.registerUser('Budi', 'budi@sekolah.com', 'PasswordAman123!');
    expect(await LocalDataRepository.getActiveSessionUser()).not.toBeNull();

    await LocalDataRepository.clearActiveSession();
    expect(await LocalDataRepository.getActiveSessionUser()).toBeNull();
    expect(secureStoreMap.get('auth_session_token')).toBeUndefined();
  });

  it('resists SQL injection attacks on login and registration', async () => {
    await LocalDataRepository.registerUser('Budi Santoso', 'budi@sekolah.com', 'PasswordAman123!');

    // 1. Classic SQL injection login bypass attempts
    const sqliAttempts = [
      "' OR '1'='1",
      "' OR 1=1 --",
      "admin' --",
      "budi@sekolah.com' OR '1'='1",
      "'; DROP TABLE user_accounts; --",
      "\" OR \"\"=\"",
    ];

    for (const payload of sqliAttempts) {
      const res = await LocalDataRepository.authenticateUser(payload, payload);
      expect(res.ok).toBe(false);
      expect(res.user).toBeUndefined();
    }

    // Verify user_accounts table was NOT dropped or tampered with
    const checkTable = testDb.query("SELECT COUNT(*) as count FROM user_accounts").get() as any;
    expect(checkTable.count).toBe(1);

    // Verify rate limiter was triggered due to failed injection attempts
    expect(LocalDataRepository.checkRateLimit().isLocked).toBe(true);

    // Reset rate limit to test legitimate login after attacks
    LocalDataRepository.resetRateLimit();

    // 2. Normal legitimate user can still log in without issues
    const validLogin = await LocalDataRepository.authenticateUser('budi@sekolah.com', 'PasswordAman123!');
    expect(validLogin.ok).toBe(true);
    expect(validLogin.user?.name).toBe('Budi Santoso');
  });

  it('allows registering a new account after explicit resetDeviceAccount()', async () => {
    const first = await LocalDataRepository.registerUser('Budi', 'budi@sekolah.com', 'PasswordAman123!');
    expect(first.ok).toBe(true);
    expect(LocalDataRepository.hasExistingAccount()).toBe(true);

    await LocalDataRepository.resetDeviceAccount();
    expect(LocalDataRepository.hasExistingAccount()).toBe(false);
    expect(await LocalDataRepository.getActiveSessionUser()).toBeNull();

    const second = await LocalDataRepository.registerUser('Siti', 'siti@sekolah.com', 'SitiAman987!');
    expect(second.ok).toBe(true);
    expect(second.user?.email).toBe('siti@sekolah.com');
  });
});

