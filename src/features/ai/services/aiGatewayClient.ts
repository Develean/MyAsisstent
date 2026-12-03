import {
  ScheduleSlot,
  TaskDeadline,
  AiScheduleProposal,
} from '../../scheduler/types/schedulerTypes';
import { DeterministicDetector, timeToMinutes } from '../../scheduler/services/deterministicDetector';
import { ProposalSimulator } from '../../scheduler/services/proposalSimulator';
import { PiiSanitizer } from './piiSanitizer';
import { supabase, SUPABASE_URL, isSupabaseConfigured } from '../../auth/services/supabaseAuth';

export interface AiGatewayResult {
  skipped: boolean;
  reason?: string;
  proposal?: AiScheduleProposal;
  usedLocalFallback?: boolean;
}

const AI_GATEWAY_TIMEOUT_MS = 15_000;
const DAY_START_MIN = 6 * 60; // 06:00 (respects quiet hours 22:00-06:00)
const DAY_END_MIN = 22 * 60;  // 22:00 (hard upper clamp, never exceeds 23:59)
const MAX_CLOCK_MIN = 23 * 60 + 59;

let lastAnalyzedHash: string | null = null;

const formatClampedHourMin = (minutes: number): string => {
  const clamped = Math.max(0, Math.min(MAX_CLOCK_MIN, Math.round(minutes)));
  const h = Math.floor(clamped / 60);
  const min = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
};

const findSafeSlotWindow = (
  daySlots: ScheduleSlot[],
  excludeId: number,
  preferredStartMin: number,
  durationMin: number
): { startMin: number; endMin: number } | null => {
  const safeDuration = Math.max(30, Math.min(durationMin, DAY_END_MIN - DAY_START_MIN));
  const occupied = daySlots
    .filter((s) => s.id !== excludeId)
    .map((s) => ({
      start: timeToMinutes(s.startTime),
      end: timeToMinutes(s.endTime),
    }));

  const isFree = (start: number, end: number): boolean => {
    if (start < DAY_START_MIN || end > DAY_END_MIN || end <= start) return false;
    return !occupied.some((o) => start < o.end && end > o.start);
  };

  // 1. Prefer placing right after the anchor slot if within 06:00-22:00 and non-overlapping
  const clampedPreferred = Math.max(DAY_START_MIN, preferredStartMin);
  if (isFree(clampedPreferred, clampedPreferred + safeDuration)) {
    return { startMin: clampedPreferred, endMin: clampedPreferred + safeDuration };
  }

  // 2. Otherwise scan daytime slots in 15-minute increments for the earliest non-overlapping window
  for (let start = DAY_START_MIN; start + safeDuration <= DAY_END_MIN; start += 15) {
    if (isFree(start, start + safeDuration)) {
      return { startMin: start, endMin: start + safeDuration };
    }
  }

  return null;
};

export class AiGatewayClient {
  /**
   * Generates a stable deterministic hash of the schedule snapshot for deduplication.
   */
  static computeSnapshotHash(slots: ScheduleSlot[], tasks: TaskDeadline[]): string {
    const slotTokens = slots
      .map((s) => `${s.id}-${s.dayOfWeek}-${s.startTime}-${s.endTime}`)
      .sort()
      .join('|');
    const taskTokens = tasks
      .map((t) => `${t.id}-${t.deadlineDate}-${t.priority}-${t.isCompleted}`)
      .sort()
      .join('|');
    return `${slotTokens}##${taskTokens}`;
  }

  /**
   * Resets the cached hash (useful in tests).
   */
  static resetSnapshotCache(): void {
    lastAnalyzedHash = null;
  }

  /**
   * Local rule-based heuristic fallback when Cloud AI is rate-limited (429/503) or offline.
   * Strictly clamps all proposed times within valid 06:00-22:00 daytime hours (never >= 24:00).
   */
  static resolveWithLocalHeuristic(
    slots: ScheduleSlot[],
    _tasks: TaskDeadline[],
    conflicts: any[]
  ): AiScheduleProposal {
    const operations: any[] = [];
    const workingSlots = slots.map((s) => ({ ...s }));

    for (const conflict of conflicts) {
      if (conflict.type === 'OVERLAP' && conflict.involvedIds?.length >= 2) {
        const slotA = workingSlots.find((s) => s.id === conflict.involvedIds[0]);
        const slotB = workingSlots.find((s) => s.id === conflict.involvedIds[1]);

        // Exams are immutable: if slotA is an exam, move slotB; if slotB is an exam, move slotA
        const movableSlot = slotA?.isExam ? slotB : slotB?.isExam ? slotA : slotB;
        const anchorSlot = movableSlot === slotA ? slotB : slotA;

        if (movableSlot && anchorSlot && !movableSlot.isExam) {
          const anchorEndMin = timeToMinutes(anchorSlot.endTime);
          const rawDuration = timeToMinutes(movableSlot.endTime) - timeToMinutes(movableSlot.startTime);
          const durationMin = Math.max(rawDuration > 0 ? rawDuration : 60, 30);

          const sameDaySlots = workingSlots.filter((s) => s.dayOfWeek === movableSlot.dayOfWeek);
          const window = findSafeSlotWindow(sameDaySlots, movableSlot.id, anchorEndMin + 15, durationMin);

          if (window) {
            const newStartTime = formatClampedHourMin(window.startMin);
            const newEndTime = formatClampedHourMin(window.endMin);
            const prevStart = movableSlot.startTime;
            const prevEnd = movableSlot.endTime;

            // Update working state so subsequent conflicts account for this shift
            movableSlot.startTime = newStartTime;
            movableSlot.endTime = newEndTime;

            operations.push({
              action: 'ADJUST_SCHEDULE',
              entityType: 'schedules',
              entityId: movableSlot.id,
              previousValues: { startTime: prevStart, endTime: prevEnd },
              newValues: {
                startTime: newStartTime,
                endTime: newEndTime,
              },
            });
          }
        }
      }
    }

    return {
      proposalHash: `local_heuristic_${Date.now()}`,
      reasoning: 'Penjadwal Heuristik Lokal: Menggeser jadwal bentrok ke waktu senggang berikutnya.',
      operations: operations.slice(0, 5),
    };
  }

  /**
   * Optimizes student schedule via Supabase Edge Function with PII sanitization,
   * token desanitization, fetch timeout, session guard, and local heuristic fallback.
   */
  static async optimizeSchedule(
    slots: ScheduleSlot[],
    tasks: TaskDeadline[],
    dateToDayMap: Record<string, string> = {}
  ): Promise<AiGatewayResult> {
    // 1. Detect conflicts deterministically
    const conflicts = DeterministicDetector.detectConflicts(slots, tasks, dateToDayMap);
    if (conflicts.length === 0) {
      return { skipped: true, reason: 'Tidak ada konflik terdeteksi pada jadwal Anda.' };
    }

    // 2. Snapshot deduplication check
    const currentHash = this.computeSnapshotHash(slots, tasks);
    if (currentHash === lastAnalyzedHash) {
      return { skipped: true, reason: 'Snapshot tidak berubah dari analisis sebelumnya.' };
    }

    const runLocalFallback = (failReason: string): AiGatewayResult => {
      const localProposal = this.resolveWithLocalHeuristic(slots, tasks, conflicts);
      if (localProposal.operations.length === 0) {
        return { skipped: true, reason: failReason };
      }
      const sim = ProposalSimulator.simulate(slots, tasks, localProposal, dateToDayMap);
      if (sim.isValid) {
        lastAnalyzedHash = currentHash;
        return { skipped: false, proposal: localProposal, usedLocalFallback: true };
      }
      return { skipped: true, reason: failReason };
    };

    // 3. Prepare PII-sanitized payload & preserve bidirectional mapping for response restoration
    const { payload: sanitizedPayload, mapping } = PiiSanitizer.sanitize(slots, tasks);

    try {
      const baseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL || '').trim().replace(/\/+$/, '');
      if (!isSupabaseConfigured || !baseUrl) {
        return runLocalFallback(
          'Supabase belum dikonfigurasi dan heuristik lokal tidak dapat menyelesaikan konflik.'
        );
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const jwtToken = sessionData?.session?.access_token?.trim();
      if (!jwtToken) {
        // Never send an empty "Bearer " header to the Edge Function
        return runLocalFallback(
          'Sesi cloud belum aktif dan heuristik lokal tidak dapat menyelesaikan konflik.'
        );
      }

      const functionUrl = `${baseUrl}/functions/v1/schedule-assistant`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), AI_GATEWAY_TIMEOUT_MS);

      let response: Response;
      try {
        response = await fetch(functionUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${jwtToken}`,
          },
          body: JSON.stringify({
            sanitizedPayload,
            conflicts,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        return runLocalFallback('Local heuristic fallback did not resolve conflicts safely.');
      }

      const resData = await response.json();
      if (!resData?.proposal || !Array.isArray(resData.proposal.operations)) {
        return runLocalFallback('Format proposal AI tidak valid dan fallback lokal gagal.');
      }

      // Restore original subject/task names from PII mapping before presenting to user
      const proposal: AiScheduleProposal = PiiSanitizer.desanitizeProposal(
        resData.proposal,
        mapping
      );

      // 4. Validate through in-memory simulation before returning
      const sim = ProposalSimulator.simulate(slots, tasks, proposal, dateToDayMap);
      if (!sim.isValid) {
        return {
          skipped: true,
          reason: `Proposal AI ditolak oleh validator bisnis: ${sim.rejectReason}`,
        };
      }

      lastAnalyzedHash = currentHash;
      return {
        skipped: false,
        proposal,
        usedLocalFallback: false,
      };
    } catch {
      return runLocalFallback('Network unreachable and local heuristic cannot resolve.');
    }
  }
}
