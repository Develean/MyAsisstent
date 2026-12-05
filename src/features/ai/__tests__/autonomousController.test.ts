import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import { Database } from 'bun:sqlite';
import { ScheduleSlot, TaskDeadline, AiScheduleProposal } from '../../scheduler/types/schedulerTypes';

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

const { supabase } = await import('../../auth/services/supabaseAuth');
const { AutonomousController } = await import('../services/autonomousController');

let sessionSpy: { mockRestore: () => void } | null = null;

describe('AutonomousController', () => {
  beforeEach(() => {
    sessionSpy = spyOn(supabase.auth, 'getSession').mockImplementation(
      async () =>
        ({
          data: { session: { access_token: 'mock_jwt_token' } },
          error: null,
        }) as any
    );
    testDb = new Database(':memory:');
    testDb.exec(`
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

      CREATE TABLE ai_rejected_proposals (
        proposal_hash TEXT PRIMARY KEY,
        expires_at TEXT NOT NULL
      );

      CREATE TABLE ai_pending_proposals (
        id TEXT PRIMARY KEY,
        proposal_hash TEXT NOT NULL,
        diff_payload TEXT NOT NULL,
        reasoning TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE ai_activity_log (
        id TEXT PRIMARY KEY,
        action_type TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        field_patches TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_undone INTEGER NOT NULL DEFAULT 0
      );
    `);
  });

  afterEach(() => {
    sessionSpy?.mockRestore();
    sessionSpy = null;
  });

  it('ignores triggers coming from source: ai or undo (infinite loop prevention)', async () => {
    const aiTrigger = AutonomousController.shouldTrigger('ai');
    expect(aiTrigger).toBe(false);

    const undoTrigger = AutonomousController.shouldTrigger('undo');
    expect(undoTrigger).toBe(false);

    const userTrigger = AutonomousController.shouldTrigger('user');
    expect(userTrigger).toBe(true);
  });

  it('saves proposal to ai_pending_proposals when in Ask Before Apply mode', async () => {
    const proposal: AiScheduleProposal = {
      proposalHash: 'hash_pending_1',
      reasoning: 'Usulan geser jadwal',
      operations: [
        {
          action: 'ADJUST_SCHEDULE',
          entityType: 'schedules',
          entityId: 1,
          previousValues: { startTime: '08:00' },
          newValues: { startTime: '09:00' },
        },
      ],
    };

    await AutonomousController.handleGeneratedProposal(proposal, 'Minta Konfirmasi');

    const pendingRow = testDb.query('SELECT * FROM ai_pending_proposals WHERE proposal_hash = ?;').get('hash_pending_1') as any;
    expect(pendingRow).not.toBeNull();
    expect(pendingRow.status).toBe('pending');
    expect(pendingRow.reasoning).toBe('Usulan geser jadwal');
  });

  it('reverts AI action on Undo and registers hash in ai_rejected_proposals (anti ping-pong)', async () => {
    testDb.exec(`
      INSERT INTO schedules (id, subject_id, day_of_week, start_time, end_time)
      VALUES (10, 1, 'Senin', '10:00', '11:30');
    `);

    // Simulate applied AI action in log
    testDb.exec(`
      INSERT INTO ai_activity_log (id, action_type, entity_type, entity_id, field_patches, created_at, is_undone)
      VALUES ('log_1', 'ADJUST_SCHEDULE', 'schedules', 10, '{"startTime":"08:30","endTime":"10:00"}', '2026-11-16T10:00:00.000Z', 0);
    `);

    const undoRes = await AutonomousController.executeUndo('log_1', 'hash_proposal_abc');
    expect(undoRes.ok).toBe(true);

    // Schedule should be reverted to previous values
    const reverted = testDb.query('SELECT start_time, end_time FROM schedules WHERE id = 10;').get() as any;
    expect(reverted.start_time).toBe('08:30');

    // Hash should be blacklisted in ai_rejected_proposals
    const rejected = testDb.query('SELECT * FROM ai_rejected_proposals WHERE proposal_hash = ?;').get('hash_proposal_abc') as any;
    expect(rejected).not.toBeNull();
  });
});

