/**
 * Continuous Parametric Liquid Rig for Translucent Water-Droplet Aiko.
 *
 * Instead of snapping discrete static SVG assets between states, every anatomical feature
 * (body proportions, crown-tip secondary whip, upper/lower eyelids, left/right brows,
 * parametric Bezier mouth + multi-vowel lip-sync, blush, and catchlights) is represented
 * as continuous numeric parameters that spring-interpolate smoothly at 60-120fps.
 *
 * ViewBox coordinate system: 0 0 240 256.
 */

import { AikoMood, AikoPose } from '../services/aikoBrain';
import { AikoFxPack } from './aikoFacialAssets';
import { controlPointsToPath, WATER_BODY_MORPHS } from './waterBodyMorphs';

export type AikoRigStateId =
  | 'senang'
  | 'semangat'
  | 'fokus'
  | 'merayakan'
  | 'catatan'
  | 'listening'
  | 'speaking'
  | 'sedih'
  | 'tidur'
  | 'love'
  | 'giggle'
  | 'surprised'
  | 'dizzy'
  | 'menyapa'
  | 'mengingatkan'
  | 'mengetik'
  | 'diam';

export interface ParametricPoseTarget {
  id: AikoRigStateId;
  label: string;
  fx: AikoFxPack;

  // Body continuous liquid shape parameters
  bodyScaleX: number;       // 0.85..1.20
  bodyScaleY: number;       // 0.80..1.18
  bottomSpread: number;     // -0.15..+0.22 (positive = heavier cozy bottom puddle)
  crownShiftX: number;      // -14..+14 (asymmetric lean of droplet crown)
  crownLiftY: number;       // -12..+12 (vertical peak extension)
  bodyBaseY: number;        // -10..+16

  // Continuous eyelid & eye parameters (0 = open, 1 = fully closed/curved)
  eyeScaleX: number;        // 0.85..1.25
  eyeScaleY: number;        // 0.78..1.22
  upperLid: number;         // 0..1 (top eyelid closure — sleep/focused/blink)
  upperLidAngle: number;    // -16..+16 deg (negative = worried, positive = focused V)
  lowerLidSmile: number;    // 0..1 (bottom cheek-push happy arc `◠ ◠`)
  winkLeft: number;         // 0..1 (independent left-eye playful wink)

  // Continuous catchlight crossfade opacities (0..1, zero snap!)
  sparkleOp: number;
  loveHeartOp: number;
  dizzySwirlOp: number;
  sadTearOp: number;

  // Continuous eyebrow Bezier parameters
  browLiftL: number;        // -10..+8 (negative = raised high)
  browLiftR: number;        // -10..+8
  browTiltL: number;        // -10..+10 (positive = outer end higher -> worried; negative = inner lower -> focused)
  browTiltR: number;        // -10..+10
  browArch: number;         // -2..+10

  // Continuous parametric mouth parameters
  mouthWidth: number;       // 0.35 (small O) .. 1.25 (wide laugh)
  mouthSmile: number;       // -1.0 (sad pout) .. 0 (neutral) .. +1.0 (big beam)
  mouthOpen: number;        // 0 (closed line) .. 1.0 (wide open laugh)
  mouthYOffset: number;     // -4..+6

  // Cheek glow opacities
  aquaBlushOp: number;
  roseBlushOp: number;
  innerBubblesOp: number;

  // Idle rhythm characteristics
  floatAmp: number;
  floatSpeed: number;
  rippleAmp: number;
  canBlink: boolean;
  defaultGazeX: number;
  defaultGazeY: number;
}

const BASE_POSE: Omit<ParametricPoseTarget, 'id' | 'label' | 'fx'> = {
  bodyScaleX: 1.0,
  bodyScaleY: 1.0,
  bottomSpread: 0.0,
  crownShiftX: 0,
  crownLiftY: 0,
  bodyBaseY: 0,

  eyeScaleX: 1.0,
  eyeScaleY: 1.0,
  upperLid: 0.0,
  upperLidAngle: 0,
  lowerLidSmile: 0.0,
  winkLeft: 0.0,

  sparkleOp: 0.0,
  loveHeartOp: 0.0,
  dizzySwirlOp: 0.0,
  sadTearOp: 0.0,

  browLiftL: 0,
  browLiftR: 0,
  browTiltL: 0,
  browTiltR: 0,
  browArch: 5.5,

  mouthWidth: 1.0,
  mouthSmile: 0.58,
  mouthOpen: 0.0,
  mouthYOffset: 0,

  aquaBlushOp: 0.34,
  roseBlushOp: 0.0,
  innerBubblesOp: 0.0,

  floatAmp: 5.5,
  floatSpeed: 1.75,
  rippleAmp: 1.45,
  canBlink: true,
  defaultGazeX: 0,
  defaultGazeY: 0,
};

const makePose = (
  id: AikoRigStateId,
  label: string,
  fx: AikoFxPack,
  overrides: Partial<Omit<ParametricPoseTarget, 'id' | 'label' | 'fx'>>
): ParametricPoseTarget => ({
  id,
  label,
  fx,
  ...BASE_POSE,
  ...overrides,
});

export const PARAMETRIC_POSES: Record<AikoRigStateId, ParametricPoseTarget> = {
  senang: makePose('senang', 'Senang (Idle)', 'idleRipples', {
    mouthSmile: 0.68,
    aquaBlushOp: 0.42,
    innerBubblesOp: 0.55,
    floatAmp: 7.2,
    floatSpeed: 2.15,
    rippleAmp: 1.95,
  }),

  semangat: makePose('semangat', 'Semangat', 'splashDrops', {
    bodyScaleX: 1.03,
    bodyScaleY: 1.0,
    crownLiftY: -1,
    eyeScaleX: 1.08,
    eyeScaleY: 1.08,
    sparkleOp: 1.0,
    browLiftL: -4,
    browLiftR: -4,
    browArch: 7.5,
    mouthWidth: 1.15,
    mouthSmile: 0.92,
    mouthOpen: 0.25,
    innerBubblesOp: 0.72,
    floatAmp: 7.2,
    floatSpeed: 2.5,
    rippleAmp: 2.1,
    defaultGazeY: -0.14,
  }),

  fokus: makePose('fokus', 'Mode Fokus', 'focusOrbit', {
    bodyScaleX: 1.0,
    bodyScaleY: 0.98,
    crownShiftX: 3,
    eyeScaleY: 0.92,
    upperLid: 0.28,
    upperLidAngle: 12,
    browLiftL: 2.5,
    browLiftR: 2.5,
    browTiltL: -5.5,
    browTiltR: -5.5,
    browArch: 1.5,
    mouthWidth: 0.76,
    mouthSmile: -0.12,
    mouthYOffset: 2,
    floatAmp: 3.4,
    floatSpeed: 1.25,
    rippleAmp: 0.9,
    defaultGazeY: 0.1,
  }),

  merayakan: makePose('merayakan', 'Merayakan', 'celebrateFountain', {
    bodyScaleX: 1.05,
    bodyScaleY: 1.0,
    crownLiftY: -1,
    lowerLidSmile: 1.0,
    browLiftL: -4.5,
    browLiftR: -4.5,
    browArch: 8.5,
    mouthWidth: 1.2,
    mouthSmile: 1.0,
    mouthOpen: 0.92,
    roseBlushOp: 0.56,
    innerBubblesOp: 0.85,
    floatAmp: 9.0,
    floatSpeed: 3.1,
    rippleAmp: 2.5,
    canBlink: false,
    defaultGazeY: -0.18,
  }),

  catatan: makePose('catatan', 'Berpikir', 'thinkingBubbles', {
    bodyScaleX: 0.99,
    crownShiftX: 6,
    browLiftL: 1.5,
    browLiftR: -6.0,
    browTiltL: -2.0,
    browTiltR: 3.0,
    browArch: 6.0,
    mouthWidth: 0.44,
    mouthSmile: -0.06,
    mouthOpen: 0.14,
    mouthYOffset: 2,
    innerBubblesOp: 0.62,
    floatAmp: 4.2,
    floatSpeed: 1.45,
    rippleAmp: 1.3,
    defaultGazeX: 0.56,
    defaultGazeY: -0.44,
  }),

  listening: makePose('listening', 'Mendengar (PTT)', 'listeningWaves', {
    bodyScaleX: 1.02,
    bodyScaleY: 1.0,
    crownLiftY: -1,
    eyeScaleX: 1.12,
    eyeScaleY: 1.14,
    sparkleOp: 0.92,
    browLiftL: -4.2,
    browLiftR: -4.8,
    browArch: 7.5,
    mouthWidth: 0.58,
    mouthSmile: 0.42,
    mouthOpen: 0.22,
    innerBubblesOp: 0.78,
    floatAmp: 5.2,
    floatSpeed: 2.5,
    rippleAmp: 2.2,
    defaultGazeX: 0.12,
    defaultGazeY: 0.08,
  }),

  speaking: makePose('speaking', 'Berbicara', 'speakingRipples', {
    bodyScaleX: 1.01,
    bodyScaleY: 1.02,
    browLiftL: -2,
    browLiftR: -2,
    browArch: 6.5,
    mouthWidth: 0.95,
    mouthSmile: 0.65,
    mouthOpen: 0.55,
    innerBubblesOp: 0.6,
    floatAmp: 5.8,
    floatSpeed: 2.3,
    rippleAmp: 1.85,
  }),

  sedih: makePose('sedih', 'Sedih', 'rainDrops', {
    bodyScaleX: 1.04,
    bodyScaleY: 0.92,
    bottomSpread: 0.14,
    crownLiftY: 7,
    bodyBaseY: 7,
    eyeScaleY: 0.94,
    upperLid: 0.24,
    upperLidAngle: -13,
    sadTearOp: 1.0,
    browLiftL: 3,
    browLiftR: 3,
    browTiltL: 6.5,
    browTiltR: 6.5,
    browArch: 2.0,
    mouthWidth: 0.78,
    mouthSmile: -0.82,
    mouthYOffset: 4,
    floatAmp: 2.4,
    floatSpeed: 1.05,
    rippleAmp: 0.75,
    defaultGazeY: 0.35,
  }),

  tidur: makePose('tidur', 'Tidur', 'sleepBubbles', {
    bodyScaleX: 1.14,
    bodyScaleY: 0.85,
    bottomSpread: 0.24,
    crownLiftY: 12,
    bodyBaseY: 24,
    upperLid: 1.0,
    upperLidAngle: -4,
    browLiftL: 5.5,
    browLiftR: 5.5,
    browArch: 1.5,
    mouthWidth: 0.36,
    mouthSmile: 0.05,
    mouthOpen: 0.32,
    mouthYOffset: 3,
    floatAmp: 1.6,
    floatSpeed: 0.85,
    rippleAmp: 0.65,
    canBlink: false,
  }),

  love: makePose('love', 'Disayang', 'loveBubbles', {
    bodyScaleX: 1.06,
    bodyScaleY: 0.98,
    bottomSpread: 0.06,
    eyeScaleX: 1.06,
    eyeScaleY: 1.06,
    loveHeartOp: 1.0,
    browLiftL: -3,
    browLiftR: -3,
    browArch: 7.5,
    mouthWidth: 1.12,
    mouthSmile: 0.96,
    mouthOpen: 0.18,
    roseBlushOp: 0.65,
    innerBubblesOp: 0.75,
    floatAmp: 6.2,
    floatSpeed: 2.1,
    rippleAmp: 1.9,
  }),

  giggle: makePose('giggle', 'Geli (Giggle)', 'splashDrops', {
    bodyScaleX: 1.11,
    bodyScaleY: 0.9,
    bottomSpread: 0.12,
    lowerLidSmile: 1.0,
    browLiftL: -2,
    browLiftR: -2,
    browArch: 8.0,
    mouthWidth: 1.18,
    mouthSmile: 0.96,
    mouthOpen: 0.84,
    roseBlushOp: 0.6,
    innerBubblesOp: 0.7,
    floatAmp: 5.6,
    floatSpeed: 3.8,
    rippleAmp: 2.6,
    canBlink: false,
  }),

  surprised: makePose('surprised', 'Terkejut', 'splashDrops', {
    bodyScaleX: 0.99,
    bodyScaleY: 1.01,
    crownLiftY: -2,
    bodyBaseY: -4,
    eyeScaleX: 1.24,
    eyeScaleY: 1.2,
    browLiftL: -7.5,
    browLiftR: -7.5,
    browArch: 9.0,
    mouthWidth: 0.44,
    mouthSmile: 0.0,
    mouthOpen: 0.74,
    mouthYOffset: 2,
    floatAmp: 5.0,
    floatSpeed: 2.8,
    rippleAmp: 2.2,
    canBlink: false,
    defaultGazeY: -0.1,
  }),

  dizzy: makePose('dizzy', 'Pusing (Dizzy)', 'dizzySwirls', {
    bodyScaleX: 1.04,
    bodyScaleY: 0.94,
    bottomSpread: 0.09,
    dizzySwirlOp: 1.0,
    browLiftL: 1.5,
    browLiftR: -2.5,
    browTiltL: 5,
    browTiltR: -4,
    mouthWidth: 0.56,
    mouthSmile: -0.22,
    mouthOpen: 0.48,
    roseBlushOp: 0.45,
    floatAmp: 4.8,
    floatSpeed: 3.0,
    rippleAmp: 2.4,
    canBlink: false,
  }),

  menyapa: makePose('menyapa', 'Menyapa', 'splashDrops', {
    bodyScaleX: 1.02,
    bodyScaleY: 1.0,
    crownShiftX: -5,
    winkLeft: 0.0,
    lowerLidSmile: 0.0,
    sparkleOp: 0.85,
    browLiftL: -3.5,
    browLiftR: -4.5,
    browArch: 7.5,
    mouthWidth: 1.12,
    mouthSmile: 0.94,
    mouthOpen: 0.28,
    roseBlushOp: 0.34,
    innerBubblesOp: 0.65,
    floatAmp: 5.8,
    floatSpeed: 2.2,
    rippleAmp: 1.75,
    canBlink: true,
    defaultGazeX: 0.12,
    defaultGazeY: -0.06,
  }),

  mengingatkan: makePose('mengingatkan', 'Pengingat Ujian', 'listeningWaves', {
    bodyScaleX: 1.0,
    bodyScaleY: 1.0,
    crownLiftY: -1,
    eyeScaleX: 1.1,
    eyeScaleY: 1.1,
    sparkleOp: 0.85,
    browLiftL: -5.5,
    browLiftR: -5.5,
    browArch: 8.0,
    mouthWidth: 0.9,
    mouthSmile: 0.68,
    mouthOpen: 0.14,
    innerBubblesOp: 0.6,
    floatAmp: 6.4,
    floatSpeed: 2.6,
    rippleAmp: 2.1,
    defaultGazeY: -0.1,
  }),

  mengetik: makePose('mengetik', 'Chat AI', 'thinkingBubbles', {
    bodyScaleX: 0.98,
    bodyScaleY: 1.0,
    crownShiftX: 4,
    browLiftL: -1,
    browLiftR: -3.5,
    browArch: 6.0,
    mouthWidth: 0.88,
    mouthSmile: 0.65,
    mouthOpen: 0.1,
    innerBubblesOp: 0.5,
    floatAmp: 4.8,
    floatSpeed: 2.1,
    rippleAmp: 1.5,
    defaultGazeX: 0.25,
    defaultGazeY: 0.16,
  }),

  diam: makePose('diam', 'Diam Tenang', 'idleRipples', {
    bodyScaleX: 1.0,
    bodyScaleY: 1.0,
    mouthWidth: 0.88,
    mouthSmile: 0.72,
    mouthOpen: 0.0,
    aquaBlushOp: 0.68,
    roseBlushOp: 0.0,
    innerBubblesOp: 0.32,
    floatAmp: 3.6,
    floatSpeed: 1.45,
    rippleAmp: 0.9,
  }),
};

export function resolveParametricStateId(input: {
  pose?: AikoPose;
  mood?: AikoMood;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
}): AikoRigStateId {
  if (input.isListening) return 'listening';
  if (input.isThinking) return 'catatan';
  if (input.isSpeaking) return 'speaking';

  if (input.mood === 'love') return 'love';
  if (input.mood === 'giggle') return 'giggle';
  if (input.mood === 'dizzy') return 'dizzy';
  if (input.mood === 'surprised') return 'surprised';

  if (input.pose && input.pose in PARAMETRIC_POSES) {
    return input.pose as AikoRigStateId;
  }

  switch (input.mood) {
    case 'sparkle':
      return 'semangat';
    case 'sad':
      return 'sedih';
    case 'sleep':
      return 'tidur';
    default:
      return 'senang';
  }
}

/**
 * Live interpolated numeric parameters — zero discrete jumps between ANY two expressions!
 */
export interface LiveParametricValues {
  bodyScaleX: number;
  bodyScaleY: number;
  bottomSpread: number;
  crownShiftX: number;
  crownLiftY: number;
  bodyBaseY: number;
  eyeScaleX: number;
  eyeScaleY: number;
  upperLid: number;
  upperLidAngle: number;
  lowerLidSmile: number;
  winkLeft: number;
  sparkleOp: number;
  loveHeartOp: number;
  dizzySwirlOp: number;
  sadTearOp: number;
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;
  browTiltR: number;
  browArch: number;
  mouthWidth: number;
  mouthSmile: number;
  mouthOpen: number;
  mouthYOffset: number;
  aquaBlushOp: number;
  roseBlushOp: number;
  innerBubblesOp: number;
}

const NUMERIC_KEYS: (keyof LiveParametricValues)[] = [
  'bodyScaleX', 'bodyScaleY', 'bottomSpread', 'crownShiftX', 'crownLiftY', 'bodyBaseY',
  'eyeScaleX', 'eyeScaleY', 'upperLid', 'upperLidAngle', 'lowerLidSmile', 'winkLeft',
  'sparkleOp', 'loveHeartOp', 'dizzySwirlOp', 'sadTearOp',
  'browLiftL', 'browLiftR', 'browTiltL', 'browTiltR', 'browArch',
  'mouthWidth', 'mouthSmile', 'mouthOpen', 'mouthYOffset',
  'aquaBlushOp', 'roseBlushOp', 'innerBubblesOp',
];

export function cloneParametricValues(target: ParametricPoseTarget): LiveParametricValues {
  const out = {} as LiveParametricValues;
  for (const k of NUMERIC_KEYS) {
    out[k] = target[k];
  }
  return out;
}

/**
 * Critically smooth exponential blend (frame-rate independent!) between current
 * rig state and target expression pose. Zero hard cuts, works identically at 60Hz & 120Hz.
 */
export function applyDeadlineAnnoyance(
  base: ParametricPoseTarget,
  annoyanceLevel?: number
): ParametricPoseTarget {
  const a = Math.max(0, Math.min(1, annoyanceLevel ?? 0));
  if (a <= 0.01) return base;

  // Progressively escalates facial annoyance as deadline nears (0.18 mild -> 0.52 firm -> 0.85+ furious)
  const browLift = 0.6 + a * 5.2;
  const browTilt = -(2.4 + a * 10.2);
  const browArch = Math.max(0.25, 3.2 - a * 2.95);
  const upperLid = 0.12 + a * 0.36;
  const upperLidAngle = 7 + a * 16;
  const mouthSmile = -(0.04 + a * 0.82);
  const mouthOpen = a > 0.6 ? ((a - 0.6) / 0.4) * 0.24 : 0;
  const roseBlushOp = a > 0.3 ? Math.min(0.68, ((a - 0.3) / 0.7) * 0.68) : base.roseBlushOp;

  return {
    ...base,
    bodyScaleX: Math.max(base.bodyScaleX, 1.0 + a * 0.04),
    bodyScaleY: Math.min(base.bodyScaleY, 1.0 - a * 0.03),
    upperLid,
    upperLidAngle,
    browLiftL: browLift,
    browLiftR: browLift,
    browTiltL: browTilt,
    browTiltR: browTilt,
    browArch,
    mouthWidth: 0.82 - a * 0.08,
    mouthSmile,
    mouthOpen,
    mouthYOffset: 2 + a * 1.5,
    roseBlushOp,
    aquaBlushOp: Math.max(0.15, base.aquaBlushOp * (1 - a * 0.55)),
  };
}

export function approachParametricValues(
  cur: LiveParametricValues,
  target: ParametricPoseTarget,
  dt: number,
  speed = 11.5
): void {
  const alpha = 1 - Math.exp(-speed * dt);
  for (const k of NUMERIC_KEYS) {
    cur[k] += (target[k] - cur[k]) * alpha;
  }
}

const BODY_CX = 119;
const BODY_CY = 122;

/**
 * Builds the continuous 6-segment liquid water-droplet SVG path with:
 * - continuous body scale X/Y & bottom-belly gravity spread
 * - elastic secondary crown-tip whip (`crownLagX`, `crownLagY`) — the upper water tip drags smoothly behind motion!
 * - harmonic traveling surface-tension waves
 * - interactive elastic pull (`dragX`, `dragY`) & jelly squish (`squish`)
 */
export function buildParametricDropletPath(opts: {
  bodyScaleX: number;
  bodyScaleY: number;
  bottomSpread: number;
  crownShiftX: number;
  crownLiftY: number;
  crownLagX: number;
  crownLagY: number;
  ripplePhase: number;
  rippleAmp: number;
  squish: number;
  dragX?: number;
  dragY?: number;
  basePoints?: readonly number[];
}): string {
  const base = opts.basePoints ?? WATER_BODY_MORPHS.neutral;
  const out = new Array<number>(base.length);
  const dxPull = opts.dragX || 0;
  const dyPull = opts.dragY || 0;

  for (let i = 0; i < base.length; i += 2) {
    const bx = base[i] - BODY_CX;
    const by = base[i + 1] - BODY_CY;

    // Normalized vertical height weight (0 at bottom .. 1 at top crown tip)
    const topWeight = Math.max(0, Math.min(1, (82 - by) / 165));
    const botWeight = Math.max(0, Math.min(1, (by + 20) / 100));

    // Plump-only squash (never elongate vertically or narrow horizontally!)
    const safeSquish = Math.max(0, opts.squish);
    const safeScaleX = Math.max(0.98, opts.bodyScaleX);
    const safeScaleY = Math.min(1.01, opts.bodyScaleY);
    const sqX = 1 + safeSquish * 0.32;
    const sqY = 1 - safeSquish * 0.24;

    let x = bx * safeScaleX * sqX * (1 + botWeight * opts.bottomSpread);
    let y = by * safeScaleY * sqY + safeSquish * 12;

    // Secondary soft-body crown whip (horizontal sway only; clamp upward pull so crown never elongates!)
    const whipCurve = topWeight * topWeight;
    x += (opts.crownShiftX + opts.crownLagX) * whipCurve;
    y += Math.max(-2, opts.crownLiftY + opts.crownLagY) * whipCurve;

    // Interactive rubbery water-drop pull when grabbed
    x += dxPull * (0.35 + whipCurve * 0.65);
    y += dyPull * (0.35 + whipCurve * 0.65);

    // Organic traveling harmonic surface-tension wave around perimeter
    if (opts.rippleAmp > 0.001) {
      const ang = Math.atan2(by, bx);
      const wave =
        Math.sin(ang * 2 + opts.ripplePhase) * opts.rippleAmp * 0.62 +
        Math.cos(ang * 3 - opts.ripplePhase * 1.4) * opts.rippleAmp * 0.38;
      const dist = Math.hypot(bx, by) || 1;
      x += (bx / dist) * wave;
      y += (by / dist) * wave;
    }

    out[i] = BODY_CX + x;
    out[i + 1] = BODY_CY + y;
  }

  out[out.length - 2] = out[0];
  out[out.length - 1] = out[1];
  return controlPointsToPath(out);
}

/**
 * Generates smooth parametric quadratic-Bézier eyebrow paths from continuous lift/tilt/arch values.
 */
export function buildParametricBrows(p: {
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;
  browTiltR: number;
  browArch: number;
}): { left: string; right: string } {
  const f = (n: number) => n.toFixed(1);

  // Left brow centered around x=81, y=94
  const lx1 = 72;
  const ly1 = 96 + p.browLiftL + p.browTiltL * 0.55;
  const lx2 = 89;
  const ly2 = 94 + p.browLiftL - p.browTiltL * 0.55;
  const lcx = 80.5;
  const lcy = (ly1 + ly2) * 0.5 - p.browArch;

  // Right brow centered around x=162, y=94 (mirrored tilt semantics)
  const rx1 = 154;
  const ry1 = 94 + p.browLiftR - p.browTiltR * 0.55;
  const rx2 = 171;
  const ry2 = 96 + p.browLiftR + p.browTiltR * 0.55;
  const rcx = 162.5;
  const rcy = (ry1 + ry2) * 0.5 - p.browArch;

  return {
    left: `M${f(lx1)},${f(ly1)} Q${f(lcx)},${f(lcy)} ${f(lx2)},${f(ly2)}`,
    right: `M${f(rx1)},${f(ry1)} Q${f(rcx)},${f(rcy)} ${f(rx2)},${f(ry2)}`,
  };
}

export interface ParametricMouthPaths {
  strokePath: string;
  fillPath: string;
  tonguePath: string;
  fillOpacity: number;
  strokeOpacity: number;
}

/**
 * Builds a single continuous parametric mouth (seamlessly morphing from closed smile/pout
 * to soft O to wide open laugh and multi-vowel lip-sync — ZERO discrete swaps!).
 */
export function buildParametricMouth(p: {
  mouthWidth: number;
  mouthSmile: number;
  mouthOpen: number;
  mouthYOffset: number;
}): ParametricMouthPaths {
  const f = (n: number) => n.toFixed(1);
  const cx = 120;
  const cy = 138 + p.mouthYOffset;
  const halfW = 5.5 + p.mouthWidth * 13.5; // 10..22px half width
  const smileBend = p.mouthSmile * 13.5;   // -13.5..+13.5
  const openH = Math.max(0, p.mouthOpen) * 19.5;

  const xL = cx - halfW;
  const xR = cx + halfW;
  const cornerY = cy - smileBend * 0.24;

  // Smooth closed curve (visible when mouthOpen is small)
  const midClosedY = cy + smileBend * 0.72;
  const strokePath = `M${f(xL)},${f(cornerY)} Q${f(cx)},${f(midClosedY)} ${f(xR)},${f(cornerY)}`;

  // Smooth open cavity (upper lip curves subtly, lower lip drops continuously with openH)
  const upperMidY = cornerY + Math.max(-2.5, smileBend * 0.14) - openH * 0.14;
  const lowerMidY = cornerY + Math.max(2, smileBend * 0.28) + openH * 1.12;
  const fillPath = `M${f(xL)},${f(cornerY)} Q${f(cx)},${f(upperMidY)} ${f(xR)},${f(cornerY)} Q${f(cx)},${f(lowerMidY)} ${f(xL)},${f(cornerY)} Z`;

  // Soft aqua-tinted tongue highlight inside open mouth
  const tw = halfW * 0.56;
  const tyBase = lowerMidY - openH * 0.34;
  const tonguePath = `M${f(cx - tw)},${f(tyBase)} Q${f(cx)},${f(tyBase - openH * 0.24)} ${f(cx + tw)},${f(tyBase)} Q${f(cx)},${f(lowerMidY - 0.6)} ${f(cx - tw)},${f(tyBase)} Z`;

  const fillOpacity = Math.max(0, Math.min(1, (p.mouthOpen - 0.08) / 0.22));
  const strokeOpacity = Math.max(0, Math.min(1, 1 - (p.mouthOpen - 0.14) / 0.2));

  return {
    strokePath,
    fillPath,
    tonguePath,
    fillOpacity,
    strokeOpacity,
  };
}

/**
 * Multi-vowel continuous procedural lip-sync envelope (smoothly blends A / E / O / M
 * mouth width, jaw openness, and smile without discrete steps).
 */
export function computeContinuousLipSync(t: number): {
  openDelta: number;
  widthMult: number;
  smileDelta: number;
} {
  const syllable =
    0.50 +
    0.34 * Math.sin(t * 10.2) +
    0.22 * Math.sin(t * 16.4 + 1.3) +
    0.12 * Math.cos(t * 6.5 + 0.4);
  const pauseGate = Math.sin(t * 2.5) > -0.76 ? 1 : 0.06;
  const open = Math.max(0.0, Math.min(0.98, syllable * pauseGate));

  // Vivid vowel shaping: smoothly sweeps from rounded 'O/U' (0.44) to wide 'A/E' (1.22)
  const vowelWave = Math.sin(t * 5.8 + 0.7);
  const widthMult = 0.44 + (vowelWave + 1) * 0.39;
  const smileDelta = vowelWave * 0.24;

  return {
    openDelta: open,
    widthMult,
    smileDelta,
  };
}
