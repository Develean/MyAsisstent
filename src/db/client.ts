import * as SQLite from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, runDatabaseMigrations } from './migrations';

export { CURRENT_SCHEMA_VERSION, runDatabaseMigrations };
export const DB_NAME = 'myasisten.db';
export const LEGACY_DB_NAME = 'myasisstent.db';

let sqliteDbInstance: SQLite.SQLiteDatabase | null = null;
let webSqliteUnavailable = false;

function isWebWithoutIsolatedWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    (typeof SharedArrayBuffer === 'undefined' || !(globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated)
  );
}

/**
 * Returns the unified singleton SQLite database instance.
 */
export const getRawDb = (): SQLite.SQLiteDatabase => {
  if (webSqliteUnavailable || isWebWithoutIsolatedWorker()) {
    webSqliteUnavailable = true;
    throw new Error('SQLite sync worker unavailable in non-isolated Web context; using webFallbackStore');
  }
  if (!sqliteDbInstance) {
    try {
      sqliteDbInstance = SQLite.openDatabaseSync(DB_NAME);
    } catch (err) {
      if (typeof window !== 'undefined') {
        webSqliteUnavailable = true;
      }
      throw err;
    }
  }
  return sqliteDbInstance;
};

// Default export alias
export const getDb = getRawDb;

/**
 * Initialize database tables and run versioned migrations.
 */
export const initDatabase = async () => {
  const db = getRawDb();

  db.execSync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      room TEXT NOT NULL DEFAULT '',
      teacher TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#2563EB',
      bg_color TEXT NOT NULL DEFAULT '#DBEAFE',
      initial TEXT NOT NULL DEFAULT 'M',
      version INTEGER NOT NULL DEFAULT 1,
      device_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL,
      day_of_week TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL DEFAULT '09:00',
      specific_date TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      device_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT,
      FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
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
      deleted_at TEXT,
      FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      order_idx INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      device_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT,
      FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER,
      title TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      device_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT,
      FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER,
      date TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      device_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      deleted_at TEXT,
      FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      username TEXT NOT NULL DEFAULT '',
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

    /* -------------------------------------------------------------
     * SECURITY QUARANTINE:
     * The following tables are strictly local security primitives.
     * They MUST NEVER be synchronized to Google Drive or Cloud AI.
     * ------------------------------------------------------------- */
    CREATE TABLE IF NOT EXISTS user_accounts (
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

    CREATE TABLE IF NOT EXISTS active_sessions (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL,
      logged_in_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auth_rate_limit (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until_ms INTEGER NOT NULL DEFAULT 0
    );

    /* -------------------------------------------------------------
     * SYNC QUEUE & AI SCHEDULER INFRASTRUCTURE (v1.2)
     * ------------------------------------------------------------- */
    CREATE TABLE IF NOT EXISTS offline_drive_sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS ai_rejected_proposals (
      proposal_hash TEXT PRIMARY KEY,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_pending_proposals (
      id TEXT PRIMARY KEY,
      proposal_hash TEXT NOT NULL,
      diff_payload TEXT NOT NULL,
      reasoning TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_activity_log (
      id TEXT PRIMARY KEY,
      action_type TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      field_patches TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_undone INTEGER NOT NULL DEFAULT 0
    );
  `);

  const appliedVersion = runDatabaseMigrations(db);

  // Optional one-time migration from legacy typo DB filename (myasisstent.db -> myasisten.db)
  try {
    const legacyCheck = db.getFirstSync<{ count: number }>(
      'SELECT COUNT(*) as count FROM user_profile;'
    );
    if (!legacyCheck || legacyCheck.count === 0) {
      db.execSync(`ATTACH DATABASE '${LEGACY_DB_NAME}' AS old_db;`);
      try {
        const oldTable = db.getFirstSync<{ name: string }>(
          "SELECT name FROM old_db.sqlite_master WHERE type='table' AND name='user_profile';"
        );
        if (oldTable) {
          db.execSync(`
            INSERT OR IGNORE INTO user_profile (
              id, name, school, grade, current_level, level_title, current_exp, max_exp, streak_days, last_active_date, has_completed_onboarding
            )
            SELECT id, name, school, grade, current_level, level_title, current_exp, max_exp, streak_days, '', has_completed_onboarding
            FROM old_db.user_profile;
            INSERT OR IGNORE INTO subjects (id, name, room, color, bg_color, initial)
            SELECT id, name, room, color, bg_color, initial FROM old_db.subjects;
            INSERT OR IGNORE INTO schedules (id, subject_id, day_of_week, start_time, end_time)
            SELECT id, subject_id, day_of_week, start_time, end_time FROM old_db.schedules;
            INSERT OR IGNORE INTO tasks (id, subject_id, title, deadline_date, priority, is_completed, created_at)
            SELECT id, subject_id, title, deadline_date, priority, is_completed, created_at FROM old_db.tasks;
            INSERT OR IGNORE INTO subtasks (id, task_id, title, is_completed, order_idx)
            SELECT id, task_id, title, is_completed, order_idx FROM old_db.subtasks;
            INSERT OR IGNORE INTO exams (id, subject_id, title, exam_date)
            SELECT id, subject_id, title, exam_date FROM old_db.exams;
            INSERT OR IGNORE INTO notes (id, subject_id, date, content, created_at)
            SELECT id, subject_id, date, content, created_at FROM old_db.notes;
          `);
          console.log('[SQLite] Migrated legacy data from myasisstent.db to myasisten.db');
        }
      } finally {
        db.execSync('DETACH DATABASE old_db;');
      }
    }
  } catch (err) {
    console.warn('[SQLite] Skipped legacy myasisstent.db import:', err);
  }

  console.log(
    `[SQLite] Local database initialized successfully: ${DB_NAME} (schema v${appliedVersion})`
  );
};
