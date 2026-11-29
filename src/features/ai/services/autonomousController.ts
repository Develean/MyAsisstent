import { getDb } from '../../../db/client';
import { AiScheduleProposal } from '../../scheduler/types/schedulerTypes';
import { nowUtcIso } from '../../../shared/utils/dateTimeUtils';
import { MutationSource } from '../../../db/repository';

export type AiAutonomyMode = 'Mati' | 'Minta Konfirmasi' | 'Otomatis Penuh';

export class AutonomousController {
  /**
   * Evaluates if a database mutation source should trigger autonomous AI analysis.
   * Strictly prevents infinite loops by ignoring 'ai' and 'undo' sources.
   */
  static shouldTrigger(source: MutationSource, mode: AiAutonomyMode = 'Otomatis Penuh'): boolean {
    if (mode === 'Mati') return false;
    if (source === 'ai' || source === 'undo' || source === 'sync') return false;
    return source === 'user';
  }

  /**
   * Checks if a proposal has been previously rejected or undone by the user within its validity window.
   */
  static isProposalRejected(proposalHash: string): boolean {
    try {
      const db = getDb();
      const now = nowUtcIso();
      const row = db.getFirstSync<any>(
        'SELECT proposal_hash FROM ai_rejected_proposals WHERE proposal_hash = ? AND expires_at > ?;',
        [proposalHash, now]
      );
      return Boolean(row);
    } catch {
      return false;
    }
  }

  /**
   * Routes a generated AI proposal according to the student's autonomy mode preference.
   */
  static async handleGeneratedProposal(
    proposal: AiScheduleProposal,
    mode: AiAutonomyMode
  ): Promise<{ ok: boolean; status: 'pending' | 'applied' | 'skipped' }> {
    if (this.isProposalRejected(proposal.proposalHash)) {
      return { ok: true, status: 'skipped' };
    }

    const db = getDb();
    const now = nowUtcIso();

    if (mode === 'Minta Konfirmasi') {
      // 48 hours TTL
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const pendingId = `pending_${Date.now()}`;

      db.runSync(
        `INSERT INTO ai_pending_proposals (id, proposal_hash, diff_payload, reasoning, status, expires_at, created_at)
         VALUES (?, ?, ?, ?, 'pending', ?, ?);`,
        [pendingId, proposal.proposalHash, JSON.stringify(proposal.operations), proposal.reasoning, expiresAt, now]
      );

      return { ok: true, status: 'pending' };
    }

    if (mode === 'Otomatis Penuh') {
      // Apply operations directly to SQLite with source: 'ai'
      for (const op of proposal.operations) {
        if (op.entityType === 'schedules') {
          if (op.newValues.startTime && op.newValues.endTime) {
            db.runSync(
              `UPDATE schedules SET start_time = ?, end_time = ?, updated_at = ?, version = version + 1 WHERE id = ?;`,
              [op.newValues.startTime, op.newValues.endTime, now, op.entityId]
            );
          }
        } else if (op.entityType === 'tasks') {
          if (op.newValues.deadlineDate) {
            db.runSync(
              `UPDATE tasks SET deadline_date = ?, updated_at = ?, version = version + 1 WHERE id = ?;`,
              [op.newValues.deadlineDate, now, op.entityId]
            );
          }
        }

        // Record in activity log
        const logId = `log_${Date.now()}_${op.entityId}`;
        db.runSync(
          `INSERT INTO ai_activity_log (id, action_type, entity_type, entity_id, field_patches, created_at, is_undone)
           VALUES (?, ?, ?, ?, ?, ?, 0);`,
          [logId, op.action, op.entityType, op.entityId, JSON.stringify(op.previousValues), now]
        );
      }

      return { ok: true, status: 'applied' };
    }

    return { ok: true, status: 'skipped' };
  }

  /**
   * Reverts an applied AI action, preserving subsequent user edits and blacklisting the proposal hash.
   */
  static async executeUndo(logId: string, proposalHash?: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const db = getDb();
      const log = db.getFirstSync<any>('SELECT * FROM ai_activity_log WHERE id = ? AND is_undone = 0;', [logId]);
      if (!log) {
        return { ok: false, error: 'Log aktivitas tidak ditemukan atau sudah dibatalkan' };
      }

      const previousValues = JSON.parse(log.field_patches || '{}');
      const now = nowUtcIso();

      if (log.entity_type === 'schedules') {
        if (previousValues.startTime && previousValues.endTime) {
          db.runSync(
            `UPDATE schedules SET start_time = ?, end_time = ?, updated_at = ?, version = version + 1 WHERE id = ?;`,
            [previousValues.startTime, previousValues.endTime, now, log.entity_id]
          );
        }
      } else if (log.entity_type === 'tasks') {
        if (previousValues.deadlineDate) {
          db.runSync(
            `UPDATE tasks SET deadline_date = ?, updated_at = ?, version = version + 1 WHERE id = ?;`,
            [previousValues.deadlineDate, now, log.entity_id]
          );
        }
      }

      // Mark log as undone
      db.runSync('UPDATE ai_activity_log SET is_undone = 1 WHERE id = ?;', [logId]);

      // Blacklist proposal hash for 7 days (anti-ping-pong)
      if (proposalHash) {
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        db.runSync(
          `INSERT OR REPLACE INTO ai_rejected_proposals (proposal_hash, expires_at) VALUES (?, ?);`,
          [proposalHash, expiresAt]
        );
      }

      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal membatalkan aksi AI' };
    }
  }

  /**
   * Fetch recent activity logs.
   */
  static getActivityLogs(): any[] {
    try {
      const db = getDb();
      return db.getAllSync<any>(
        'SELECT * FROM ai_activity_log ORDER BY created_at DESC LIMIT 20;'
      );
    } catch {
      return [];
    }
  }

  /**
   * Fetch pending proposals awaiting user approval.
   */
  static getPendingProposals(): any[] {
    try {
      const db = getDb();
      const now = nowUtcIso();
      return db.getAllSync<any>(
        `SELECT * FROM ai_pending_proposals WHERE status = 'pending' AND expires_at > ? ORDER BY created_at DESC;`,
        [now]
      );
    } catch {
      return [];
    }
  }
}

