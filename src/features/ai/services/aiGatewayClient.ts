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

let lastAnalyzedHash: string | null = null;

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
   */
  static resolveWithLocalHeuristic(
    slots: ScheduleSlot[],
    _tasks: TaskDeadline[],
    conflicts: any[]
  ): AiScheduleProposal {
    const operations: any[] = [];

    for (const conflict of conflicts) {
      if (conflict.type === 'OVERLAP' && conflict.involvedIds?.length >= 2) {
        const slotA = slots.find((s) => s.id === conflict.involvedIds[0]);
        const slotB = slots.find((s) => s.id === conflict.involvedIds[1]);

        // If slotA is an exam, move slotB; otherwise move slotB after slotA
        const movableSlot = slotA?.isExam ? slotB : slotB?.isExam ? slotA : slotB;
        const anchorSlot = movableSlot === slotA ? slotB : slotA;

        if (movableSlot && anchorSlot) {
          const anchorEndMin = timeToMinutes(anchorSlot.endTime);
          const durationMin = timeToMinutes(movableSlot.endTime) - timeToMinutes(movableSlot.startTime);

          const newStartMin = anchorEndMin + 15; // 15-minute transition gap
          const newEndMin = newStartMin + Math.max(durationMin, 30);

          const formatHourMin = (m: number) => {
            const h = Math.floor(m / 60);
            const min = m % 60;
            return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
          };

          operations.push({
            action: 'ADJUST_SCHEDULE',
            entityType: 'schedules',
            entityId: movableSlot.id,
            previousValues: { startTime: movableSlot.startTime, endTime: movableSlot.endTime },
            newValues: {
              startTime: formatHourMin(newStartMin),
              endTime: formatHourMin(newEndMin),
            },
          });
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
   * Optimizes student schedule via Supabase Edge Function (Gemini 3.6 Flash) with local fallback.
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

    // 3. Prepare PII-sanitized payload
    const { payload: sanitizedPayload } = PiiSanitizer.sanitize(slots, tasks);

    try {
      const baseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL || '').trim().replace(/\/+$/, '');
      if (!isSupabaseConfigured || !baseUrl) {
        const localProposal = this.resolveWithLocalHeuristic(slots, tasks, conflicts);
        const sim = ProposalSimulator.simulate(slots, tasks, localProposal, dateToDayMap);
        if (sim.isValid) {
          lastAnalyzedHash = currentHash;
          return { skipped: false, proposal: localProposal, usedLocalFallback: true };
        }
        return { skipped: true, reason: 'Supabase belum dikonfigurasi dan heuristik lokal tidak dapat menyelesaikan konflik.' };
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const jwtToken = sessionData?.session?.access_token;

      const functionUrl = `${baseUrl}/functions/v1/schedule-assistant`;

      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwtToken || ''}`,
        },
        body: JSON.stringify({
          sanitizedPayload,
          conflicts,
        }),
      });

      if (!response.ok) {
        // Fallback to local heuristic on 429, 503, or cloud error
        const localProposal = this.resolveWithLocalHeuristic(slots, tasks, conflicts);
        const sim = ProposalSimulator.simulate(slots, tasks, localProposal, dateToDayMap);
        if (sim.isValid) {
          lastAnalyzedHash = currentHash;
          return { skipped: false, proposal: localProposal, usedLocalFallback: true };
        }
        return { skipped: true, reason: 'Local heuristic fallback did not resolve conflicts safely.' };
      }

      const resData = await response.json();
      const proposal: AiScheduleProposal = resData.proposal;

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
      // Offline or network error: fallback to local rule-based heuristic
      const localProposal = this.resolveWithLocalHeuristic(slots, tasks, conflicts);
      const sim = ProposalSimulator.simulate(slots, tasks, localProposal, dateToDayMap);
      if (sim.isValid) {
        lastAnalyzedHash = currentHash;
        return { skipped: false, proposal: localProposal, usedLocalFallback: true };
      }
      return { skipped: true, reason: 'Network unreachable and local heuristic cannot resolve.' };
    }
  }
}

