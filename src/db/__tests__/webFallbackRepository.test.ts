import { describe, it, expect, beforeEach, mock } from 'bun:test';
import * as nodeCrypto from 'node:crypto';
import { resetWebDb } from '../webFallbackStore';

const secureStoreMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  isAvailableAsync: async () => true,
  setItemAsync: async (key: string, value: string) => {
    secureStoreMap.set(key, value);
  },
  getItemAsync: async (key: string) => secureStoreMap.get(key) ?? null,
  deleteItemAsync: async (key: string) => {
    secureStoreMap.delete(key);
  },
  setItem: (key: string, value: string) => secureStoreMap.set(key, value),
  getItem: (key: string) => secureStoreMap.get(key) ?? null,
}));

mock.module('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
    if (!array) return array;
    const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    nodeCrypto.randomFillSync(buffer);
    return array;
  },
  digestStringAsync: async (_algorithm: string, data: string): Promise<string> => {
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
}));

// Simulate Expo Web browser where expo-sqlite openDatabaseSync throws SharedArrayBuffer error
mock.module('../client', () => ({
  getDb: () => {
    throw new ReferenceError('SharedArrayBuffer is not defined');
  },
  getRawDb: () => {
    throw new ReferenceError('SharedArrayBuffer is not defined');
  },
}));

const { LocalDataRepository } = await import('../repository');
const { OfflineSyncQueueService } = await import('../../features/network/services/offlineSyncQueue');
const { DriveSyncEngine } = await import('../../features/storage/services/driveSyncEngine');

describe('Web Fallback Store (when SQLite SharedArrayBuffer is unavailable on Web)', () => {
  beforeEach(() => {
    secureStoreMap.clear();
    resetWebDb();
  });

  it('registers and persists Google session cleanly on Web without SharedArrayBuffer', async () => {
    const res = await LocalDataRepository.registerOrLoginWithGoogle({
      name: 'Siswa Web',
      email: 'siswa.web@example.com',
      avatarUrl: 'https://lh3.googleusercontent.com/pic.png',
    });

    expect(res.ok).toBe(true);
    expect(res.isNewAccount).toBe(true);
    expect(res.user?.email).toBe('siswa.web@example.com');

    const active = await LocalDataRepository.getActiveSessionUser();
    expect(active).not.toBeNull();
    expect(active?.email).toBe('siswa.web@example.com');
    expect(active?.authProvider).toBe('google');
  });

  it('saves, soft-deletes, exports domain bundle cleanly, and restores Drive data on Web', () => {
    LocalDataRepository.saveTask(
      {
        id: 1,
        title: 'Tugas Web Aktif',
        deadlineDate: '2026-12-02',
        priority: 'high',
        isCompleted: false,
        createdAt: '2026-11-28T01:00:00.000Z',
        subtasks: [],
      },
      'user'
    );
    LocalDataRepository.saveTask(
      {
        id: 2,
        title: 'Tugas Web Terhapus',
        deadlineDate: '2026-12-03',
        priority: 'normal',
        isCompleted: false,
        createdAt: '2026-11-28T01:00:00.000Z',
        subtasks: [],
      },
      'user'
    );
    LocalDataRepository.deleteTask(2, 'user');

    const visibleTasks = LocalDataRepository.loadTasks();
    expect(visibleTasks.length).toBe(1);
    expect(visibleTasks[0].id).toBe(1);

    const exported = LocalDataRepository.exportSyncBundle();
    expect(() => DriveSyncEngine.validateSecurityBoundary(exported)).not.toThrow();
    expect(exported.tasks.length).toBe(2); // includes tombstone for sync

    OfflineSyncQueueService.clearQueue();
    const applied = LocalDataRepository.applyMergedSyncBundle(exported);
    expect(applied).toBe(true);
    expect(OfflineSyncQueueService.getPendingCount()).toBe(0);
  });

  it('persists v2.0 Subject.teacher and user_profile.username across load & sync round-trips', () => {
    LocalDataRepository.saveUserProfile(
      {
        name: 'Raka Pratama',
        username: 'raka.pratama',
        school: 'SMAN 3',
        grade: 'XI IPA 2',
        hasCompletedOnboarding: true,
      },
      'user'
    );

    LocalDataRepository.saveSubject(
      {
        id: 101,
        name: 'Fisika',
        room: 'Lab Fisika 2',
        teacher: 'Pak Hendra',
        color: '#2474EB',
        bgColor: '#EAF3FF',
        initial: 'F',
      },
      'user'
    );
    LocalDataRepository.saveSchedule(
      {
        id: 201,
        subjectId: 101,
        dayOfWeek: 1,
        startTime: '07:30',
        endTime: '09:00',
      },
      'user'
    );

    const profile = LocalDataRepository.loadUserProfile();
    expect(profile?.username).toBe('raka.pratama');
    expect(profile?.hasCompletedOnboarding).toBe(true);

    const schedules = LocalDataRepository.loadSchedules();
    expect(schedules.length).toBe(1);
    expect(schedules[0].subject.teacher).toBe('Pak Hendra');
    expect(schedules[0].subject.room).toBe('Lab Fisika 2');

    const bundle = LocalDataRepository.exportSyncBundle();
    expect((bundle.subjects[0] as any).teacher).toBe('Pak Hendra');
    expect((bundle.userProfile as any).username).toBe('raka.pratama');

    resetWebDb();
    expect(LocalDataRepository.applyMergedSyncBundle(bundle)).toBe(true);
    expect(LocalDataRepository.loadUserProfile()?.username).toBe('raka.pratama');
    expect(LocalDataRepository.loadSchedules()[0]?.subject.teacher).toBe('Pak Hendra');
  });
});

