import { describe, it, expect, mock } from 'bun:test';
import { ScheduleSlot, TaskDeadline } from '../../scheduler/types/schedulerTypes';

mock.module('../../auth/services/supabaseAuth', () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'mock_jwt_token' } },
        error: null,
      }),
    },
  },
}));

const { AiGatewayClient } = await import('../services/aiGatewayClient');

describe('AiGatewayClient', () => {
  const cleanSlots: ScheduleSlot[] = [
    { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '09:30', subjectName: 'Fisika' },
    { id: 2, dayOfWeek: 'Senin', startTime: '10:00', endTime: '11:30', subjectName: 'Kimia' },
  ];

  it('skips AI call if there are zero conflicts in the schedule', async () => {
    const res = await AiGatewayClient.optimizeSchedule(cleanSlots, []);
    expect(res.skipped).toBe(true);
    expect(res.reason).toContain('Tidak ada konflik');
  });

  it('skips AI call if schedule snapshot hash is unchanged (deduplication)', async () => {
    const conflictSlots: ScheduleSlot[] = [
      { id: 1, dayOfWeek: 'Senin', startTime: '08:00', endTime: '10:00', subjectName: 'Fisika' },
      { id: 2, dayOfWeek: 'Senin', startTime: '09:00', endTime: '11:00', subjectName: 'Kimia' },
    ];

    // Mock fetch for Edge Function
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          proposal: {
            proposalHash: 'hash_test_1',
            reasoning: 'Geser Kimia ke 10:15',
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

      // Second run with EXACT same snapshot
      const secondRun = await AiGatewayClient.optimizeSchedule(conflictSlots, []);
      expect(secondRun.skipped).toBe(true);
      expect(secondRun.reason).toContain('Snapshot tidak berubah');
    } finally {
      globalThis.fetch = originalFetch;
    }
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
