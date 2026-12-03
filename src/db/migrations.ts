export const CURRENT_SCHEMA_VERSION = 4;

export interface SqliteMigrationExecutor {
  execSync: (sql: string) => void;
  getFirstSync: <T = any>(sql: string) => T | null;
  getAllSync: <T = any>(sql: string) => T[];
}

const ALLOWED_MIGRATION_TABLES = new Set([
  'subjects',
  'schedules',
  'tasks',
  'subtasks',
  'exams',
  'notes',
  'user_profile',
  'user_accounts',
]);

const getTableColumns = (db: SqliteMigrationExecutor, tableName: string): Set<string> => {
  if (!ALLOWED_MIGRATION_TABLES.has(tableName)) {
    throw new Error(`[SQLite Migration] Refusing to inspect unknown table: ${tableName}`);
  }
  const rows = db.getAllSync<{ name: string }>(`PRAGMA table_info(${tableName});`);
  return new Set(rows.map((r) => r.name));
};

const ensureColumnExists = (
  db: SqliteMigrationExecutor,
  tableName: string,
  columnName: string,
  columnDefinition: string
): void => {
  const existingCols = getTableColumns(db, tableName);
  if (existingCols.has(columnName)) return;
  db.execSync(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition};`);
};

const getSchemaVersion = (db: SqliteMigrationExecutor): number => {
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;');
  return Number(row?.user_version) || 0;
};

const setSchemaVersion = (db: SqliteMigrationExecutor, version: number): void => {
  if (!Number.isInteger(version) || version < 0) {
    throw new Error(`[SQLite Migration] Invalid schema version: ${version}`);
  }
  db.execSync(`PRAGMA user_version = ${version};`);
};

const runVersionedStep = (
  db: SqliteMigrationExecutor,
  targetVersion: number,
  fn: () => void
): void => {
  db.execSync('BEGIN IMMEDIATE;');
  try {
    fn();
    setSchemaVersion(db, targetVersion);
    db.execSync('COMMIT;');
  } catch (err) {
    try {
      db.execSync('ROLLBACK;');
    } catch (rollbackErr) {
      console.error(`[SQLite Migration] Rollback failed for v${targetVersion}:`, rollbackErr);
    }
    console.error(`[SQLite Migration] Failed applying migration v${targetVersion}:`, err);
    throw err;
  }
};

/**
 * Executes explicit, transactional, PRAGMA user_version-tracked schema migrations.
 * Inspects PRAGMA table_info before altering tables so errors are never swallowed silently.
 */
export const runDatabaseMigrations = (db: SqliteMigrationExecutor): number => {
  let currentVersion = getSchemaVersion(db);

  if (currentVersion < 1) {
    runVersionedStep(db, 1, () => {
      ensureColumnExists(db, 'user_profile', 'last_active_date', "TEXT NOT NULL DEFAULT ''");
      const domainTables = [
        'subjects',
        'schedules',
        'tasks',
        'subtasks',
        'exams',
        'notes',
        'user_profile',
      ];
      for (const table of domainTables) {
        ensureColumnExists(db, table, 'version', 'INTEGER NOT NULL DEFAULT 1');
        ensureColumnExists(db, table, 'device_id', "TEXT NOT NULL DEFAULT ''");
        ensureColumnExists(db, table, 'updated_at', "TEXT NOT NULL DEFAULT ''");
        ensureColumnExists(db, table, 'deleted_at', 'TEXT');
      }
    });
    currentVersion = 1;
  }

  if (currentVersion < 2) {
    runVersionedStep(db, 2, () => {
      ensureColumnExists(db, 'user_accounts', 'auth_provider', "TEXT NOT NULL DEFAULT 'email'");
      ensureColumnExists(db, 'user_accounts', 'avatar_url', "TEXT NOT NULL DEFAULT ''");
    });
    currentVersion = 2;
  }

  if (currentVersion < 3) {
    runVersionedStep(db, 3, () => {
      ensureColumnExists(db, 'schedules', 'specific_date', 'TEXT');
    });
    currentVersion = 3;
  }

  if (currentVersion < 4) {
    runVersionedStep(db, 4, () => {
      ensureColumnExists(db, 'user_profile', 'username', "TEXT NOT NULL DEFAULT ''");
      ensureColumnExists(db, 'subjects', 'teacher', "TEXT NOT NULL DEFAULT ''");
    });
    currentVersion = 4;
  }

  return currentVersion;
};
