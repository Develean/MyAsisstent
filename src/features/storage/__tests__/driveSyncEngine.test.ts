import { describe, it, expect } from 'bun:test';
import { DriveSyncEngine, isRecordNewer } from '../services/driveSyncEngine';
import { SyncRecord, DriveSyncBundle } from '../types/driveSyncTypes';

describe('DriveSyncEngine - BYOS & Deterministic Merge', () => {
  it('strictly enforces security quarantine and rejects syncing credentials', () => {
    const dirtyPayload: any = {
      subjects: [],
      user_accounts: [{ id: 1, email: 'hacker@target.com', password_hash: '12345' }],
      active_sessions: [{ token_hash: 'secret' }],
    };

    expect(() => {
      DriveSyncEngine.validateSecurityBoundary(dirtyPayload);
    }).toThrow('Security Boundary Violation');
  });

  it('resolves record conflict with 3-tuple tie-breaker: (updatedAt, version, deviceId)', () => {
    // Case 1: Record A has newer updatedAt -> Record A wins
    const recordA: SyncRecord = {
      id: 1,
      version: 1,
      deviceId: 'dev_AAA',
      updatedAt: '2026-11-16T12:00:00.000Z',
      title: 'Tugas A',
    };
    const recordB: SyncRecord = {
      id: 1,
      version: 2, // Even if B has higher version, A has newer timestamp!
      deviceId: 'dev_BBB',
      updatedAt: '2026-11-16T10:00:00.000Z',
      title: 'Tugas B',
    };
    expect(isRecordNewer(recordA, recordB)).toBe(true);
    expect(isRecordNewer(recordB, recordA)).toBe(false);

    // Case 2: Same updatedAt, Record C has higher version -> Record C wins
    const recordC: SyncRecord = {
      id: 2,
      version: 5,
      deviceId: 'dev_AAA',
      updatedAt: '2026-11-16T12:00:00.000Z',
    };
    const recordD: SyncRecord = {
      id: 2,
      version: 3,
      deviceId: 'dev_BBB',
      updatedAt: '2026-11-16T12:00:00.000Z',
    };
    expect(isRecordNewer(recordC, recordD)).toBe(true);

    // Case 3: Same updatedAt AND version, deviceId tie-breaker wins deterministically ('dev_ZZZ' > 'dev_AAA')
    const recordE: SyncRecord = {
      id: 3,
      version: 2,
      deviceId: 'dev_ZZZ',
      updatedAt: '2026-11-16T12:00:00.000Z',
    };
    const recordF: SyncRecord = {
      id: 3,
      version: 2,
      deviceId: 'dev_AAA',
      updatedAt: '2026-11-16T12:00:00.000Z',
    };
    expect(isRecordNewer(recordE, recordF)).toBe(true);
    expect(isRecordNewer(recordF, recordE)).toBe(false);
  });

  it('merges local and remote bundles deterministically', () => {
    const localBundle: DriveSyncBundle = {
      schemaVersion: 1,
      lastModified: '2026-11-16T10:00:00.000Z',
      subjects: [],
      schedules: [],
      tasks: [
        {
          id: 10,
          version: 1,
          deviceId: 'dev_1',
          updatedAt: '2026-11-16T10:00:00.000Z',
          title: 'Tugas Lokal',
        },
      ],
      subtasks: [],
      exams: [],
      notes: [],
    };

    const remoteBundle: DriveSyncBundle = {
      schemaVersion: 1,
      lastModified: '2026-11-16T11:00:00.000Z',
      subjects: [],
      schedules: [],
      tasks: [
        {
          id: 10,
          version: 2,
          deviceId: 'dev_2',
          updatedAt: '2026-11-16T11:00:00.000Z', // Remote is newer
          title: 'Tugas Remote Update',
        },
        {
          id: 20,
          version: 1,
          deviceId: 'dev_2',
          updatedAt: '2026-11-16T11:00:00.000Z',
          title: 'Tugas Baru dari Remote',
        },
      ],
      subtasks: [],
      exams: [],
      notes: [],
    };

    const mergeResult = DriveSyncEngine.mergeBundles(localBundle, remoteBundle, '2026-11-16T09:00:00.000Z');
    expect(mergeResult.mergedBundle.tasks.length).toBe(2);

    const task10 = mergeResult.mergedBundle.tasks.find((t) => t.id === 10);
    expect(task10?.title).toBe('Tugas Remote Update');

    const task20 = mergeResult.mergedBundle.tasks.find((t) => t.id === 20);
    expect(task20?.title).toBe('Tugas Baru dari Remote');
  });

  it('flags reconciliation required if last sync was more than 30 days ago', () => {
    const localBundle: DriveSyncBundle = {
      schemaVersion: 1,
      lastModified: '2026-10-01T00:00:00.000Z',
      subjects: [],
      schedules: [],
      tasks: [],
      subtasks: [],
      exams: [],
      notes: [],
    };

    // 45 days ago
    const lastSync45DaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
    const res = DriveSyncEngine.mergeBundles(localBundle, localBundle, lastSync45DaysAgo);
    expect(res.needsReconciliation).toBe(true);
  });
});

