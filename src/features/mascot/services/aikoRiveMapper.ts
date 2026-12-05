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

/**
 * Exact 0..15 stateId numeric table (Bab 5 — Katalog state 16 ekspresi).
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
};

export interface AikoRiveInputSnapshot {
  stateKey: AikoRigStateId;
  stateId: number;
  isListening: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  onDark: boolean;
  gazeX: number;
  gazeY: number;
  tilt: number;
  squish: number;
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
  onDark?: boolean;
  externalGaze?: { x: number; y: number } | null;
  externalTilt?: number;
  externalSquish?: number;
}): AikoRiveInputSnapshot {
  const isListening = Boolean(params.isListening);
  const isThinking = Boolean(params.isThinking);
  const isSpeaking = Boolean(params.isSpeaking);

  const stateKey: AikoRigStateId = isListening
    ? 'listening'
    : isThinking
      ? 'catatan'
      : isSpeaking
        ? 'speaking'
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
    onDark: Boolean(params.onDark),
    gazeX: clamp(params.externalGaze?.x ?? 0, -1, 1),
    gazeY: clamp(params.externalGaze?.y ?? 0, -1, 1),
    tilt: clamp(params.externalTilt ?? 0, -18, 18),
    squish: clamp(params.externalSquish ?? 0, -0.3, 0.45),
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

