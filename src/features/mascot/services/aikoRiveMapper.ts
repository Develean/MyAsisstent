/**
 * Pure TypeScript contract mapper between MyAsisten React props and
 * AikoViewModel / AikoStateMachine inside assets/aiko.riv.
 *
 * Strictly follows Spesifikasi Animasi Aiko di Rive (Bab 5, 6, 8, 12.1, 15, 17).
 */
import { AikoMood, AikoPose } from './aikoBrain';
import { AikoRigStateId, resolveParametricStateId } from '../assets/aikoParametricRig';
import { AikoActionClipId } from '../assets/aikoActionClips';

export const AIKO_RIVE_ARTBOARD = 'Aiko';
export const AIKO_RIVE_STATE_MACHINE = 'AikoStateMachine';
export const AIKO_RIVE_VIEW_MODEL = 'AikoViewModel';

export type AikoMomentTriggerName =
  | 'greet'
  | 'welcomeEntrance'
  | 'claimCelebration'
  | 'streakBirth';

export type AikoLoadingContext =
  | 'app_init'
  | 'post_onboarding'
  | 'post_login'
  | 'focus_prepare';

export const AIKO_LOADING_THRESHOLD_MS = 600;

/**
 * Closed list of 4 loading subtitles (Bab 8.4 — no 5th copy allowed).
 */
export const AIKO_LOADING_SUBTITLES: Record<AikoLoadingContext, string> = {
  app_init: 'Menyiapkan jadwal, tugas, dan sesi fokusmu...',
  post_onboarding: 'Sebentar, Aiko menyiapkan ruang belajarmu...',
  post_login: 'Mengambil data belajarmu...',
  focus_prepare: 'Menyiapkan timer dan tugasmu...',
};

export function getAikoLoadingSubtitle(context?: AikoLoadingContext): string {
  return (context && AIKO_LOADING_SUBTITLES[context]) || AIKO_LOADING_SUBTITLES.app_init;
}

/**
 * Exact screen copy table (Lampiran B — single source of truth).
 */
export const AIKO_MOMENT_TEXTS = {
  m1Tagline: 'Asisten Belajar & Jadwal Pintar bersama Aiko',
  m1PrimaryCta: 'MULAI',
  m1SecondaryCta: 'SAYA SUDAH PUNYA AKUN',
  m2Bubble: 'Halo! Aku Aiko!',
  m2m3NextCta: 'Lanjut',
  m3Bubble: 'Cuma 2 langkah cepat, terus kita mulai belajar!',
  m4Label: 'MEMUAT',
  m5Bubble: 'Dan aku akan menyemangatimu dari layar utamamu!',
  m5PrimaryCta: 'SILAKAN, AIKO',
  m5SecondaryCta: 'JANGAN SEKARANG',
  m6Title: 'Sesi fokus selesai!',
  m6CardTotalExp: 'TOTAL EXP',
  m6CardBonus: 'BONUS',
  m6CardDuration: 'DURASI SESI',
  m6BonusFallback: 'Bonus mulai 30 mnt',
  m6PrimaryCta: 'KLAIM EXP',
  m7m8Bubble: 'Streak baru terlahir! Belajar tiap hari untuk memupuk kebiasaan.',
  m7m8NumberLabel: 'hari beruntun',
  m7m8PrimaryCta: 'AKU BERKOMITMEN',
} as const;

export interface StreakDayCell {
  dateISO: string;
  label: string;
  status: 'today' | 'active_past' | 'empty';
}

const WEEK_MON_TO_SUN_LABELS = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mn'] as const;

function formatLocalISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Honest 7-day calendar strip (Monday -> Sunday) for M7/M8 (Bab 11.5).
 * - Today is checked ('today').
 * - Earlier days in the same Mon-Sun week are marked 'active_past' ONLY if verified by
 *   actual app activity data (dailyFocusMinutes[iso] > 0 or lastActiveDate === iso).
 * - Never guesses past days from streakDays alone.
 * - Future days are always 'empty'.
 */
export function buildStreakWeekStrip(params: {
  todayISO: string;
  lastActiveDate?: string | null;
  dailyFocusMinutes?: Record<string, number> | null;
}): StreakDayCell[] {
  const parts = params.todayISO.split('-').map(Number);
  const anchor =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const normalizedTodayISO = formatLocalISO(anchor);

  // Convert JS getDay() (0=Sun..6=Sat) to Monday-based index (0=Mon..6=Sun)
  const monIndex = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - monIndex);

  const focusMap = params.dailyFocusMinutes ?? {};
  const lastActive = params.lastActiveDate ?? '';

  return WEEK_MON_TO_SUN_LABELS.map((label, idx) => {
    const cellDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = formatLocalISO(cellDate);

    if (iso === normalizedTodayISO) {
      return { dateISO: iso, label, status: 'today' };
    }
    if (idx < monIndex) {
      const hasRecordedFocus = (focusMap[iso] ?? 0) > 0;
      const matchesLastActive = lastActive === iso;
      return {
        dateISO: iso,
        label,
        status: hasRecordedFocus || matchesLastActive ? 'active_past' : 'empty',
      };
    }
    return { dateISO: iso, label, status: 'empty' };
  });
}

/**
 * Exact 0..16 stateId numeric table (16 expressions + calm idle `diam` = 16).
 */
export const AIKO_STATE_ID_TO_NUMBER: Record<AikoRigStateId, number> = {
  senang: 0,
  semangat: 1,
  fokus: 2,
  merayakan: 3,
  catatan: 4,
  listening: 5,
  speaking: 6,
  sedih: 7,
  tidur: 8,
  love: 9,
  giggle: 10,
  surprised: 11,
  dizzy: 12,
  menyapa: 13,
  mengingatkan: 14,
  mengetik: 15,
  diam: 16,
};

export type AikoRiveTriggerName =
  | 'trigJumpSplash'
  | 'trigCelebrate'
  | 'trigWave'
  | 'trigPoke'
  | 'trigPet'
  | 'trigGiggle';

/**
 * Exact actionClip -> Rive ViewModel trigger mapping (Bab 17.5).
 */
export const ACTION_CLIP_TO_RIVE_TRIGGER: Record<AikoActionClipId, AikoRiveTriggerName> = {
  jumpSplash: 'trigJumpSplash',
  doubleCelebrate: 'trigCelebrate',
  waveHello: 'trigWave',
  pokeJelly: 'trigPoke',
  petPurr: 'trigPet',
  giggleShimmy: 'trigGiggle',
  climbPeek: 'trigWave',
};

export interface AikoRiveInputSnapshot {
  stateKey: AikoRigStateId;
  stateId: number;
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  isReading: boolean;
  onDark: boolean;
  gazeX: number;
  gazeY: number;
  tilt: number;
  squish: number;
  streakDays: number;
  streakPrev: number;
  totalExp: number;
  bonusExp: number;
  tierLabel: string;
  durationMinutes: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * Translates AikoLiveAvatar / AikoVectorRig props into exact AikoViewModel values
 * following Bab 6 priority rules:
 *   1. isListening -> listening (5)
 *   2. isThinking  -> catatan (4)
 *   3. isSpeaking  -> speaking (6)
 *   4. explicit stateId override (0..15)
 *   5. mood (love/giggle/dizzy/surprised) -> pose -> fallback mood
 */
export function resolveAikoRiveInputs(params: {
  pose?: AikoPose;
  mood?: AikoMood;
  stateId?: AikoRigStateId;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
  isReading?: boolean;
  onDark?: boolean;
  externalGaze?: { x: number; y: number } | null;
  externalTilt?: number;
  externalSquish?: number;
  streakDays?: number;
  streakPrev?: number;
  totalExp?: number;
  bonusExp?: number;
  tierLabel?: string | null;
  durationMinutes?: number;
}): AikoRiveInputSnapshot {
  const isListening = Boolean(params.isListening);
  const isThinking = Boolean(params.isThinking);
  const isSpeaking = Boolean(params.isSpeaking);
  const isReading = Boolean(params.isReading);

  const stateKey: AikoRigStateId = isListening
    ? 'listening'
    : isThinking
      ? 'catatan'
      : isSpeaking
        ? 'speaking'
        : isReading
          ? 'catatan'
          : params.stateId ??
            resolveParametricStateId({
              pose: params.pose,
              mood: params.mood,
              isListening: false,
              isThinking: false,
              isSpeaking: false,
            });

  return {
    stateKey,
    stateId: AIKO_STATE_ID_TO_NUMBER[stateKey] ?? 0,
    isListening,
    isThinking,
    isSpeaking,
    isReading,
    onDark: Boolean(params.onDark),
    gazeX: clamp(params.externalGaze?.x ?? 0, -1, 1),
    gazeY: clamp(params.externalGaze?.y ?? 0, -1, 1),
    tilt: clamp(params.externalTilt ?? 0, -18, 18),
    squish: clamp(params.externalSquish ?? 0, -0.3, 0.45),
    streakDays: Math.max(0, Math.round(params.streakDays ?? 0)),
    streakPrev: Math.max(0, Math.round(params.streakPrev ?? 0)),
    totalExp: Math.max(0, Math.round(params.totalExp ?? 0)),
    bonusExp: Math.max(0, Math.round(params.bonusExp ?? 0)),
    tierLabel: params.tierLabel ?? '',
    durationMinutes: Math.max(0, Math.round(params.durationMinutes ?? 25)),
  };
}

/**
 * Resolves the one-shot trigger to fire when an expression state transitions (Bab 8).
 */
export function resolveAutoStateTrigger(
  prevState: AikoRigStateId | null,
  nextState: AikoRigStateId
): AikoRiveTriggerName | null {
  if (!prevState || prevState === nextState) return null;
  if (nextState === 'merayakan') return 'trigCelebrate';
  if (nextState === 'menyapa') return 'trigWave';
  if (nextState === 'love') return 'trigPet';
  if (nextState === 'giggle') return 'trigGiggle';
  if (prevState === 'tidur' && nextState === 'surprised') return 'trigJumpSplash';
  return null;
}

/**
 * Resolves the trigger to fire when impulseNonce increments (Bab 8 & 17.3).
 */
export function resolveImpulseTrigger(actionClip?: AikoActionClipId): AikoRiveTriggerName {
  if (actionClip && ACTION_CLIP_TO_RIVE_TRIGGER[actionClip]) {
    return ACTION_CLIP_TO_RIVE_TRIGGER[actionClip];
  }
  return 'trigJumpSplash';
}

/**
 * Procedural syllable-like mouthOpen envelope (0..0.98) for speaking mode (Bab 15).
 * Matches the organic multi-frequency cadence of Aiko's speech rhythm.
 */
export function sampleProceduralMouthOpen(elapsedSec: number): number {
  const cadenceGate = 0.5 + 0.5 * Math.sin(elapsedSec * 2.5);
  if (cadenceGate < 0.18) {
    return 0.08;
  }
  const syllable =
    0.5 +
    0.32 * Math.sin(elapsedSec * 10.2) +
    0.18 * Math.sin(elapsedSec * 16.4 + 0.7);
  return clamp(syllable * (0.55 + 0.45 * cadenceGate), 0, 0.98);
}

