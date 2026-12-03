export interface FocusExpBreakdown {
  durationMinutes: number;
  baseExp: number;
  bonusExp: number;
  totalExp: number;
  tierLabel: string | null;
}

const MIN_DURATION_MINUTES = 1;
const MAX_DURATION_MINUTES = 180;

/**
 * Computes Focus session EXP proportional to timer duration,
 * plus a progressive deep-focus bonus for sustained sessions (>= 30m).
 *
 * Examples:
 * - 10m -> +8 EXP
 * - 25m -> +20 EXP
 * - 30m -> +28 EXP (+4 Fokus stabil)
 * - 50m -> +50 EXP (+10 Fokus dalam)
 * - 60m -> +66 EXP (+18 Sesi panjang)
 * - 90m -> +100 EXP (+28 Maraton fokus)
 */
export function calculateFocusExp(minutes: number): FocusExpBreakdown {
  const safeMinutes = Number.isFinite(minutes) ? Math.round(minutes) : 25;
  const durationMinutes = Math.max(
    MIN_DURATION_MINUTES,
    Math.min(MAX_DURATION_MINUTES, safeMinutes)
  );

  const baseExp = Math.max(2, Math.round(durationMinutes * 0.8));

  let bonusExp = 0;
  let tierLabel: string | null = null;

  if (durationMinutes >= 90) {
    bonusExp = 28;
    tierLabel = 'Maraton fokus';
  } else if (durationMinutes >= 60) {
    bonusExp = 18;
    tierLabel = 'Sesi panjang';
  } else if (durationMinutes >= 45) {
    bonusExp = 10;
    tierLabel = 'Fokus dalam';
  } else if (durationMinutes >= 30) {
    bonusExp = 4;
    tierLabel = 'Fokus stabil';
  }

  return {
    durationMinutes,
    baseExp,
    bonusExp,
    totalExp: baseExp + bonusExp,
    tierLabel,
  };
}

