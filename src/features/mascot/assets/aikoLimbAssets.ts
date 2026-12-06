import type { AikoRigStateId } from './aikoParametricRig';
import type { AikoActionClipId } from './aikoActionClips';

/**
 * Liquid-Fused Nub Arms & Stubby Legs (2-Pass Seamless Fusion Design):
 * - Smooth chubby curved liquid nub arms melting seamlessly into Aiko's body via 2-pass
 *   (unified back cerulean outline + stroke-free front fill -> ZERO shoulder seam!).
 * - Akimbo hands-on-hips C-shaped bent arm swap + bent L-shaped stomping leg swap for `fokus`.
 * - Stubby rounded liquid legs tucked cleanly behind Aiko's curved lower belly rim.
 */

/** Left smooth curved liquid nub arm (flared shoulder fillet melting into left body contour) */
export const DEW_MITTEN_LEFT_PATH =
  'M8,-15 C-1,-11 -11,-9 -21,-8.5 C-29,-8 -34,-4.5 -34,1 C-34,7.5 -27.5,11 -19.5,11 C-11,11 -1,10 8,11 C13,6 13,-9 8,-15 Z';

/** Right smooth curved liquid nub arm (exact mirror of left; extends along +X to +34) */
export const DEW_MITTEN_RIGHT_PATH =
  'M-8,-15 C1,-11 11,-9 21,-8.5 C29,-8 34,-4.5 34,1 C34,7.5 27.5,11 19.5,11 C11,11 1,10 -8,11 C-13,6 -13,-9 -8,-15 Z';

/** Left akimbo hands-on-hips C-shaped bent liquid arm (Pose 2 Center — mirror of right) */
export const DEW_AKIMBO_LEFT_PATH =
  'M4,-8 C-8,-6 -18,-3 -24,0 C-32,6 -35,14 -33,20 C-30,29 -22,38 -12,40 C-5,41 2,38 4,33 C6,28 -4,25 -12,20 C-15,16 -12,11 4,10 Z';

/** Right akimbo hands-on-hips C-shaped bent liquid arm (Pose 2 Center) */
export const DEW_AKIMBO_RIGHT_PATH =
  'M-4,-8 C8,-6 18,-3 24,0 C32,6 35,14 33,20 C30,29 22,38 12,40 C5,41 -2,38 -4,33 C-6,28 4,25 12,20 C15,16 12,11 -4,10 Z';

/** Alias kept for backwards test compatibility */
export const DEW_FIST_PATH = DEW_AKIMBO_RIGHT_PATH;

/** Stubby rounded liquid leg (pivot 0,0 tucked behind body bottom; hangs down to y=+32) */
export const DEW_FOOT_PATH =
  'M0,-4 C8,-4 15,3 15,11 C15,21 9.5,32 2.5,32 C-4.5,32 -12.5,23 -12.5,14 C-12.5,6 -8,-4 0,-4 Z';

/** Right stubby rounded liquid leg (exact mirror of left) */
export const DEW_FOOT_RIGHT_PATH =
  'M0,-4 C-8,-4 -15,3 -15,11 C-15,21 -9.5,32 -2.5,32 C4.5,32 12.5,23 12.5,14 C12.5,6 8,-4 0,-4 Z';

/** Plump 3/4 front-facing stomping right leg (foreshortened forward knee + broad rounded front sole) */
export const DEW_FOOT_STOMP_PATH =
  'M-11,-12 C-6,-17 6,-17 12,-11 C16,-5 16,6 16,15 C16,22 9,27 1,27 C-7,27 -13,22 -13,15 C-13,6 -14,-6 -11,-12 Z';

export interface LimbTransform {
  x: number;
  y: number;
  rotDeg: number;
  scale: number;
  opacity: number;
}

export interface FloatingLimbsPose {
  handL: LimbTransform;
  handR: LimbTransform;
  footL: LimbTransform;
  footR: LimbTransform;
  /** When true, arms swap to akimbo hands-on-hips (Pose 2 Center) */
  clenched: boolean;
  /** When true, right leg swaps to bent L-shaped stomping knee (Pose 2 Center) */
  stompRight: boolean;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const easeOutBack = (u: number, sBack = 1.65) => {
  const c = clamp(u, 0, 1) - 1;
  return 1 + (sBack + 1) * c * c * c + sBack * c * c;
};

// Body-local attachment anchors tucked seamlessly inside Aiko's silhouette
const HAND_L_ROOT = { x: 54, y: 132 };
const HAND_R_ROOT = { x: 186, y: 132 };
const FOOT_L_ROOT = { x: 96, y: 191 };
const FOOT_R_ROOT = { x: 144, y: 191 };

export function createInitialLimbsPose(): FloatingLimbsPose {
  return {
    handL: { x: HAND_L_ROOT.x, y: HAND_L_ROOT.y, rotDeg: -58, scale: 1, opacity: 1 },
    handR: { x: HAND_R_ROOT.x, y: HAND_R_ROOT.y, rotDeg: -38, scale: 1, opacity: 1 },
    footL: { x: FOOT_L_ROOT.x, y: FOOT_L_ROOT.y, rotDeg: 4, scale: 1, opacity: 1 },
    footR: { x: FOOT_R_ROOT.x, y: FOOT_R_ROOT.y, rotDeg: -4, scale: 1, opacity: 1 },
    clenched: false,
    stompRight: false,
  };
}

/**
 * Smooth frame-rate independent exponential spring blend between live & target limb transforms.
 */
export function approachFloatingLimbs(
  cur: FloatingLimbsPose,
  target: FloatingLimbsPose,
  dt: number,
  speed = 15
): void {
  const alpha = 1 - Math.exp(-speed * dt);
  const blendOne = (c: LimbTransform, t: LimbTransform) => {
    c.x += (t.x - c.x) * alpha;
    c.y += (t.y - c.y) * alpha;
    c.rotDeg += (t.rotDeg - c.rotDeg) * alpha;
    c.scale += (t.scale - c.scale) * alpha;
    c.opacity += (t.opacity - c.opacity) * alpha;
  };
  blendOne(cur.handL, target.handL);
  blendOne(cur.handR, target.handR);
  blendOne(cur.footL, target.footL);
  blendOne(cur.footR, target.footR);
  cur.clenched = target.clenched;
  cur.stompRight = target.stompRight;
}

/**
 * Computes body-local seamless liquid-fused arm & leg poses across all 16 mascot states,
 * deadline annoyance intensity (`fokus`), action clips, and welcome `greet` morph.
 */
export function computeTargetFloatingLimbs(opts: {
  stateId: AikoRigStateId;
  t: number;
  annoyanceLevel?: number;
  bodyX: number;
  bodyY: number;
  tiltDeg: number;
  squish: number;
  activeClip: AikoActionClipId | null;
  greetActive: boolean;
  greetElapsed: number;
}): FloatingLimbsPose {
  const {
    stateId,
    t,
    annoyanceLevel = 0,
    squish,
    activeClip,
    greetActive,
    greetElapsed,
  } = opts;

  const a = clamp(annoyanceLevel, 0, 1);
  const sqOut = Math.max(0, squish) * 14;
  const sqDown = Math.max(0, squish) * 8;
  const hxL = HAND_L_ROOT.x - sqOut;
  const hxR = HAND_R_ROOT.x + sqOut;
  const hy = HAND_L_ROOT.y + sqDown;
  const fyL = FOOT_L_ROOT.y + sqDown * 0.25;
  const fyR = FOOT_R_ROOT.y + sqDown * 0.25;

  let clenched = false;
  let stompRight = false;

  // Pose 1 Left (Senang): left arm relaxed down-left, right arm waving cheerfully up-right
  let handL: LimbTransform = {
    x: hxL,
    y: hy,
    rotDeg: -58 + Math.sin(t * 2.1) * 5,
    scale: 1,
    opacity: 1,
  };
  let handR: LimbTransform = {
    x: hxR,
    y: hy,
    rotDeg: -40 + Math.sin(t * 3.8) * 12,
    scale: 1,
    opacity: 1,
  };
  let footL: LimbTransform = {
    x: FOOT_L_ROOT.x,
    y: fyL,
    rotDeg: 4 + Math.sin(t * 2.1) * 2,
    scale: 1,
    opacity: 1,
  };
  let footR: LimbTransform = {
    x: FOOT_R_ROOT.x,
    y: fyR,
    rotDeg: -4 - Math.sin(t * 2.1) * 3,
    scale: 1,
    opacity: 1,
  };

  if (stateId === 'fokus' || stateId === 'mengingatkan') {
    // Pose 2 Center: Both arms akimbo on hips + punchy FORWARD stomping right leg!
    clenched = true;
    stompRight = stateId === 'fokus';
    const cycleT = t % 5.6;
    const isAngryBeat = stateId === 'mengingatkan' || cycleT < 1.85;
    const huff = isAngryBeat ? Math.sin(t * (12 + a * 6)) * (3 + a * 4) : 0;
    // Asymmetric forward stomp wave: lift forward-up (wave > 0), then slam straight down in front (wave < 0)
    const stompPhase = isAngryBeat ? Math.sin(t * (8.5 + a * 4.5)) : 0;
    const stompLift = Math.max(0, stompPhase);
    const stompSlam = Math.max(0, -stompPhase);

    handL = {
      x: hxL + 3,
      y: hy - 8,
      rotDeg: -huff,
      scale: 1,
      opacity: 1,
    };
    handR = {
      x: hxR - 3,
      y: hy - 8,
      rotDeg: huff,
      scale: 1,
      opacity: 1,
    };
    footL = {
      x: FOOT_L_ROOT.x,
      y: fyL,
      rotDeg: 4,
      scale: 1,
      opacity: 1,
    };
    footR = {
      x: FOOT_R_ROOT.x + (isAngryBeat ? 3 : 0),
      y: fyR - stompLift * (12 + a * 4) + stompSlam * (6 + a * 3),
      rotDeg: stompLift * 8 - stompSlam * 2,
      scale: 1 + (isAngryBeat ? 0.14 + stompLift * 0.08 + stompSlam * 0.1 : 0),
      opacity: 1,
    };
  } else if (stateId === 'merayakan' || stateId === 'semangat' || stateId === 'giggle') {
    // Pose 3 Right: Both curved liquid arms raised high cheering + hopping stubby legs!
    const cheer = Math.sin(t * 5.0);
    handL = {
      x: hxL,
      y: hy - 4,
      rotDeg: 48 + cheer * 14,
      scale: 1.02,
      opacity: 1,
    };
    handR = {
      x: hxR,
      y: hy - 4,
      rotDeg: -48 - cheer * 14,
      scale: 1.02,
      opacity: 1,
    };
    footL = {
      x: FOOT_L_ROOT.x,
      y: fyL,
      rotDeg: 8 + Math.abs(cheer) * 6,
      scale: 1,
      opacity: 1,
    };
    footR = {
      x: FOOT_R_ROOT.x,
      y: fyR,
      rotDeg: -8 - Math.abs(cheer) * 6,
      scale: 1,
      opacity: 1,
    };
  } else if (stateId === 'sedih') {
    handL = { x: hxL, y: hy + 4, rotDeg: -72, scale: 0.96, opacity: 1 };
    handR = { x: hxR, y: hy + 4, rotDeg: 72, scale: 0.96, opacity: 1 };
    footL = { x: FOOT_L_ROOT.x + 4, y: fyL, rotDeg: -8, scale: 0.98, opacity: 1 };
    footR = { x: FOOT_R_ROOT.x - 4, y: fyR, rotDeg: 8, scale: 0.98, opacity: 1 };
  } else if (stateId === 'tidur') {
    // Body-only sleep: retract arms & legs completely so Aiko drops down as a cozy sleeping teardrop blob
    handL = { x: hxL + 16, y: hy + 10, rotDeg: -70, scale: 0.01, opacity: 0 };
    handR = { x: hxR - 16, y: hy + 10, rotDeg: 70, scale: 0.01, opacity: 0 };
    footL = { x: FOOT_L_ROOT.x, y: fyL - 16, rotDeg: 0, scale: 0.01, opacity: 0 };
    footR = { x: FOOT_R_ROOT.x, y: fyR - 16, rotDeg: 0, scale: 0.01, opacity: 0 };
  } else if (stateId === 'catatan') {
    handL = { x: hxL, y: hy, rotDeg: 18 + Math.sin(t * 2.0) * 5, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy, rotDeg: 58 + Math.sin(t * 2.0) * 4, scale: 1, opacity: 1 };
  } else if (stateId === 'mengetik') {
    const tap = Math.sin(t * 10);
    handL = { x: hxL, y: hy + 2, rotDeg: -22 + tap * 10, scale: 0.98, opacity: 1 };
    handR = { x: hxR, y: hy + 2, rotDeg: 22 - tap * 10, scale: 0.98, opacity: 1 };
  } else if (stateId === 'surprised') {
    const pulse = Math.sin(t * 4.4);
    handL = { x: hxL, y: hy - 2, rotDeg: 44 + pulse * 8, scale: 1.02, opacity: 1 };
    handR = { x: hxR, y: hy - 2, rotDeg: -44 - pulse * 8, scale: 1.02, opacity: 1 };
    footL = { x: FOOT_L_ROOT.x, y: fyL, rotDeg: 10, scale: 1, opacity: 1 };
    footR = { x: FOOT_R_ROOT.x, y: fyR, rotDeg: -10, scale: 1, opacity: 1 };
  } else if (stateId === 'love') {
    const sway = Math.sin(t * 2.4);
    handL = { x: hxL, y: hy - 2, rotDeg: 34 + sway * 6, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy - 2, rotDeg: -34 - sway * 6, scale: 1, opacity: 1 };
  } else if (stateId === 'dizzy') {
    const w = Math.sin(t * 3.8);
    handL = { x: hxL, y: hy, rotDeg: w * 28, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy, rotDeg: w * 28, scale: 1, opacity: 1 };
  } else if (stateId === 'listening') {
    const p = Math.abs(Math.sin(t * 3.0));
    handL = { x: hxL, y: hy, rotDeg: -38 + p * 8, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy, rotDeg: -28 - p * 10, scale: 1, opacity: 1 };
  } else if (stateId === 'speaking') {
    const talk = Math.sin(t * 5.2);
    handL = { x: hxL, y: hy, rotDeg: -14 + talk * 20, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy, rotDeg: 14 - talk * 20, scale: 1, opacity: 1 };
  } else if (stateId === 'menyapa') {
    handL = { x: hxL, y: hy, rotDeg: -58, scale: 1, opacity: 1 };
    handR = { x: hxR, y: hy, rotDeg: -44 + Math.sin(t * 6.4) * 18, scale: 1.02, opacity: 1 };
  } else if (stateId === 'diam') {
    // Calm idle: both seamless liquid arms resting gently downward with subtle breathing drift
    const sway = Math.sin(t * 1.5);
    handL = { x: hxL, y: hy + 2, rotDeg: -60 + sway * 3.5, scale: 0.98, opacity: 1 };
    handR = { x: hxR, y: hy + 2, rotDeg: 60 - sway * 3.5, scale: 0.98, opacity: 1 };
    footL = { x: FOOT_L_ROOT.x, y: fyL, rotDeg: 2 + sway * 1.5, scale: 1, opacity: 1 };
    footR = { x: FOOT_R_ROOT.x, y: fyR, rotDeg: -2 - sway * 1.5, scale: 1, opacity: 1 };
  }

  // Action clip overrides
  if (activeClip === 'waveHello') {
    clenched = false;
    stompRight = false;
    handR = { x: hxR, y: hy, rotDeg: -44 + Math.sin(t * 14) * 20, scale: 1.03, opacity: 1 };
  } else if (activeClip === 'jumpSplash' || activeClip === 'doubleCelebrate') {
    clenched = false;
    stompRight = false;
    handL = { x: hxL, y: hy - 4, rotDeg: 54, scale: 1.03, opacity: 1 };
    handR = { x: hxR, y: hy - 4, rotDeg: -54, scale: 1.03, opacity: 1 };
  }

  // Welcome `greet` entrance choreography
  if (greetActive) {
    if (greetElapsed < 1.50) {
      return {
        handL: { ...handL, scale: 0.01, opacity: 0 },
        handR: { ...handR, scale: 0.01, opacity: 0 },
        footL: { ...footL, scale: 0.01, opacity: 0 },
        footR: { ...footR, scale: 0.01, opacity: 0 },
        clenched: false,
        stompRight: false,
      };
    }
    if (greetElapsed < 1.88) {
      const u = (greetElapsed - 1.50) / 0.38;
      const sc = Math.max(0.01, easeOutBack(u, 1.5));
      const op = clamp(u * 2.5, 0, 1);
      return {
        handL: { ...handL, scale: sc, opacity: op },
        handR: { ...handR, scale: sc, opacity: op },
        footL: { ...footL, scale: sc, opacity: op },
        footR: { ...footR, scale: sc, opacity: op },
        clenched: false,
        stompRight: false,
      };
    }
    if (greetElapsed < 2.67) {
      const waveU = (greetElapsed - 1.88) / 0.79;
      handR = {
        ...handR,
        rotDeg: -44 + Math.sin(waveU * Math.PI * 6) * 20,
      };
    }
  }

  return { handL, handR, footL, footR, clenched, stompRight };
}

