/**
 * Choreographed Multi-Beat Action Clips implementing the 12 Principles of Animation
 * (Anticipation, Squash & Stretch, Arcs, Follow-Through, Overlapping Secondary Action,
 * Slow-In / Slow-Out custom cubic-Bézier easing).
 *
 * Each clip outputs additive motion deltas sampled smoothly at any elapsed time `u` (0..1)
 * so transitions in and out are 100% seamless with zero snapping!
 */

export type AikoActionClipId =
  | 'jumpSplash'
  | 'waveHello'
  | 'doubleCelebrate'
  | 'pokeJelly'
  | 'petPurr'
  | 'giggleShimmy';

export interface ActionClipSample {
  /** Vertical offset in viewBox units (negative = upward leap) */
  y: number;
  /** Horizontal arc offset */
  x: number;
  /** Rotational lean in degrees */
  tiltDeg: number;
  /** Volume-preserving squash (+ squash, - stretch) */
  squish: number;
  /** Secondary crown-tip whip impulse */
  crownWhipX: number;
  crownWhipY: number;
  /** Secondary face vertical lag (inertia behind body!) */
  faceLagY: number;
  /** Optional playful wink override (0..1) */
  winkLeft: number;
  /** Optional joyful mouth open boost (0..1) */
  mouthBoost: number;
  /** Optional radial water splash burst trigger (0..1) */
  splashBurst: number;
}

export interface ActionClipDef {
  id: AikoActionClipId;
  label: string;
  durationSec: number;
  sample: (u: number) => ActionClipSample;
}

const ZERO_SAMPLE: ActionClipSample = {
  y: 0,
  x: 0,
  tiltDeg: 0,
  squish: 0,
  crownWhipX: 0,
  crownWhipY: 0,
  faceLagY: 0,
  winkLeft: 0,
  mouthBoost: 0,
  splashBurst: 0,
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);
const easeInQuad = (t: number) => t * t;
const bell = (a: number, b: number, x: number) => {
  if (x <= a || x >= b) return 0;
  const u = (x - a) / (b - a);
  return Math.sin(u * Math.PI);
};

export const AIKO_ACTION_CLIPS: Record<AikoActionClipId, ActionClipDef> = {
  /**
   * 1. Classic Duolingo Anticipation -> Stretch Launch -> Hang-Time -> Landing Jelly Settle!
   */
  jumpSplash: {
    id: 'jumpSplash',
    label: 'Lompat & Percik',
    durationSec: 0.98,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      // Beat 1 (0..0.18): Anticipation crouch & squash down
      if (u < 0.18) {
        const p = smoothstep(0, 0.18, u);
        return {
          ...ZERO_SAMPLE,
          y: p * 12,
          squish: p * 0.34,
          crownWhipY: p * 7,
          faceLagY: -p * 3.5,
        };
      }
      // Beat 2 (0.18..0.60): Parabolic stretch jump arc + apex hang + splash burst
      if (u < 0.60) {
        const p = (u - 0.18) / 0.42;
        const arc = Math.sin(p * Math.PI); // 0 -> 1 -> 0 smooth gravity arc
        const stretch = p < 0.5 ? -0.26 * Math.sin(p * 2 * Math.PI) : -0.14 * Math.sin((p - 0.5) * 2 * Math.PI);
        const splash = Math.max(0, 1 - p * 1.35);
        return {
          ...ZERO_SAMPLE,
          y: 12 * (1 - p) - arc * 38,
          tiltDeg: Math.sin(p * Math.PI) * -9,
          squish: stretch,
          crownWhipX: Math.sin(p * Math.PI) * 10,
          crownWhipY: -arc * 10,
          faceLagY: (0.5 - p) * -9, // face lags downward going up, upward coming down!
          mouthBoost: arc * 0.65,
          splashBurst: splash,
        };
      }
      // Beat 3 (0.60..1.0): Juicy landing squash + 2.5-cycle damped jelly wobble!
      const p = (u - 0.60) / 0.40;
      const damp = Math.exp(-p * 4.4);
      const jelly = Math.sin(p * Math.PI * 3.2) * damp;
      return {
        ...ZERO_SAMPLE,
        y: Math.max(0, jelly) * 9,
        tiltDeg: Math.sin(p * Math.PI * 2) * damp * 5,
        squish: jelly * 0.36,
        crownWhipX: -Math.cos(p * Math.PI * 2.5) * damp * 7,
        crownWhipY: jelly * 8,
        faceLagY: -jelly * 5,
        splashBurst: Math.max(0, (0.28 - p) * 2.2),
      };
    },
  },

  /**
   * 2. Cheerful Double-Bounce Celebration with rhythmic side shimmy & fountain splash!
   */
  doubleCelebrate: {
    id: 'doubleCelebrate',
    label: 'Selebrasi 2×',
    durationSec: 1.45,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      const bounce1 = bell(0.08, 0.46, u);
      const bounce2 = bell(0.46, 0.84, u);
      const anti = bell(0, 0.12, u);
      const settle = u > 0.80 ? Math.sin(((u - 0.80) / 0.20) * Math.PI * 2.5) * Math.exp(-((u - 0.80) / 0.20) * 3.5) : 0;

      const y = anti * 10 - bounce1 * 32 - bounce2 * 36 + settle * 6;
      const tilt = bounce1 * -11 + bounce2 * 11 + settle * 4;
      const squish = anti * 0.28 - bounce1 * 0.18 - bounce2 * 0.2 + bell(0.42, 0.52, u) * 0.34 + settle * 0.24;

      return {
        ...ZERO_SAMPLE,
        x: bounce1 * -7 + bounce2 * 7,
        y,
        tiltDeg: tilt,
        squish,
        crownWhipX: -tilt * 0.85,
        crownWhipY: squish * 14,
        faceLagY: -squish * 8,
        mouthBoost: Math.max(bounce1, bounce2) * 0.85,
        splashBurst: Math.max(bell(0.12, 0.48, u), bell(0.48, 0.88, u)),
      };
    },
  },

  /**
   * 3. Friendly Greeting Tilt + Playful Left Wink + Crown Whip!
   */
  waveHello: {
    id: 'waveHello',
    label: 'Sapa & Kedip',
    durationSec: 1.25,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      const lean = Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 2.1);
      const lift = bell(0.1, 0.82, u);
      const wink = smoothstep(0.18, 0.28, u) * (1 - smoothstep(0.68, 0.82, u));
      return {
        ...ZERO_SAMPLE,
        x: lean * 9,
        y: -lift * 11,
        tiltDeg: lean * 12,
        squish: -lift * 0.08 + bell(0.75, 0.98, u) * 0.12,
        crownWhipX: -lean * 11,
        crownWhipY: -lift * 4,
        faceLagY: lift * 2.5,
        winkLeft: wink,
        mouthBoost: lift * 0.35,
        splashBurst: bell(0.14, 0.45, u) * 0.55,
      };
    },
  },

  /**
   * 4. Elastic Lotus-Leaf Water-Drop Poke Jelly Wobble!
   */
  pokeJelly: {
    id: 'pokeJelly',
    label: 'Cubitan Kenyal',
    durationSec: 0.78,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      const damp = Math.exp(-u * 4.6);
      const osc = Math.cos(u * Math.PI * 5.2) * damp;
      const tiltOsc = Math.sin(u * Math.PI * 4.2) * damp;
      return {
        ...ZERO_SAMPLE,
        y: Math.max(0, osc) * 9,
        tiltDeg: tiltOsc * 9,
        squish: osc * 0.42,
        crownWhipX: -tiltOsc * 12,
        crownWhipY: osc * 11,
        faceLagY: -osc * 6.5,
        mouthBoost: Math.abs(osc) * 0.42,
        splashBurst: Math.max(0, 1 - u * 2.2) * 0.9,
      };
    },
  },

  /**
   * 5. Blissful Petting Purr-Squish with cozy melt & buoyant heart pulse!
   */
  petPurr: {
    id: 'petPurr',
    label: 'Elus (Purr)',
    durationSec: 1.35,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      const env = bell(0, 1, u);
      const purr = Math.sin(u * Math.PI * 6) * env;
      return {
        ...ZERO_SAMPLE,
        y: env * 8 + purr * 2,
        tiltDeg: Math.sin(u * Math.PI * 2) * env * 7,
        squish: env * 0.22 + purr * 0.08,
        crownWhipX: -Math.sin(u * Math.PI * 2) * env * 7,
        crownWhipY: env * 6,
        faceLagY: env * 3,
        mouthBoost: env * 0.3,
        splashBurst: 0,
      };
    },
  },

  /**
   * 6. Playful Tickle Giggle Side-to-Side Liquid Shimmy!
   */
  giggleShimmy: {
    id: 'giggleShimmy',
    label: 'Gelitik (Shimmy)',
    durationSec: 1.1,
    sample(u) {
      if (u <= 0 || u >= 1) return ZERO_SAMPLE;
      const env = easeOutQuad(clamp01(u / 0.16)) * (1 - easeInQuad(clamp01((u - 0.72) / 0.28)));
      const shimmy = Math.sin(u * Math.PI * 9) * env;
      return {
        ...ZERO_SAMPLE,
        x: shimmy * 7,
        y: Math.abs(shimmy) * -6 + env * 4,
        tiltDeg: shimmy * 10,
        squish: env * 0.18 + Math.abs(shimmy) * 0.16,
        crownWhipX: -shimmy * 12,
        crownWhipY: Math.abs(shimmy) * 6,
        faceLagY: -Math.abs(shimmy) * 4,
        mouthBoost: env * 0.78,
        splashBurst: env * 0.6,
      };
    },
  },
};

export function sampleActionClip(
  clipId: AikoActionClipId,
  elapsedSec: number
): { sample: ActionClipSample; finished: boolean } {
  const def = AIKO_ACTION_CLIPS[clipId];
  if (!def) return { sample: ZERO_SAMPLE, finished: true };
  const u = elapsedSec / def.durationSec;
  if (u >= 1) return { sample: ZERO_SAMPLE, finished: true };
  return { sample: def.sample(Math.max(0, u)), finished: false };
}

