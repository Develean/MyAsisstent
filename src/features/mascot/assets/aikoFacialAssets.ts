/**
 * Modular Facial Expression Asset Library for Translucent Water-Droplet Aiko.
 *
 * Covers 10 eye styles, 8 delicate brow styles, 9 mouth & lip-sync shapes, and
 * translucent water-blush/cheek accents — all calibrated to the canonical 240x256
 * translucent water-droplet coordinate space.
 */

import { AikoMood, AikoPose } from '../services/aikoBrain';

export type AikoEyeAsset =
  | 'normal'
  | 'happyArc'
  | 'sparkle'
  | 'focused'
  | 'thinking'
  | 'sad'
  | 'sleep'
  | 'love'
  | 'surprised'
  | 'dizzy';

export type AikoBrowAsset =
  | 'relaxed'
  | 'cheerful'
  | 'determined'
  | 'curious'
  | 'worried'
  | 'sleepy'
  | 'excited'
  | 'surprised';

export type AikoMouthAsset =
  | 'gentleSmile'
  | 'wideBeam'
  | 'openLaugh'
  | 'talkLow'
  | 'talkMid'
  | 'talkHigh'
  | 'focusedLine'
  | 'curiousO'
  | 'sadPout'
  | 'sleepYawn';

export type AikoCheekAsset = 'aquaSoft' | 'warmRose' | 'tearSheen' | 'none';

export type AikoFxPack =
  | 'idleRipples'
  | 'splashDrops'
  | 'celebrateFountain'
  | 'focusOrbit'
  | 'listeningWaves'
  | 'thinkingBubbles'
  | 'speakingRipples'
  | 'sleepBubbles'
  | 'rainDrops'
  | 'loveBubbles'
  | 'dizzySwirls';

export interface AikoExpressionPreset {
  id: string;
  label: string;
  bodyMorph: 'neutral' | 'breatheIn' | 'squash' | 'stretch' | 'focusLean' | 'droop' | 'sleepPuddle' | 'celebratePop';
  secondaryMorph: 'neutral' | 'breatheIn' | 'squash' | 'stretch' | 'focusLean' | 'droop' | 'sleepPuddle' | 'celebratePop';
  eyes: AikoEyeAsset;
  brows: AikoBrowAsset;
  mouth: AikoMouthAsset;
  cheeks: AikoCheekAsset;
  fx: AikoFxPack;
  floatAmp: number;
  floatSpeed: number;
  rippleAmp: number;
  canBlink: boolean;
  defaultGaze: { x: number; y: number };
}

/**
 * 16 Full Studio-Grade Expression Presets covering every Aiko app state, AI mode & emotion.
 */
export const AIKO_EXPRESSION_PRESETS: Record<string, AikoExpressionPreset> = {
  senang: {
    id: 'senang',
    label: 'Senang (Idle)',
    bodyMorph: 'neutral',
    secondaryMorph: 'breatheIn',
    eyes: 'normal',
    brows: 'relaxed',
    mouth: 'gentleSmile',
    cheeks: 'aquaSoft',
    fx: 'idleRipples',
    floatAmp: 5.5,
    floatSpeed: 1.75,
    rippleAmp: 1.35,
    canBlink: true,
    defaultGaze: { x: 0, y: 0 },
  },
  semangat: {
    id: 'semangat',
    label: 'Semangat',
    bodyMorph: 'neutral',
    secondaryMorph: 'celebratePop',
    eyes: 'sparkle',
    brows: 'excited',
    mouth: 'wideBeam',
    cheeks: 'aquaSoft',
    fx: 'splashDrops',
    floatAmp: 7.5,
    floatSpeed: 2.6,
    rippleAmp: 2.1,
    canBlink: true,
    defaultGaze: { x: 0, y: -0.15 },
  },
  fokus: {
    id: 'fokus',
    label: 'Mode Fokus',
    bodyMorph: 'focusLean',
    secondaryMorph: 'breatheIn',
    eyes: 'focused',
    brows: 'determined',
    mouth: 'focusedLine',
    cheeks: 'aquaSoft',
    fx: 'focusOrbit',
    floatAmp: 3.4,
    floatSpeed: 1.3,
    rippleAmp: 0.85,
    canBlink: true,
    defaultGaze: { x: 0, y: 0.1 },
  },
  merayakan: {
    id: 'merayakan',
    label: 'Merayakan',
    bodyMorph: 'celebratePop',
    secondaryMorph: 'stretch',
    eyes: 'happyArc',
    brows: 'cheerful',
    mouth: 'openLaugh',
    cheeks: 'warmRose',
    fx: 'celebrateFountain',
    floatAmp: 9.5,
    floatSpeed: 3.2,
    rippleAmp: 2.6,
    canBlink: false,
    defaultGaze: { x: 0, y: -0.2 },
  },
  catatan: {
    id: 'catatan',
    label: 'Berpikir / Catatan',
    bodyMorph: 'neutral',
    secondaryMorph: 'focusLean',
    eyes: 'thinking',
    brows: 'curious',
    mouth: 'curiousO',
    cheeks: 'aquaSoft',
    fx: 'thinkingBubbles',
    floatAmp: 4.5,
    floatSpeed: 1.65,
    rippleAmp: 1.4,
    canBlink: true,
    defaultGaze: { x: 0.45, y: -0.35 },
  },
  listening: {
    id: 'listening',
    label: 'Mendengar (PTT)',
    bodyMorph: 'breatheIn',
    secondaryMorph: 'celebratePop',
    eyes: 'sparkle',
    brows: 'excited',
    mouth: 'curiousO',
    cheeks: 'aquaSoft',
    fx: 'listeningWaves',
    floatAmp: 6.2,
    floatSpeed: 2.8,
    rippleAmp: 2.4,
    canBlink: true,
    defaultGaze: { x: 0, y: -0.1 },
  },
  speaking: {
    id: 'speaking',
    label: 'Berbicara (Lip-Sync)',
    bodyMorph: 'neutral',
    secondaryMorph: 'breatheIn',
    eyes: 'normal',
    brows: 'cheerful',
    mouth: 'talkMid',
    cheeks: 'aquaSoft',
    fx: 'speakingRipples',
    floatAmp: 5.8,
    floatSpeed: 2.4,
    rippleAmp: 1.9,
    canBlink: true,
    defaultGaze: { x: 0, y: 0 },
  },
  sedih: {
    id: 'sedih',
    label: 'Sedih',
    bodyMorph: 'droop',
    secondaryMorph: 'neutral',
    eyes: 'sad',
    brows: 'worried',
    mouth: 'sadPout',
    cheeks: 'tearSheen',
    fx: 'rainDrops',
    floatAmp: 2.6,
    floatSpeed: 1.1,
    rippleAmp: 0.75,
    canBlink: true,
    defaultGaze: { x: 0, y: 0.35 },
  },
  tidur: {
    id: 'tidur',
    label: 'Tidur',
    bodyMorph: 'sleepPuddle',
    secondaryMorph: 'droop',
    eyes: 'sleep',
    brows: 'sleepy',
    mouth: 'sleepYawn',
    cheeks: 'aquaSoft',
    fx: 'sleepBubbles',
    floatAmp: 2.4,
    floatSpeed: 0.9,
    rippleAmp: 0.65,
    canBlink: false,
    defaultGaze: { x: 0, y: 0 },
  },
  love: {
    id: 'love',
    label: 'Disayang (Love)',
    bodyMorph: 'celebratePop',
    secondaryMorph: 'breatheIn',
    eyes: 'love',
    brows: 'cheerful',
    mouth: 'wideBeam',
    cheeks: 'warmRose',
    fx: 'loveBubbles',
    floatAmp: 6.5,
    floatSpeed: 2.2,
    rippleAmp: 1.95,
    canBlink: true,
    defaultGaze: { x: 0, y: -0.05 },
  },
  giggle: {
    id: 'giggle',
    label: 'Geli (Giggle)',
    bodyMorph: 'squash',
    secondaryMorph: 'celebratePop',
    eyes: 'happyArc',
    brows: 'cheerful',
    mouth: 'openLaugh',
    cheeks: 'warmRose',
    fx: 'splashDrops',
    floatAmp: 6.0,
    floatSpeed: 4.0,
    rippleAmp: 2.7,
    canBlink: false,
    defaultGaze: { x: 0, y: 0 },
  },
  surprised: {
    id: 'surprised',
    label: 'Terkejut',
    bodyMorph: 'stretch',
    secondaryMorph: 'neutral',
    eyes: 'surprised',
    brows: 'surprised',
    mouth: 'curiousO',
    cheeks: 'aquaSoft',
    fx: 'splashDrops',
    floatAmp: 5.0,
    floatSpeed: 2.8,
    rippleAmp: 2.3,
    canBlink: false,
    defaultGaze: { x: 0, y: -0.1 },
  },
  dizzy: {
    id: 'dizzy',
    label: 'Pusing (Dizzy)',
    bodyMorph: 'droop',
    secondaryMorph: 'squash',
    eyes: 'dizzy',
    brows: 'worried',
    mouth: 'curiousO',
    cheeks: 'warmRose',
    fx: 'dizzySwirls',
    floatAmp: 4.5,
    floatSpeed: 3.1,
    rippleAmp: 2.5,
    canBlink: false,
    defaultGaze: { x: 0, y: 0 },
  },
  menyapa: {
    id: 'menyapa',
    label: 'Menyapa',
    bodyMorph: 'breatheIn',
    secondaryMorph: 'celebratePop',
    eyes: 'happyArc',
    brows: 'cheerful',
    mouth: 'wideBeam',
    cheeks: 'aquaSoft',
    fx: 'splashDrops',
    floatAmp: 7.2,
    floatSpeed: 2.5,
    rippleAmp: 2.0,
    canBlink: false,
    defaultGaze: { x: 0.15, y: -0.1 },
  },
  mengingatkan: {
    id: 'mengingatkan',
    label: 'Pengingat Ujian',
    bodyMorph: 'stretch',
    secondaryMorph: 'breatheIn',
    eyes: 'sparkle',
    brows: 'surprised',
    mouth: 'gentleSmile',
    cheeks: 'aquaSoft',
    fx: 'listeningWaves',
    floatAmp: 6.4,
    floatSpeed: 2.7,
    rippleAmp: 2.2,
    canBlink: true,
    defaultGaze: { x: 0, y: -0.12 },
  },
  mengetik: {
    id: 'mengetik',
    label: 'Chat AI',
    bodyMorph: 'focusLean',
    secondaryMorph: 'neutral',
    eyes: 'normal',
    brows: 'curious',
    mouth: 'gentleSmile',
    cheeks: 'aquaSoft',
    fx: 'thinkingBubbles',
    floatAmp: 4.8,
    floatSpeed: 2.1,
    rippleAmp: 1.55,
    canBlink: true,
    defaultGaze: { x: 0.25, y: 0.15 },
  },
};

/**
 * Resolves live component props (pose, mood, listening, thinking, speaking)
 * into a unified AikoExpressionPreset.
 */
export function resolveAikoExpressionPreset(input: {
  pose?: AikoPose;
  mood?: AikoMood;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
}): AikoExpressionPreset {
  if (input.isListening) return AIKO_EXPRESSION_PRESETS.listening;
  if (input.isThinking) return AIKO_EXPRESSION_PRESETS.catatan;
  if (input.isSpeaking) return AIKO_EXPRESSION_PRESETS.speaking;

  // Expressive mood overrides from interactive gestures (Profile puppet stage)
  if (input.mood === 'love') return AIKO_EXPRESSION_PRESETS.love;
  if (input.mood === 'giggle') return AIKO_EXPRESSION_PRESETS.giggle;
  if (input.mood === 'dizzy') return AIKO_EXPRESSION_PRESETS.dizzy;
  if (input.mood === 'surprised') return AIKO_EXPRESSION_PRESETS.surprised;

  if (input.pose && AIKO_EXPRESSION_PRESETS[input.pose]) {
    return AIKO_EXPRESSION_PRESETS[input.pose];
  }

  switch (input.mood) {
    case 'sparkle':
      return AIKO_EXPRESSION_PRESETS.semangat;
    case 'sad':
      return AIKO_EXPRESSION_PRESETS.sedih;
    case 'sleep':
      return AIKO_EXPRESSION_PRESETS.tidur;
    case 'happy':
    case 'normal':
    default:
      return AIKO_EXPRESSION_PRESETS.senang;
  }
}

/**
 * Brow stroke paths in 240x256 viewBox space (centered at face x=120, y=122).
 */
export const BROW_PATHS: Record<AikoBrowAsset, { left: string; right: string }> = {
  relaxed: {
    left: 'M73,98 Q80,90 89,93',
    right: 'M155,93 Q164,90 170,98',
  },
  cheerful: {
    left: 'M71,94 Q80,84 90,89',
    right: 'M154,89 Q164,84 173,94',
  },
  excited: {
    left: 'M71,92 Q80,83 90,87',
    right: 'M154,87 Q164,83 173,92',
  },
  determined: {
    left: 'M74,95 Q84,96 92,101',
    right: 'M168,95 Q158,96 150,101',
  },
  curious: {
    left: 'M73,97 Q81,92 90,94',
    right: 'M154,88 Q163,82 172,89',
  },
  worried: {
    left: 'M73,101 Q81,95 90,93',
    right: 'M154,93 Q163,95 171,101',
  },
  sleepy: {
    left: 'M74,102 Q82,99 90,101',
    right: 'M154,101 Q162,99 170,102',
  },
  surprised: {
    left: 'M72,88 Q81,80 90,85',
    right: 'M154,85 Q163,80 172,88',
  },
};

/**
 * Mouth vector definitions in 240x256 viewBox space (face center x=120, mouth y~138).
 */
export interface MouthVectorDef {
  strokePath?: string;
  fillPath?: string;
  tonguePath?: string;
  ellipse?: { cx: number; cy: number; rx: number; ry: number };
}

export const MOUTH_VECTORS: Record<AikoMouthAsset, MouthVectorDef> = {
  gentleSmile: {
    strokePath: 'M104,137 Q120,147 137,137',
  },
  wideBeam: {
    strokePath: 'M101,135 Q120,151 140,135',
  },
  openLaugh: {
    fillPath: 'M103,134 Q120,137 138,134 Q137,153 120,153 Q104,153 103,134 Z',
    tonguePath: 'M111,146 Q120,142 130,146 Q126,152 120,152 Q114,152 111,146 Z',
  },
  talkLow: {
    fillPath: 'M108,137 Q120,139 133,137 Q131,144 120,144 Q110,144 108,137 Z',
  },
  talkMid: {
    fillPath: 'M106,135 Q120,137 135,135 Q134,149 120,149 Q107,149 106,135 Z',
    tonguePath: 'M113,144 Q120,141 128,144 Q125,148 120,148 Q115,148 113,144 Z',
  },
  talkHigh: {
    fillPath: 'M108,133 Q120,135 133,133 Q132,152 120,152 Q109,152 108,133 Z',
    tonguePath: 'M113,146 Q120,143 128,146 Q125,151 120,151 Q115,151 113,146 Z',
  },
  focusedLine: {
    strokePath: 'M109,140 Q120,138 131,140',
  },
  curiousO: {
    ellipse: { cx: 120, cy: 141, rx: 5.5, ry: 6.5 },
  },
  sadPout: {
    strokePath: 'M108,145 Q120,137 132,145',
  },
  sleepYawn: {
    ellipse: { cx: 120, cy: 142, rx: 4.8, ry: 3.4 },
  },
};

/**
 * Selects smooth lip-sync mouth frame from normalized speech open level (0..1).
 */
export function selectLipSyncMouth(mouthOpen: number): AikoMouthAsset {
  if (mouthOpen < 0.16) return 'gentleSmile';
  if (mouthOpen < 0.46) return 'talkLow';
  if (mouthOpen < 0.78) return 'talkMid';
  return 'talkHigh';
}
