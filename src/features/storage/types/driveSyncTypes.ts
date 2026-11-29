export interface SyncRecord {
  id: number;
  version: number;
  deviceId: string;
  updatedAt: string;
  deletedAt?: string | null;
  [key: string]: any;
}

export interface DriveSyncBundle {
  schemaVersion: number;
  lastModified: string;
  subjects: SyncRecord[];
  schedules: SyncRecord[];
  tasks: SyncRecord[];
  subtasks: SyncRecord[];
  exams: SyncRecord[];
  notes: SyncRecord[];
  userProfile?: any;
}

export interface MergeResult {
  mergedBundle: DriveSyncBundle;
  recordsUpdatedLocally: number;
  recordsUpdatedRemotely: number;
  tombstonesPurged: number;
  needsReconciliation: boolean;
}

