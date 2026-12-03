/**
 * 4-Layer Liquid Water Splash, Crown Wing & Bercak (Splat) Physics Asset Engine.
 *
 * Designed specifically for Translucent Water-Droplet Aiko:
 * Whenever Aiko lands from a hop (e.g., `semangat`, `merayakan`, `jumpSplash`, `doubleCelebrate`)
 * or gets poked/dropped, this module computes authentic, deterministic, 60-120fps liquid FX:
 *  1. Organic multi-lobed ground water splat ("bercak air") expanding beneath Aiko
 *  2. Left & right curved liquid splash-crown ribbons whipping upward-outward from impact
 *  3. 8 ballistic teardrop droplets flying on true parabolic gravity arcs, auto-rotated
 *     along their instantaneous velocity vector
 *  4. Perspective-flattened elliptical floor ripples + lingering surface micro-specks ("bercak")
 *
 * ViewBox coordinate system: 0 0 240 256 (floor plane at y = 216).
 */

export const SPLASH_FLOOR_Y = 214;
export const SPLASH_CENTER_X = 120;

/** Canonical directional teardrop SVG path centered at (0,0), pointing UP (-Y) */
export const TEARDROP_SPLASH_PATH =
  'M0,-7.8 C3.4,-3.0 4.9,1.5 4.0,4.3 C3.0,6.8 -3.0,6.8 -4.0,4.3 C-4.9,1.5 -3.4,-3.0 0,-7.8 Z';

export interface BallisticSplashDrop {
  x: number;
  y: number;
  rotDeg: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
}

export interface FloorImpactRipple {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  opacity: number;
}

export interface SurfaceBercakSpeck {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  opacity: number;
}

export interface WaterSplashFrame {
  active: boolean;
  /** Organic wavy multi-lobed ground puddle ("bercak air") path */
  puddlePath: string;
  puddleOpacity: number;
  /** Inner specular sheen inside the expanding ground puddle */
  puddleSheenPath: string;
  puddleSheenOpacity: number;
  /** Curved water-crown wings bursting left & right on impact */
  crownLeftPath: string;
  crownRightPath: string;
  crownOpacity: number;
  /** 8 flying directional teardrops following parabolic gravity arcs */
  drops: BallisticSplashDrop[];
  /** 2 perspective-flattened floor shockwave ripples */
  ripples: FloorImpactRipple[];
  /** 4 settled glistening micro-puddle specks ("bercak") lingering briefly on the surface */
  specks: SurfaceBercakSpeck[];
}

export interface RhythmicBounceSample {
  /** Additive vertical offset (negative = airborne hop) */
  y: number;
  /** Additive horizontal playful sway */
  x: number;
  /** Additive lean angle in degrees */
  tiltDeg: number;
  /** Additive volume-preserving squish (+ squash, - stretch) */
  squish: number;
  /** Additive secondary crown-tip whip */
  crownWhipX: number;
  crownWhipY: number;
  /** Additive face vertical inertia lag */
  faceLagY: number;
  /** Mouth joyful open boost during leap */
  mouthBoost: number;
  /** Splash age in seconds since latest landing impact (-1 = no active splash) */
  splashAgeSec: number;
  /** Splash strength multiplier (0.7..1.25) */
  splashStrength: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

// 8 asymmetric handcrafted launch trajectories fanning out cleanly beyond Aiko's lower flanks
const BALLISTIC_SEEDS = [
  { x0: -44, vx: -124, vy: -195, size: 1.12, delay: 0.0 },
  { x0: -38, vx: -86, vy: -242, size: 0.96, delay: 0.012 },
  { x0: -50, vx: -148, vy: -135, size: 0.86, delay: 0.022 },
  { x0: -32, vx: -58, vy: -205, size: 0.74, delay: 0.028 },
  { x0: 34, vx: 62, vy: -212, size: 0.78, delay: 0.018 },
  { x0: 40, vx: 92, vy: -248, size: 1.02, delay: 0.008 },
  { x0: 46, vx: 128, vy: -198, size: 1.15, delay: 0.0 },
  { x0: 52, vx: 152, vy: -132, size: 0.84, delay: 0.024 },
];

const SPECK_SEEDS = [
  { dx: -82, dy: 4, rx: 9.2, ry: 2.7, appearAt: 0.2 },
  { dx: -54, dy: 10, rx: 6.4, ry: 2.1, appearAt: 0.14 },
  { dx: 58, dy: 9, rx: 7.2, ry: 2.3, appearAt: 0.16 },
  { dx: 86, dy: 3, rx: 9.8, ry: 2.8, appearAt: 0.22 },
];

const GRAVITY = 490; // viewBox px / s^2

/**
 * Generates an organic multi-lobed translucent water puddle ("bercak air") path
 * resting in perspective on the floor plane (cx, cy).
 */
export function buildOrganicPuddlePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  wobblePhase: number
): string {
  const f = (n: number) => n.toFixed(1);
  const lobes = 10;
  const pts: [number, number][] = [];

  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    // Asymmetric water splat lobes (wider side splashes, subtle wavy perimeter)
    const lobeMod =
      1 +
      0.16 * Math.cos(a * 2 + 0.25) +
      0.10 * Math.sin(a * 3 - wobblePhase) +
      0.06 * Math.cos(a * 5 + 0.9);
    pts.push([cx + Math.cos(a) * rx * lobeMod, cy + Math.sin(a) * ry * lobeMod]);
  }

  // Smooth closed Catmull-Rom / midpoint quadratic loop
  const last = pts[lobes - 1];
  const first = pts[0];
  let d = `M${f((last[0] + first[0]) * 0.5)},${f((last[1] + first[1]) * 0.5)}`;
  for (let i = 0; i < lobes; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % lobes];
    d += ` Q${f(cur[0])},${f(cur[1])} ${f((cur[0] + nxt[0]) * 0.5)},${f((cur[1] + nxt[1]) * 0.5)}`;
  }
  return `${d} Z`;
}

/**
 * Generates curved liquid water-crown wings bursting symmetrically (with organic variation)
 * outward to the left and right from the impact point.
 */
function buildSplashCrownWing(
  side: -1 | 1,
  cx: number,
  floorY: number,
  progress: number, // 0..1 during burst phase
  strength: number
): string {
  const f = (n: number) => n.toFixed(1);
  const s = side;
  const reach = (20 + easeOutCubic(progress) * 44) * strength;
  const lift = Math.sin(progress * Math.PI) * 34 * strength;
  const thick = Math.max(1.8, (1 - progress * 0.68) * 10.0 * strength);

  // Start outside Aiko's lower flank so crown ribbons emerge cleanly from impact perimeter
  const baseX = cx + s * (38 + progress * 10);
  const baseY = floorY - 3;
  const tipX = cx + s * (42 + reach);
  const tipY = floorY - 12 - lift;

  const midX = cx + s * (40 + reach * 0.56);
  const midY = floorY - 8 - lift * 0.62;

  return (
    `M${f(baseX)},${f(baseY)} ` +
    `Q${f(midX - s * 4)},${f(midY - thick * 0.9)} ${f(tipX)},${f(tipY)} ` +
    `Q${f(midX + s * 6)},${f(midY + thick * 0.65)} ${f(baseX + s * 15)},${f(baseY + 3)} Z`
  );
}

const EMPTY_PUDDLE = 'M120,214 Z';

/**
 * Computes the complete 4-layer liquid cipratan & bercak frame for a given splash age.
 * `ageSec`: seconds elapsed since impact (`0..0.78`, `< 0` or `>= 0.78` => inactive).
 */
export function computeWaterSplashFrame(
  ageSec: number,
  strength = 1.0,
  centerX = SPLASH_CENTER_X,
  floorY = SPLASH_FLOOR_Y
): WaterSplashFrame {
  const DURATION = 0.78;
  if (ageSec < 0 || ageSec >= DURATION || strength <= 0.02) {
    return {
      active: false,
      puddlePath: EMPTY_PUDDLE,
      puddleOpacity: 0,
      puddleSheenPath: EMPTY_PUDDLE,
      puddleSheenOpacity: 0,
      crownLeftPath: EMPTY_PUDDLE,
      crownRightPath: EMPTY_PUDDLE,
      crownOpacity: 0,
      drops: BALLISTIC_SEEDS.map(() => ({ x: centerX, y: floorY, rotDeg: 0, scaleX: 0, scaleY: 0, opacity: 0 })),
      ripples: [
        { cx: centerX, cy: floorY, rx: 20, ry: 5, opacity: 0 },
        { cx: centerX, cy: floorY, rx: 20, ry: 5, opacity: 0 },
      ],
      specks: SPECK_SEEDS.map(() => ({ cx: centerX, cy: floorY, rx: 1, ry: 1, opacity: 0 })),
    };
  }

  const u = clamp01(ageSec / DURATION);
  const str = Math.max(0.4, Math.min(1.35, strength));

  // 1. Expanding organic ground water puddle ("bercak air")
  const puddleGrow = easeOutCubic(clamp01(u / 0.34));
  const puddleFade = 1 - smoothstep(0.46, 1.0, u);
  const puddleRx = (26 + puddleGrow * 48) * str;
  const puddleRy = (5.5 + puddleGrow * 9.5) * str;
  const puddlePath = buildOrganicPuddlePath(centerX, floorY, puddleRx, puddleRy, u * 4.5);
  const puddleSheenPath = buildOrganicPuddlePath(centerX - 6, floorY - 1.5, puddleRx * 0.56, puddleRy * 0.45, u * 3);

  // 2. Curved splash crown wings bursting right on impact (0..0.46)
  const crownU = clamp01(u / 0.46);
  const crownOp = u < 0.46 ? Math.sin(crownU * Math.PI) * 0.84 : 0;
  const crownLeftPath = crownOp > 0.01 ? buildSplashCrownWing(-1, centerX, floorY, crownU, str) : EMPTY_PUDDLE;
  const crownRightPath = crownOp > 0.01 ? buildSplashCrownWing(1, centerX, floorY, crownU, str) : EMPTY_PUDDLE;

  // 3. 8 Ballistic directional teardrops flying under true gravity & rotating along velocity!
  const drops: BallisticSplashDrop[] = BALLISTIC_SEEDS.map((seed) => {
    const dt = ageSec - seed.delay;
    if (dt <= 0) {
      return { x: centerX + seed.x0, y: floorY - 6, rotDeg: 0, scaleX: 0, scaleY: 0, opacity: 0 };
    }
    const vx = seed.vx * str;
    const vy0 = seed.vy * str;
    const x = centerX + seed.x0 + vx * dt;
    const y = floorY - 8 + vy0 * dt + 0.5 * GRAVITY * dt * dt;
    const vyNow = vy0 + GRAVITY * dt;

    // Teardrop path points UP (-Y), so align (-Y) with instantaneous velocity vector (vx, vyNow)
    const rotDeg = (Math.atan2(vyNow, vx) * 180) / Math.PI + 90;

    // Velocity-based aerodynamic stretch + clean fade-out after touching floor
    const speedNorm = Math.min(1.6, Math.hypot(vx, vyNow) / 180);
    const life = clamp01(dt / 0.62);
    const floorClip = y > floorY + 8 ? 0 : 1;
    const fade = (1 - smoothstep(0.58, 1.0, life)) * smoothstep(0.0, 0.08, life) * floorClip;
    const sz = seed.size * (0.72 + str * 0.28) * (1 - life * 0.3);

    return {
      x,
      y: Math.min(floorY + 6, y),
      rotDeg,
      scaleX: sz * (0.95 - speedNorm * 0.14),
      scaleY: sz * (0.95 + speedNorm * 0.28),
      opacity: fade * 0.94,
    };
  });

  // 4. Perspective-flattened concentric floor shockwave ripples
  const r1 = clamp01(u / 0.78);
  const r2 = clamp01((u - 0.14) / 0.72);
  const ripples: FloorImpactRipple[] = [
    {
      cx: centerX,
      cy: floorY + 1,
      rx: (28 + easeOutCubic(r1) * 66) * str,
      ry: (6 + easeOutCubic(r1) * 14) * str,
      opacity: (1 - r1) * 0.56,
    },
    {
      cx: centerX,
      cy: floorY + 1,
      rx: (22 + easeOutCubic(r2) * 56) * str,
      ry: (4.8 + easeOutCubic(r2) * 11.5) * str,
      opacity: u > 0.14 ? (1 - r2) * 0.42 : 0,
    },
  ];

  // 5. Lingering settled bercak specks left briefly on the floor after drops land
  const specks: SurfaceBercakSpeck[] = SPECK_SEEDS.map((sp) => {
    if (u < sp.appearAt) {
      return { cx: centerX + sp.dx * str, cy: floorY + sp.dy, rx: 0.5, ry: 0.5, opacity: 0 };
    }
    const su = clamp01((u - sp.appearAt) / (1 - sp.appearAt));
    const pop = easeOutCubic(clamp01(su / 0.22));
    const fade = 1 - smoothstep(0.45, 1.0, su);
    return {
      cx: centerX + sp.dx * str,
      cy: floorY + sp.dy,
      rx: sp.rx * str * (0.65 + pop * 0.45),
      ry: sp.ry * str * (0.65 + pop * 0.45),
      opacity: fade * 0.68,
    };
  });

  return {
    active: true,
    puddlePath,
    puddleOpacity: puddleFade * 0.56,
    puddleSheenPath,
    puddleSheenOpacity: puddleFade * 0.48,
    crownLeftPath,
    crownRightPath,
    crownOpacity: crownOp,
    drops,
    ripples,
    specks,
  };
}

/**
 * Rhythmic hop-and-splash cycle for naturally energetic states (`semangat`, `merayakan`).
 * Aiko crouches in anticipation -> leaps energetically with stretch -> falls -> impacts surface
 * and triggers a crisp 4-layer liquid cipratan & bercak air on EVERY landing!
 */
export function sampleRhythmicHopCycle(
  stateId: string,
  t: number
): RhythmicBounceSample | null {
  if (stateId !== 'semangat' && stateId !== 'merayakan') return null;

  const isCelebrate = stateId === 'merayakan';
  const period = isCelebrate ? 1.24 : 1.56;
  const cycleIndex = Math.floor(t / period);
  const localT = t - cycleIndex * period;
  const u = localT / period;
  const sideDir = cycleIndex % 2 === 0 ? -1 : 1;

  // Timeline within each cycle:
  // 0.00..0.15: Anticipation crouch & squash
  // 0.15..0.52: Energetic parabolic jump arc + hang time
  // 0.52..0.92: IMPACT LANDING (t_impact = 0.52 * period) -> juicy squash + jelly wobble + CIPRATAN!
  // 0.92..1.00: Brief poised rest before next joyful leap
  const impactU = 0.52;
  const impactSec = impactU * period;
  const hopHeight = isCelebrate ? 38 : 31;

  let y = 0;
  let x = 0;
  let tiltDeg = 0;
  let squish = 0;
  let crownWhipX = 0;
  let crownWhipY = 0;
  let faceLagY = 0;
  let mouthBoost = 0;

  if (u < 0.15) {
    const p = smoothstep(0, 0.15, u);
    y = p * 11;
    squish = p * 0.32;
    crownWhipY = p * 6.5;
    faceLagY = -p * 3.2;
  } else if (u < impactU) {
    const p = (u - 0.15) / (impactU - 0.15);
    const arc = Math.sin(p * Math.PI);
    const stretch =
      p < 0.45
        ? -0.26 * Math.sin((p / 0.45) * Math.PI)
        : -0.14 * Math.sin(((p - 0.45) / 0.55) * Math.PI);
    y = 11 * (1 - p) - arc * hopHeight;
    x = sideDir * arc * (isCelebrate ? 8 : 5);
    tiltDeg = sideDir * arc * (isCelebrate ? 10 : 7);
    squish = stretch;
    crownWhipX = -tiltDeg * 0.85;
    crownWhipY = -arc * 9;
    faceLagY = (0.5 - p) * -8.5;
    mouthBoost = arc * (isCelebrate ? 0.55 : 0.42);
  } else {
    // Landing impact squash + damped 3-wave jelly wobble
    const p = (u - impactU) / (1 - impactU);
    const damp = Math.exp(-p * 5.0);
    const jelly = Math.sin(p * Math.PI * 3.4) * damp;
    y = Math.max(0, jelly) * 9.5;
    tiltDeg = sideDir * Math.sin(p * Math.PI * 2) * damp * 5.5;
    squish = jelly * (isCelebrate ? 0.42 : 0.36);
    crownWhipX = -Math.cos(p * Math.PI * 2.5) * damp * 8 * sideDir;
    crownWhipY = jelly * 9;
    faceLagY = -jelly * 5.5;
  }

  // Splash age wraps cleanly across cycle boundary so impact lingers smoothly into the next crouch!
  let splashAgeSec = -1;
  if (localT >= impactSec) {
    splashAgeSec = localT - impactSec;
  } else if (cycleIndex > 0) {
    const carriedAge = period - impactSec + localT;
    if (carriedAge < 0.78) splashAgeSec = carriedAge;
  }

  return {
    x,
    y,
    tiltDeg,
    squish,
    crownWhipX,
    crownWhipY,
    faceLagY,
    mouthBoost,
    splashAgeSec,
    splashStrength: isCelebrate ? 1.15 : 0.96,
  };
}
