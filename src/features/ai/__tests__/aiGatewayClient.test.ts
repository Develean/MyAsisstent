import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import { ScheduleSlot } from '../../scheduler/types/schedulerTypes';

let mockAccessToken: string | null = 'mock_jwt_token';

const actualSupabaseAuth = await import('../../auth/services/supabaseAuth');

mock.module('../../auth/services/supabaseAuth', () => ({
  ...actualSupabaseAuth,
  SUPABASE_URL: 'https://mock.supabase.co',
  SUPABASE_ANON_KEY: 'mock_supabase_anon_key_1234567890',
  isSupabaseConfigured: true,
}));

const { AiGatewayClient } = await import('../services/aiGatewayClient');

let sessionSpy: { mockRestore: () => void } | null = null;

describe('AiGatewayClient', () => {
  beforeEach(() => {
    mockAccessToken = 'mock_jwt_token';
    AiGatewayClient.resetSnapshotCache();
    sessionSpy = spyOn(actualSupabaseAuth.supabase.auth, 'getSession').mockImplementation(
      async () =>
        ({
          data: { session: mockAccessToken ? { access_token: mockAccessToken } : null },
          error: null,
        }) as any
    );
  });

  afterEach(() => {
    sessionSpy?.mockRestore();
    sessionSpy = null;
  });

  const cleanSlots: ScheduleSlot[] = [
    { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '09:30', subjectName: 'Fisika' },
    { id: 2, dayOfWeek: 'Senin', startTime: '10:00', endTime: '11:30', subjectName: 'Kimia' },
  ];

  it('skips AI call if there are zero conflicts in the schedule', async () => {
    const res = await AiGatewayClient.optimizeSchedule(cleanSlots, []);
    expect(res.skipped).toBe(true);
    expect(res.reason).toContain('Tidak ada konflik');
  });

  it('desanitizes PII tokens in cloud AI reasoning and deduplicates unchanged snapshots', async () => {
    const conflictSlots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 2, dayOfWeek: 'Senin', startTime: '09:00', endTime: '11:00', subjectName: 'Kimia' },
    ];

    const originalFetch = globalThis.fetch;
    let capturedSignal: AbortSignal | undefined;
    globalThis.fetch = async (_input: any, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Response(
        JSON.stringify({
          proposal: {
            proposalHash: 'hash_test_1',
            reasoning: 'Geser SUBJECT_2 setelah SUBJECT_1 ke 10:15',
            operations: [
              {
                action: 'ADJUST_SCHEDULE',
                entityType: 'schedules',
                entityId: 2,
                previousValues: { startTime: '09:00' },
                newValues: { startTime: '10:15', endTime: '12:15' },
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    try {
      const firstRun = await AiGatewayClient.optimizeSchedule(conflictSlots, []);
      expect(firstRun.skipped).toBe(false);
      expect(firstRun.usedLocalFallback).toBe(false);
      expect(firstRun.proposal?.reasoning).toBe('Geser Kimia setelah Fisika ke 10:15');
      expect(capturedSignal).toBeDefined();

      // Second run with EXACT same snapshot
      const secondRun = await AiGatewayClient.optimizeSchedule(conflictSlots, []);
      expect(secondRun.skipped).toBe(true);
      expect(secondRun.reason).toContain('Snapshot tidak berubah');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('never sends an empty Bearer token when Supabase session is absent and falls back locally', async () => {
    mockAccessToken = null;
    const conflictSlots: ScheduleSlot[] = [
      { id: 10, dayOfWeek: 'Selasa', startTime: '08:00', endTime: '10:00', subjectName: 'Biologi' },
      { id: 20, dayOfWeek: 'Selasa', startTime: '09:00', endTime: '11:00', subjectName: 'Sejarah' },
    ];

    const originalFetch = globalThis.fetch;
    let fetchCalled = false;
    globalThis.fetch = async () => {
      fetchCalled = true;
      throw new Error('fetch should not be called without a session token');
    };

    try {
      const res = await AiGatewayClient.optimizeSchedule(conflictSlots, []);
      expect(fetchCalled).toBe(false);
      expect(res.skipped).toBe(false);
      expect(res.usedLocalFallback).toBe(true);
      expect(res.proposal?.operations.length).toBeGreaterThan(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('clamps local heuristic rescheduled times strictly within 06:00-22:00 (never 24:00 or 25:00)', () => {
    const lateSlots: ScheduleSlot[] = [
      { id: 30, dayOfWeek: 'Rabu', startTime: '20:30', endTime: '22:00', subjectName: 'Matematika' },
      { id: 31, dayOfWeek: 'Rabu', startTime: '21:00', endTime: '23:00', subjectName: 'Ekonomi' },
    ];
    const proposal = AiGatewayClient.resolveWithLocalHeuristic(lateSlots, [], [
      { type: 'OVERLAP', involvedIds: [30, 31] },
    ]);

    expect(proposal.operations.length).toBe(1);
    const { startTime, endTime } = proposal.operations[0].newValues;
    const [sh] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    expect(sh).toBeGreaterThanOrEqual(6);
    expect(eh * 60 + em).toBeLessThanOrEqual(22 * 60);
  });

  it('falls back to local heuristic scheduler when Edge Function returns 429 or 503', async () => {
    const conflictSlots: ScheduleSlot[] = [
      { id: 10, dayOfWeek: 'Selasa', startTime: '08:00', endTime: '10:00', subjectName: 'Biologi' },
      { id: 20, dayOfWeek: 'Selasa', startTime: '09:00', endTime: '11:00', subjectName: 'Sejarah' },
    ];

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ error: 'Circuit Breaker Open' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    try {
      const res = await AiGatewayClient.optimizeSchedule(conflictSlots, []);
      expect(res.skipped).toBe(false);
      expect(res.usedLocalFallback).toBe(true);
      expect(res.proposal?.operations.length).toBeGreaterThan(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
