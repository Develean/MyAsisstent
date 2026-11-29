import { DriveSyncBundle, MergeResult, SyncRecord } from '../types/driveSyncTypes';
import { nowUtcIso } from '../../../shared/utils/dateTimeUtils';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  'user_accounts',
  'active_sessions',
  'auth_rate_limit',
  'password_hash',
  'salt',
  'token_hash',
]);

/**
 * Deterministic 3-tuple comparison to break sync ties:
 * 1. updatedAt ISO string
 * 2. version monotonic integer
 * 3. deviceId lexicographical comparison
 */
export const isRecordNewer = (a: SyncRecord, b: SyncRecord): boolean => {
  // 1. Timestamp comparison
  const timeA = new Date(a.updatedAt || 0).getTime();
  const timeB = new Date(b.updatedAt || 0).getTime();
  if (timeA > timeB) return true;
  if (timeA < timeB) return false;

  // 2. Version comparison
  const verA = a.version || 0;
  const verB = b.version || 0;
  if (verA > verB) return true;
  if (verA < verB) return false;

  // 3. Device ID tie-breaker
  return (a.deviceId || '').localeCompare(b.deviceId || '') > 0;
};

export class DriveSyncEngine {
  /**
   * Enforces strict security boundary ensuring no credential tables or fields are ever serialized.
   */
  static validateSecurityBoundary(bundle: any): void {
    if (!bundle || typeof bundle !== 'object') return;

    for (const key of Object.keys(bundle)) {
      if (FORBIDDEN_CREDENTIAL_KEYS.has(key)) {
        throw new Error(`Security Boundary Violation: Field '${key}' must never be synchronized to cloud storage.`);
      }
    }
  }

  /**
   * Merges two lists of records using 3-tuple LWW and purges tombstones older than 30 days.
   */
  static mergeRecordList(
    localList: SyncRecord[],
    remoteList: SyncRecord[],
    nowMs: number = Date.now()
  ): { merged: SyncRecord[]; purgedCount: number } {
    const recordMap = new Map<number, SyncRecord>();
    let purgedCount = 0;

    // Index local records
    for (const rec of localList) {
      if (rec && typeof rec.id === 'number') {
        recordMap.set(rec.id, rec);
      }
    }

    // Merge remote records with deterministic tie-breaker
    for (const rem of remoteList) {
      if (!rem || typeof rem.id !== 'number') continue;

      const existing = recordMap.get(rem.id);
      if (!existing) {
        recordMap.set(rem.id, rem);
      } else {
        if (isRecordNewer(rem, existing)) {
          recordMap.set(rem.id, rem);
        }
      }
    }

    // Filter & purge 30-day tombstones
    const result: SyncRecord[] = [];
    for (const record of recordMap.values()) {
      if (record.deletedAt) {
        const deletedTime = new Date(record.deletedAt).getTime();
        if (nowMs - deletedTime > THIRTY_DAYS_MS) {
          purgedCount++;
          continue; // Purge expired tombstone
        }
      }
      result.push(record);
    }

    return { merged: result, purgedCount };
  }

  /**
   * Merges complete local and remote DriveSyncBundles deterministically.
   */
  static mergeBundles(
    localBundle: DriveSyncBundle,
    remoteBundle: DriveSyncBundle,
    lastSyncIso?: string
  ): MergeResult {
    this.validateSecurityBoundary(localBundle);
    this.validateSecurityBoundary(remoteBundle);

    const nowMs = Date.now();
    let needsReconciliation = false;

    if (lastSyncIso) {
      const lastSyncTime = new Date(lastSyncIso).getTime();
      if (nowMs - lastSyncTime > THIRTY_DAYS_MS) {
        needsReconciliation = true;
      }
    }

    let totalPurged = 0;

    const subjects = this.mergeRecordList(localBundle.subjects || [], remoteBundle.subjects || [], nowMs);
    totalPurged += subjects.purgedCount;

    const schedules = this.mergeRecordList(localBundle.schedules || [], remoteBundle.schedules || [], nowMs);
    totalPurged += schedules.purgedCount;

    const tasks = this.mergeRecordList(localBundle.tasks || [], remoteBundle.tasks || [], nowMs);
    totalPurged += tasks.purgedCount;

    const subtasks = this.mergeRecordList(localBundle.subtasks || [], remoteBundle.subtasks || [], nowMs);
    totalPurged += subtasks.purgedCount;

    const exams = this.mergeRecordList(localBundle.exams || [], remoteBundle.exams || [], nowMs);
    totalPurged += exams.purgedCount;

    const notes = this.mergeRecordList(localBundle.notes || [], remoteBundle.notes || [], nowMs);
    totalPurged += notes.purgedCount;

    let mergedProfile = remoteBundle.userProfile || localBundle.userProfile;
    if (localBundle.userProfile && remoteBundle.userProfile) {
      const localLevel = Number(localBundle.userProfile.currentLevel) || 1;
      const remoteLevel = Number(remoteBundle.userProfile.currentLevel) || 1;
      const localExp = Number(localBundle.userProfile.currentExp) || 0;
      const remoteExp = Number(remoteBundle.userProfile.currentExp) || 0;

      if (remoteLevel > localLevel || (remoteLevel === localLevel && remoteExp > localExp)) {
        mergedProfile = remoteBundle.userProfile;
      } else if (localLevel > remoteLevel || (localLevel === remoteLevel && localExp > remoteExp)) {
        mergedProfile = localBundle.userProfile;
      } else {
        mergedProfile = isRecordNewer(remoteBundle.userProfile, localBundle.userProfile)
          ? remoteBundle.userProfile
          : localBundle.userProfile;
      }
    }

    const mergedBundle: DriveSyncBundle = {
      schemaVersion: 1,
      lastModified: nowUtcIso(),
      subjects: subjects.merged,
      schedules: schedules.merged,
      tasks: tasks.merged,
      subtasks: subtasks.merged,
      exams: exams.merged,
      notes: notes.merged,
      userProfile: mergedProfile,
    };

    return {
      mergedBundle,
      recordsUpdatedLocally: 0,
      recordsUpdatedRemotely: 0,
      tombstonesPurged: totalPurged,
      needsReconciliation,
    };
  }

  /**
   * Search for myasisten_sync.json in user's hidden appDataFolder.
   * Throws Error('UNAUTHORIZED_401') when token has expired so caller can refresh & retry.
   */
  static async findAppDataFile(accessToken: string): Promise<string | null> {
    const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime)`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) {
      throw new Error('UNAUTHORIZED_401');
    }
    if (!res.ok) return null;
    const data = await res.json();
    const file = data.files?.find((f: any) => f.name === 'myasisten_sync.json');
    return file ? file.id : null;
  }

  /**
   * Download myasisten_sync.json from drive.appdata.
   */
  static async downloadAppData(accessToken: string, fileId: string): Promise<DriveSyncBundle | null> {
    const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) {
      throw new Error('UNAUTHORIZED_401');
    }
    if (!res.ok) return null;
    const bundle = await res.json();
    this.validateSecurityBoundary(bundle);
    return bundle;
  }

  /**
   * Upload or update myasisten_sync.json in drive.appdata using multipart upload.
   */
  static async uploadAppData(
    accessToken: string,
    bundle: DriveSyncBundle,
    existingFileId?: string
  ): Promise<{ fileId: string; modifiedTime: string } | null> {
    this.validateSecurityBoundary(bundle);
    const boundary = 'myasisten_drive_boundary_v1';
    const metadata = existingFileId
      ? { name: 'myasisten_sync.json' }
      : { name: 'myasisten_sync.json', parents: ['appDataFolder'] };

    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify(metadata) +
      `\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      JSON.stringify(bundle) +
      `\r\n` +
      `--${boundary}--`;

    const method = existingFileId ? 'PATCH' : 'POST';
    const url = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    });

    if (res.status === 401) {
      throw new Error('UNAUTHORIZED_401');
    }
    if (!res.ok) return null;
    const data = await res.json();
    return { fileId: data.id, modifiedTime: data.modifiedTime || new Date().toISOString() };
  }
}

