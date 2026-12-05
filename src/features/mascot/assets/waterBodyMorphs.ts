/**
 * Liquid Water-Droplet Body Morph Keyframes & Continuous Cubic-Bézier Interpolation.
 *
 * All silhouettes share an identical 6-segment closed cubic-Bézier topology derived directly
 * from the canonical translucent pebble-droplet silhouette, allowing seamless 60fps liquid
 * morphing, surface-tension ripples, squash-and-stretch, and elastic water jelly physics.
 *
 * ViewBox coordinate system: 0 0 240 256 (center around x=120, y=126).
 */

export type WaterMorphKey =
  | 'neutral'
  | 'breatheIn'
  | 'squash'
  | 'stretch'
  | 'focusLean'
  | 'droop'
  | 'sleepPuddle'
  | 'celebratePop';

/**
 * Closed 6-cubic-segment shape:
 * M (m[0], m[1])
 * C (s[i][0], s[i][1]) (s[i][2], s[i][3]) (s[i][4], s[i][5])  for i = 0..5
 * Z
 * Flat numeric array length = 2 + 6 * 6 = 38 numbers for zero-GC 60fps blending.
 */
export type DropletControlPoints = readonly number[];

const BASE_NEUTRAL: DropletControlPoints = [
  // Start point near upper-right crown (shifted +5x, +4y from 230x248 reference into 240x256)
  133, 38,
  // Seg 1: Upper-right slope down to right belly
  163, 35, 187, 82, 193, 122,
  // Seg 2: Right belly curving to lower-right
  198, 156, 175, 178, 151, 185,
  // Seg 3: Lower-right across asymmetric bottom lobe to lower-left
  129, 192, 111, 202, 91, 196,
  // Seg 4: Lower-left curving up to left flank
  65, 188, 43, 154, 45, 122,
  // Seg 5: Left flank rising gently up diagonal shoulder
  47, 92, 81, 70, 107, 48,
  // Seg 6: Shoulder smoothly closing into upper crown
  116, 40, 124, 38, 133, 38,
];

/**
 * Helper to sculpt deterministic morph variants relative to BASE_NEUTRAL
 * while preserving exact 6-segment closed-loop continuity.
 */
function sculptVariant(
  transform: (x: number, y: number, ptIndex: number) => [number, number]
): DropletControlPoints {
  const out: number[] = new Array(BASE_NEUTRAL.length);
  for (let i = 0; i < BASE_NEUTRAL.length; i += 2) {
    const [nx, ny] = transform(BASE_NEUTRAL[i], BASE_NEUTRAL[i + 1], i / 2);
    out[i] = Number(nx.toFixed(2));
    out[i + 1] = Number(ny.toFixed(2));
  }
  // Ensure closed loop end-anchor exactly matches start-anchor
  out[out.length - 2] = out[0];
  out[out.length - 1] = out[1];
  return out;
}

const CX = 119;
const CY = 122;

export const WATER_BODY_MORPHS: Record<WaterMorphKey, DropletControlPoints> = {
  neutral: BASE_NEUTRAL,

  // Buoyant upward breath — crown lifts slightly, waist gently slims
  breatheIn: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    const crownLift = dy < 0 ? dy * 0.055 : dy * 0.015;
    return [CX + dx * 0.975, CY + dy + crownLift - 2.2];
  }),

  // Elastic water-jelly squash — wide bottom cushion, compressed top
  squash: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    const bottomBulge = dy > 0 ? 1.15 : 1.07;
    const yScale = dy < 0 ? 0.80 : 0.90;
    return [CX + dx * bottomBulge, CY + dy * yScale + 12];
  }),

  // Energetic upward leap / splash takeoff — tall aerodynamic droplet
  stretch: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    const xScale = dy < 0 ? 0.86 : 0.92;
    const yScale = dy < 0 ? 1.14 : 1.06;
    return [CX + dx * xScale, CY + dy * yScale - 7];
  }),

  // Determined focused posture — slightly more compact, taut surface tension
  focusLean: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    const tiltShift = (CY - y) * 0.045;
    return [CX + dx * 0.96 + tiltShift, CY + dy * 0.97 + 1.5];
  }),

  // Soft droopy water slump for sad / tired states
  droop: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    const widenBottom = dy > 10 ? 1.09 : 0.95;
    const sinkTop = dy < 0 ? 0.86 : 1.04;
    return [CX + dx * widenBottom, CY + dy * sinkTop + 9];
  }),

  // Cozy wide pillow-puddle floating peacefully while sleeping
  sleepPuddle: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    return [CX + dx * 1.12, CY + dy * 0.83 + 13];
  }),

  // Plump celebratory splash-pop for merayakan / excited bursts
  celebratePop: sculptVariant((x, y) => {
    const dx = x - CX;
    const dy = y - CY;
    return [CX + dx * 1.045, CY + dy * 1.055 - 3.5];
  }),
};

export interface LiquidMorphParams {
  primary: WaterMorphKey;
  secondary?: WaterMorphKey;
  blend?: number; // 0..1 from primary to secondary
  /** Continuous phase (radians) for subtle traveling surface-tension ripple */
  ripplePhase: number;
  /** Surface ripple amplitude in viewBox units (0 = still, 1..3.5 = lively liquid) */
  rippleAmp: number;
  /** External interactive squish (-0.25 stretch .. +0.45 squash) */
  squish?: number;
}

/**
 * Pure sculpted concave-neck liquid raindrop sharing the exact 6-segment (38-number)
 * closed cubic-Bézier topology as BASE_NEUTRAL, enabling seamless zero-swap real-time morphing
 * from falling raindrop -> impact splash pancake -> Aiko.
 */
export const RAINDROP_MORPH_POINTS: DropletControlPoints = [
  119.3, 39.8,
  128.9, 61.9, 160.8, 105.9, 163.3, 141.8,
  163.8, 165.8, 157.9, 175.3, 143.3, 181.8,
  128.7, 188.4, 109.9, 188.4, 95.3, 181.8,
  80.7, 175.3, 74.8, 165.8, 75.3, 141.8,
  77.1, 115.9, 88.2, 111.7, 97.3, 93.8,
  107.3, 74.2, 111.3, 58.2, 119.3, 39.8,
];

/**
 * Wide flattened liquid splash pancake/dome at peak floor impact, sharing the exact same
 * 6-segment closed cubic-Bézier topology for continuous liquid morphing into Aiko.
 */
export const IMPACT_PANCAKE_MORPH_POINTS: DropletControlPoints = [
  121.3, 93.8,
  151.3, 93.8, 197.4, 126.1, 201.3, 151.8,
  202.8, 173.8, 186.8, 185.1, 163.3, 189.8,
  139.8, 194.7, 100.9, 196.1, 77.3, 191.8,
  53.7, 187.5, 35.8, 173.8, 37.3, 151.8,
  41.7, 126.2, 53.4, 121.2, 73.3, 107.8,
  89.9, 96.7, 97.3, 93.9, 121.3, 93.8,
];

/**
 * Linearly interpolates two 38-number 6-segment closed cubic-Bézier contours
 * (clamped or slight elastic overshoot supported).
 */
export function lerpDropletControlPoints(
  a: DropletControlPoints,
  b: DropletControlPoints,
  t: number
): number[] {
  const out = new Array<number>(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] + (b[i] - a[i]) * t;
  }
  out[out.length - 2] = out[0];
  out[out.length - 1] = out[1];
  return out;
}

/**
 * Pure deterministic converter from flat control points to an SVG path string.
 */
export function controlPointsToPath(pts: readonly number[]): string {
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(pts[0])},${f(pts[1])}`;
  for (let i = 2; i < pts.length; i += 6) {
    d += ` C${f(pts[i])},${f(pts[i + 1])} ${f(pts[i + 2])},${f(pts[i + 3])} ${f(pts[i + 4])},${f(pts[i + 5])}`;
  }
  return `${d} Z`;
}

/**
 * Blends two water-droplet morph keys + applies continuous organic surface-tension wave
 * and interactive squish distortion at 60fps.
 */
export function buildLiquidDropletPath(params: LiquidMorphParams): string {
  const a = WATER_BODY_MORPHS[params.primary];
  const b = params.secondary ? WATER_BODY_MORPHS[params.secondary] : a;
  const t = Math.max(0, Math.min(1, params.blend ?? 0));
  const squish = Math.max(-0.35, Math.min(0.5, params.squish ?? 0));
  const amp = params.rippleAmp;
  const phase = params.ripplePhase;

  const out: number[] = new Array(a.length);

  for (let i = 0; i < a.length; i += 2) {
    let x = a[i] + (b[i] - a[i]) * t;
    let y = a[i + 1] + (b[i + 1] - a[i + 1]) * t;

    // Subtle traveling harmonic surface-tension wave around droplet perimeter
    if (amp > 0.001) {
      const dx = x - CX;
      const dy = y - CY;
      const angle = Math.atan2(dy, dx);
      const wave =
        Math.sin(angle * 2 + phase) * amp * 0.65 +
        Math.cos(angle * 3 - phase * 1.35) * amp * 0.35;
      const dist = Math.hypot(dx, dy) || 1;
      x += (dx / dist) * wave;
      y += (dy / dist) * wave;
    }

    // Interactive jelly squish/stretch deformation (volume-preserving)
    if (Math.abs(squish) > 0.001) {
      const dx = x - CX;
      const dy = y - CY;
      const sx = 1 + squish * 0.36;
      const sy = 1 - squish * 0.32;
      x = CX + dx * sx;
      y = CY + dy * sy + squish * 16;
    }

    out[i] = x;
    out[i + 1] = y;
  }

  // Keep closed contour watertight
  out[out.length - 2] = out[0];
  out[out.length - 1] = out[1];

  return controlPointsToPath(out);
}

/**
 * Optical interior assets clipped inside the translucent droplet silhouette.
 * Shift gently with parallax (parallaxX, parallaxY) for authentic wet-glass depth.
 */
export interface WaterOpticsPalette {
  coreStop: string;
  coreOpacity: number;
  midStop: string;
  midOpacity: number;
  outerStop: string;
  outerOpacity: number;
  rimStop: string;
  rimOpacity: number;
  poolStart: string;
  poolOpacity: number;
  faceMistOpacity: number;
  shadowColor: string;
  shadowOpacity: number;
}

export function getWaterOpticsPalette(onDark: boolean): WaterOpticsPalette {
  if (onDark) {
    return {
      coreStop: '#F2FCFF',
      coreOpacity: 0.94,
      midStop: '#B4E7FF',
      midOpacity: 0.90,
      outerStop: '#54C2FC',
      outerOpacity: 0.95,
      rimStop: '#1E82EC',
      rimOpacity: 0.98,
      poolStart: '#0EA5E9',
      poolOpacity: 0.84,
      faceMistOpacity: 0.52,
      shadowColor: '#38BDF8',
      shadowOpacity: 0.30,
    };
  }
  return {
    coreStop: '#F5FDFF',
    coreOpacity: 0.72,
    midStop: '#B8EAFF',
    midOpacity: 0.66,
    outerStop: '#54C1FC',
    outerOpacity: 0.78,
    rimStop: '#1F85EE',
    rimOpacity: 0.86,
    poolStart: '#0EA5E9',
    poolOpacity: 0.74,
    faceMistOpacity: 0.44,
    shadowColor: '#2474EB',
    shadowOpacity: 0.22,
  };
}

export const WATER_OPTICAL_PATHS = {
  // Internal bottom light caustic crescent
  causticArc:
    'M57,166 C73,190 117,197 155,180 C173,172 184,158 189,140 C179,166 157,178 127,183 C97,188 71,182 57,166 Z',
  // Upper-left silky liquid specular highlight
  specularMain:
    'M59,108 C63,86 87,68 111,52 C117,48 121,51 115,58 C95,74 73,90 65,112 C62,118 58,114 59,108 Z',
  // Secondary small crown sheen
  specularCrown: { cx: 123, cy: 55, rx: 12, ry: 5.5, rot: -24 },
  // Pinpoint dew glint beneath specular crescent
  specularPinpoint: { cx: 58, cy: 121, r: 3.2 },
};

