import { describe, it, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { CURRENT_SCHEMA_VERSION, runDatabaseMigrations } from '../migrations';

const createBunSqliteAdapter = (sqlite: Database) => ({
  execSync: (sql: string) => sqlite.exec(sql),
  getFirstSync: <T = any>(sql: string, params?: any[]): T | null =>
    (params ? sqlite.query(sql).get(...params) : sqlite.query(sql).get()) as T | null,
  getAllSync: <T = any>(sql: string, params?: any[]): T[] =>
    (params ? sqlite.query(sql).all(...params) : sqlite.query(sql).all()) as T[],
  runSync: (sql: string, params?: any[]) =>
    params ? sqlite.query(sql).run(...params) : sqlite.query(sql).run(),
});

describe('SQLite Versioned Migrations (PRAGMA user_version)', () => {
  it('upgrades a v1.0 legacy schema cleanly to CURRENT_SCHEMA_VERSION without silent failures or empty-password accounts', () => {
    const raw = new Database(':memory:');
    const db = createBunSqliteAdapter(raw);

    // Seed a legacy v1.0 schema missing v1.2/v1.3/v2.0 columns
    db.execSync(`
      CREATE TABLE subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        room TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#2563EB',
        bg_color TEXT NOT NULL DEFAULT '#DBEAFE',
        initial TEXT NOT NULL DEFAULT 'M'
      );
      CREATE TABLE schedules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL,
        day_of_week TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL DEFAULT '09:00'
      );
      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        title TEXT NOT NULL,
        deadline_date TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'normal',
        is_completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE subtasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        is_completed INTEGER NOT NULL DEFAULT 0,
        order_idx INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        title TEXT NOT NULL,
        exam_date TEXT NOT NULL
      );
      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER,
        date TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL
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
        has_completed_onboarding INTEGER NOT NULL DEFAULT 0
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
    `);

    const version = runDatabaseMigrations(db as any);
    expect(version).toBe(CURRENT_SCHEMA_VERSION);

    // Running again is idempotent
    expect(runDatabaseMigrations(db as any)).toBe(CURRENT_SCHEMA_VERSION);

    const subjectCols = new Set(db.getAllSync<{ name: string }>('PRAGMA table_info(subjects);').map((c) => c.name));
    expect(subjectCols.has('teacher')).toBe(true);
    expect(subjectCols.has('version')).toBe(true);
    expect(subjectCols.has('deleted_at')).toBe(true);

    const scheduleCols = new Set(db.getAllSync<{ name: string }>('PRAGMA table_info(schedules);').map((c) => c.name));
    expect(scheduleCols.has('specific_date')).toBe(true);

    const profileCols = new Set(db.getAllSync<{ name: string }>('PRAGMA table_info(user_profile);').map((c) => c.name));
    expect(profileCols.has('username')).toBe(true);
    expect(profileCols.has('last_active_date')).toBe(true);

    const accountCols = new Set(db.getAllSync<{ name: string }>('PRAGMA table_info(user_accounts);').map((c) => c.name));
    expect(accountCols.has('auth_provider')).toBe(true);
    expect(accountCols.has('avatar_url')).toBe(true);

    // Confirm zero empty-password accounts were auto-created
    const accounts = db.getAllSync('SELECT * FROM user_accounts;');
    expect(accounts.length).toBe(0);

    raw.close();
  });
});
