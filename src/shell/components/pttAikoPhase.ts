export type PttAikoPhase = 'hidden' | 'listening' | 'thinking' | 'reply';

export interface PttPhaseInput {
  isEffectiveOffline: boolean;
  isTabPttListening: boolean;
  isTabPttHolding?: boolean;
  isTabPttProcessing?: boolean;
  statusPillTone?: 'info' | 'offline' | 'processing' | 'reply' | 'error' | null;
}

/**
 * Resolves Aiko's Push-to-Talk mascot stage behind the bottom PTT bubble:
 * 1) User holds mic (`listening` / `holding`) -> Aiko climbs up in `listening` pose.
 * 2) User releases mic (`processing`) -> Aiko stays perched and morphs into `thinking` pose.
 * 3) Assistant replies (`reply`) -> Aiko celebrates/responds alongside the reply card.
 * 4) Idle / offline / tap hint -> Aiko stays hidden cleanly.
 */
export function resolvePttAikoPhase(input: PttPhaseInput): PttAikoPhase {
  if (!input.isEffectiveOffline && (input.isTabPttListening || input.isTabPttHolding)) {
    return 'listening';
  }
  if (input.isTabPttProcessing || input.statusPillTone === 'processing') {
    return 'thinking';
  }
  if (input.statusPillTone === 'reply') {
    return 'reply';
  }
  return 'hidden';
}

