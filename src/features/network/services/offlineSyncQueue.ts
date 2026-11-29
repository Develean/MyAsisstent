import { getDb } from '../../../db/client';
import { readWebDb, writeWebDb } from '../../../db/webFallbackStore';
import { nowUtcIso } from '../../../shared/utils/dateTimeUtils';

export interface OfflineSyncItem {
  id: number;
  entityType: string;
  entityId: number;
  action: 'UPSERT' | 'DELETE';
  payload: string;
  createdAt: string;
  status: 'pending' | 'in_progress' | 'synced' | 'failed';
}

const tryGetDb = () => {
  try {
    return getDb();
  } catch {
    return null;
  }
};

/**
 * Service to manage outbound offline Drive sync operations.
 * Uses SQLite on native mobile and falls back to localStorage store on Web when SQLite sync worker is unavailable.
 */
export class OfflineSyncQueueService {
  /**
   * Enqueue a domain record modification for background/reconnection Drive sync.
   */
  static enqueue(
    entityType: string,
    entityId: number,
    action: 'UPSERT' | 'DELETE',
    payload: any
  ): void {
    const now = nowUtcIso();
    const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const db = tryGetDb();

    if (!db) {
      const state = readWebDb();
      state.offline_drive_sync_queue.push({
        id: state.nextQueueId++,
        entityType,
        entityId,
        action,
        payload: payloadStr,
        createdAt: now,
        status: 'pending',
      });
      writeWebDb(state);
      return;
    }

    try {
      db.runSync(
        `INSERT INTO offline_drive_sync_queue (entity_type, entity_id, action, payload, created_at, status)
         VALUES (?, ?, ?, ?, ?, 'pending');`,
        [entityType, entityId, action, payloadStr, now]
      );
    } catch (err) {
      console.warn('[OfflineSyncQueue] Failed to enqueue sync item:', err);
    }
  }

  /**
   * Get all pending outbound sync items.
   */
  static getPendingItems(): OfflineSyncItem[] {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      return state.offline_drive_sync_queue.filter((i) => i.status === 'pending');
    }

    try {
      return db.getAllSync<any>(
        `SELECT id, entity_type as entityType, entity_id as entityId, action, payload, created_at as createdAt, status
         FROM offline_drive_sync_queue
         WHERE status = 'pending'
         ORDER BY id ASC;`
      );
    } catch {
      return [];
    }
  }

  /**
   * Mark an item as synced or remove it.
   */
  static markItemDone(id: number): void {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.offline_drive_sync_queue = state.offline_drive_sync_queue.filter((i) => i.id !== id);
      writeWebDb(state);
      return;
    }

    try {
      db.runSync('DELETE FROM offline_drive_sync_queue WHERE id = ?;', [id]);
    } catch (err) {
      console.warn('[OfflineSyncQueue] Failed to mark item done:', err);
    }
  }

  /**
   * Count how many mutations are waiting to be pushed to Drive.
   */
  static getPendingCount(): number {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      return state.offline_drive_sync_queue.filter((i) => i.status === 'pending').length;
    }

    try {
      const row = db.getFirstSync<any>(
        `SELECT COUNT(*) as count FROM offline_drive_sync_queue WHERE status = 'pending';`
      );
      return row?.count || 0;
    } catch {
      return 0;
    }
  }

  /**
   * Clear all pending items (e.g. on account reset or completed Drive sync).
   */
  static clearQueue(): void {
    const db = tryGetDb();
    if (!db) {
      const state = readWebDb();
      state.offline_drive_sync_queue = [];
      writeWebDb(state);
      return;
    }

    try {
      db.runSync('DELETE FROM offline_drive_sync_queue;');
    } catch {}
  }
}
