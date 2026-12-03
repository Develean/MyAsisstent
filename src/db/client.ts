import * as SQLite from 'expo-sqlite';
import { SecureStorageAdapter } from '../shared/utils/secureStorage';
import { generateSessionToken, hashString } from '../shared/utils/cryptoUtils';

export const DB_NAME = 'myasisten.db';
export const LEGACY_DB_NAME = 'myasisstent.db';

let sqliteDbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * Returns the unified singleton SQLite database instance.
 */
export const getRawDb = (): SQLite.SQLiteDatabase => {
  if (!sqliteDbInstance) {
    sqliteDbInstance = SQLite.openDatabaseSync(DB_NAME);
  }
  return sqliteDbInstance;
};

// Default export alias
export const getDb = getRawDb;

/**
 * Initialize database tables and run migrations.
 */
export const initDatabase = async () => {
  const db = getRawDb();

  // Execute Table Creations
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

  // Migration: Ensure last_active_date column exists if table was created previously
  try {
    db.execSync(`ALTER TABLE user_profile ADD COLUMN last_active_date TEXT NOT NULL DEFAULT '';`);
  } catch {
    // Column already exists, safe to ignore
  }

  // Migration v1.2: Add sync and soft-delete metadata columns to domain tables
  const domainTables = ['subjects', 'schedules', 'tasks', 'subtasks', 'exams', 'notes', 'user_profile'];
  for (const table of domainTables) {
    try {
      db.execSync(`ALTER TABLE ${table} ADD COLUMN version INTEGER NOT NULL DEFAULT 1;`);
    } catch {}
    try {
      db.execSync(`ALTER TABLE ${table} ADD COLUMN device_id TEXT NOT NULL DEFAULT '';`);
    } catch {}
    try {
      db.execSync(`ALTER TABLE ${table} ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';`);
    } catch {}
    try {
      db.execSync(`ALTER TABLE ${table} ADD COLUMN deleted_at TEXT;`);
    } catch {}
  }

  // Migration v1.2: Add Google OAuth provider metadata to user_accounts
  try {
    db.execSync(`ALTER TABLE user_accounts ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'email';`);
  } catch {}
  try {
    db.execSync(`ALTER TABLE user_accounts ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';`);
  } catch {}

  // Migration v1.3: Optional specific_date for one-off date schedules
  try {
    db.execSync(`ALTER TABLE schedules ADD COLUMN specific_date TEXT;`);
  } catch {}

  // Migration v2.0: Add username on user_profile & teacher on subjects (Aiko Dewdrop Edition)
  try {
    db.execSync(`ALTER TABLE user_profile ADD COLUMN username TEXT NOT NULL DEFAULT '';`);
  } catch {}
  try {
    db.execSync(`ALTER TABLE subjects ADD COLUMN teacher TEXT NOT NULL DEFAULT '';`);
  } catch {}

  // Automatic Migration from Legacy DB name (myasisstent.db) if it exists
  try {
    const legacyCheck = db.getFirstSync<any>('SELECT COUNT(*) as count FROM user_profile;');
    if (!legacyCheck || legacyCheck.count === 0) {
      // Check if legacy database has data to copy over
      db.execSync(`
        ATTACH DATABASE '${LEGACY_DB_NAME}' AS old_db;
        INSERT OR IGNORE INTO user_profile SELECT id, name, school, grade, current_level, level_title, current_exp, max_exp, streak_days, '', has_completed_onboarding FROM old_db.user_profile;
        INSERT OR IGNORE INTO subjects SELECT * FROM old_db.subjects;
        INSERT OR IGNORE INTO schedules SELECT * FROM old_db.schedules;
        INSERT OR IGNORE INTO tasks SELECT * FROM old_db.tasks;
        INSERT OR IGNORE INTO subtasks SELECT * FROM old_db.subtasks;
        INSERT OR IGNORE INTO exams SELECT * FROM old_db.exams;
        INSERT OR IGNORE INTO notes SELECT * FROM old_db.notes;
        DETACH DATABASE old_db;
      `);
      console.log('[SQLite] Successfully migrated legacy data from myasisstent.db to myasisten.db');
    }
  } catch {
    // Legacy database didn't exist or already migrated
  }

  // Automatic Migration for Onboarding Users to user_accounts (needs_credentials = 1)
  try {
    const profileRow = db.getFirstSync<any>(
      'SELECT * FROM user_profile WHERE id = 1 AND has_completed_onboarding = 1;'
    );
    const accountCheck = db.getFirstSync<any>(
      'SELECT COUNT(*) as count FROM user_accounts;'
    );
    if (profileRow && (!accountCheck || accountCheck.count === 0)) {
      const nowIso = new Date().toISOString();
      const localEmail = `local_user_${Date.now()}@myasisten.local`;
      db.runSync(
        `INSERT INTO user_accounts (name, email, password_hash, salt, needs_credentials, created_at, last_login)
         VALUES (?, ?, '', '', 1, ?, ?);`,
        [profileRow.name || 'Siswa', localEmail, nowIso, nowIso]
      );
      const newAcc = db.getFirstSync<any>(
        'SELECT id FROM user_accounts WHERE needs_credentials = 1 ORDER BY id DESC LIMIT 1;'
      );
      if (newAcc) {
        const rawToken = generateSessionToken();
        const tokenHash = await hashString(rawToken);
        await SecureStorageAdapter.setItem('auth_session_token', rawToken);
        db.runSync(
          `INSERT OR REPLACE INTO active_sessions (id, user_id, token_hash, logged_in_at)
           VALUES (1, ?, ?, ?);`,
          [newAcc.id, tokenHash, nowIso]
        );
      }
    }
  } catch (err) {
    console.warn('[SQLite] Auth migration check warning:', err);
  }

  console.log(`[SQLite] Local database initialized successfully: ${DB_NAME}`);
};
