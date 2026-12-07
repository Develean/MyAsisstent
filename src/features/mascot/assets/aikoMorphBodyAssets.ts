/**
 * Exact 18-Vertex One-Piece MorphAiko Silhouette & Glossy Water Optics.
 *
 * All 7 body silhouettes share identical 18-vertex cubic-Bézier topology (108 floats:
 * [x, y, inDx, inDy, outDx, outDy] in MorphAiko local space around artboard origin (120, 198)),
 * enabling 60/120fps zero-seam continuous liquid morphing across:
 *   - `rest` (seamless liquid-fused resting arms — `diam` & `senang`)
 *   - `akimbo` (hands-on-hips angry stance — `fokus`)
 *   - `cheer` (both arms raised high — `merayakan`, `semangat`, `giggle`, `surprised`)
 *   - `wave` (cheerful waving right arm — `menyapa`, `waveHello`)
 *   - `armless` (pure smooth teardrop body-only — `tidur`)
 *   - `raindrop` & `pancake` (fluid welcome `greet` sky drop -> splash dome -> Aiko morph)
 */

import type { AikoRigStateId } from './aikoParametricRig';
import type { AikoActionClipId } from './aikoActionClips';

export type MorphBodyPoseKey =
  | 'rest'
  | 'akimbo'
  | 'cheer'
  | 'wave'
  | 'listen'
  | 'think'
  | 'armless'
  | 'dropBead'
  | 'dropStretch'
  | 'raindrop'
  | 'pancake';

export const MORPH_ORIGIN_X = 120;
export const MORPH_ORIGIN_Y = 198;

export const MORPH_BODY_SHAPES: Record<MorphBodyPoseKey, readonly number[]> = {
  rest: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    58.6, -77.5, -4.9, -27.06, 4.38, 9.54,
    71.8, -57.5, -3.6, -8.79, 2.68, 7.32,
    78, -42.5, -1.41, -6.65, -0.7, 6.36,
    69.2, -31, 5.98, 0.48, -5.56, 0.68,
    60.5, -35, 3.55, 1.85, -2.62, -2.17,
    57.2, -36.8, 1.86, 2.6, -4.25, 10.36,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -57.2, -36.8, 4.25, 10.36, -1.86, 2.6,
    -60.5, -35, 2.62, -2.17, -3.55, 1.85,
    -69.2, -31, 5.56, 0.68, -5.98, 0.48,
    -78, -42.5, 0.7, 6.36, 1.41, -6.65,
    -71.8, -57.5, -2.68, 7.32, 3.6, -8.79,
    -58.6, -77.5, -4.38, 9.54, 4.9, -27.06,
  ],
  akimbo: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    61.5, -76, -3.94, -26.21, 11.65, 5.77,
    86, -48, 0.01, -13, 0.01, 11,
    72.5, -29, 5.78, -3.95, 1.31, 2.92,
    72.5, -24.2, 0, -2, -1.41, 3.53,
    64, -19.8, 5, 0, -5, 0.01,
    54, -26, 1.66, 3.42, -4.29, 6.15,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -54, -26, 4.29, 6.15, -1.66, 3.42,
    -64, -19.8, 5, 0.01, -5, -0,
    -72.5, -24.2, 1.41, 3.53, -0, -2,
    -72.5, -29, -1.31, 2.92, -5.78, -3.95,
    -86, -48, -0.01, 11, -0.01, -13,
    -61.5, -76, -11.65, 5.77, 3.94, -26.21,
  ],
  cheer: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    57.5, -100.5, -4.57, -21.52, 4.95, -2.39,
    68, -107.74, -4.41, 2.36, 4.69, -2.87,
    85.5, -105.75, -4.08, -4.13, 4.76, 4.43,
    86, -86.75, 1.64, -7.32, -3.15, 7.9,
    75, -70.24, 3.78, -5.29, -4.11, 6.28,
    63.5, -57, 2.66, -5.93, -4.81, 18.9,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -63.5, -57, 4.81, 18.9, -2.66, -5.93,
    -75, -70.24, 4.11, 6.28, -3.78, -5.29,
    -86, -86.75, 3.15, 7.9, -1.64, -7.32,
    -85.5, -105.75, -4.76, 4.43, 4.08, -4.13,
    -68, -107.74, -4.69, -2.87, 4.41, 2.36,
    -57.5, -100.5, -4.95, -2.39, 4.57, -21.52,
  ],
  wave: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    55.5, -96, -4.57, -21.52, 4.23, -1.54,
    64.03, -96.3, -4.31, 1.29, 4.88, -3.49,
    77.5, -98.5, -4.24, -3.51, 5.4, 2.61,
    82, -82.5, 0.78, -6.45, -3.15, 7.9,
    71.53, -65.3, 4.36, -6.1, -4.86, 6.97,
    60, -51, 3.06, -6.85, -5.33, 16.67,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -58, -29.5, 4.38, 8.43, -1.86, 2.35,
    -62, -27, 2.66, -1.78, -3.15, 1.52,
    -72, -23, 5.43, 0.88, -5.46, 0.66,
    -83, -35, 0.86, 5.74, 0.49, -6.18,
    -77, -51.5, -1.69, 6.59, 4.11, -6.28,
    -62, -73, -4.59, 6.55, 4.16, -27.69,
  ],
  /** Listening pose: right hand cupped upward near right ear/side of head, left arm relaxed */
  listen: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    56.5, -94, -4.5, -21.5, 4.6, -2.0,
    67.5, -99.5, -4.2, 2.5, 5.2, -2.5,
    78.5, -92.5, -3.5, -5.0, 3.2, 5.5,
    76.0, -73.5, 2.2, -6.5, -3.5, 6.8,
    66.5, -57.5, 3.8, -5.2, -4.2, 6.4,
    58.5, -45.5, 2.6, -6.0, -4.8, 15.0,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -57.2, -36.8, 4.25, 10.36, -1.86, 2.6,
    -60.5, -35, 2.62, -2.17, -3.55, 1.85,
    -69.2, -31, 5.56, 0.68, -5.98, 0.48,
    -78, -42.5, 0.7, 6.36, 1.41, -6.65,
    -71.8, -57.5, -2.68, 7.32, 3.6, -8.79,
    -58.6, -77.5, -4.38, 9.54, 4.9, -27.06,
  ],
  /** Thinking pose: right arm curled thoughtfully inward toward chin/cheek, left arm gently tucked */
  think: [
    14.96, -169.43, -40.58, 11.41, 4.78, -0.04,
    24.43, -160.94, 0.15, -5.14, 0.04, 5.27,
    21.95, -145.58, -1.39, -5.34, 12.9, 23.13,
    58.5, -83, -4.5, -24.0, 5.8, 4.2,
    73.5, -67.5, -3.8, -7.5, 2.4, 7.2,
    74.0, -50.5, 1.2, -6.5, -2.8, 6.4,
    63.5, -42.5, 5.2, 1.8, -4.8, 2.2,
    56.5, -45.5, 2.5, 2.2, -2.4, -1.8,
    54.5, -41.0, 1.6, 2.6, -4.2, 11.2,
    35, -7.5, 9.2, -6.03, -12.34, 6.61,
    0, -0.5, 19.5, 0, -19.5, -0,
    -35, -7.5, 12.35, 6.59, -9.19, -6.04,
    -56.0, -35.0, 4.2, 9.5, -1.8, 2.4,
    -60.0, -33.0, 2.6, -2.0, -3.4, 1.8,
    -68.5, -29.5, 5.4, 0.7, -5.8, 0.5,
    -76.5, -41.0, 0.7, 6.2, 1.3, -6.4,
    -70.5, -56.0, -2.6, 7.1, 3.5, -8.5,
    -58.0, -76.5, -4.3, 9.2, 4.8, -26.8,
  ],
  armless: [
    14.96, -167.5, -39.47, 11.1, 4.78, -0.04,
    24.43, -159, 0.15, -5.14, 0.04, 5.27,
    21.95, -144, -1.39, -5.34, 10.37, 19.4,
    48, -95, -8.38, -16.5, 3.65, 7.19,
    58, -73, -2.71, -7.59, 2.31, 6.47,
    63, -53, -1.01, -6.8, 0.83, 5.61,
    63.5, -36, 0.65, -5.63, -0.53, 4.66,
    59.5, -22.5, 2.13, -4.18, -1.94, 3.8,
    51.5, -12.5, 3.38, -2.6, -5.44, 4.18,
    33.5, -2.5, 6.65, -1.68, -10.87, 2.74,
    0, 0.5, 20, 0, -20, -0,
    -33.5, -2.5, 10.87, 2.74, -6.65, -1.68,
    -51.5, -12.5, 5.44, 4.18, -3.38, -2.6,
    -59.5, -22.5, 1.94, 3.8, -2.13, -4.18,
    -63.5, -36, 0.53, 4.66, -0.65, -5.63,
    -63, -53, -0.83, 5.61, 1.01, -6.8,
    -58, -73, -2.31, 6.47, 2.71, -7.59,
    -48, -95, -3.65, 7.19, 8.38, -16.5,
  ],
  /** Plump surface-tension pear bead forming high in the sky before hanging */
  dropBead: [
    0, -118, -6.8, 12.5, 2.4, 4.8,
    4, -108, -1.41, -3.38, 1.72, 4.1,
    9.2, -96, -1.81, -4.06, 2.44, 5.46,
    16.5, -80, -2.58, -5.39, 2.96, 6.17,
    25.5, -62, -2.91, -6.19, 2.53, 5.37,
    32.5, -46, -1.85, -5.64, 1.4, 4.28,
    35, -33, 0.09, -4.5, -0.09, 4.54,
    32, -20, 1.89, -4.12, -1.86, 4.04,
    24.2, -9.5, 3.26, -3.03, -3.24, 3.02,
    13.2, -2.5, 4.13, -1.62, -4.25, 1.67,
    0, 0, 8.2, 0, -8.2, 0,
    -13.2, -2.5, 4.25, 1.67, -4.13, -1.62,
    -24.2, -9.5, 3.24, 3.02, -3.26, -3.03,
    -32, -20, 1.86, 4.04, -1.89, -4.12,
    -35, -33, 0.09, 4.54, -0.09, -4.5,
    -32.5, -46, -1.4, 4.28, 1.85, -5.64,
    -25.5, -62, -2.53, 5.37, 2.91, -6.19,
    -16.5, -80, -2.84, 6.23, 5.84, -12.82,
  ],
  /** Concave S-neck hanging teardrop stretching downward right before pinch-off */
  dropStretch: [
    0, -142, -6.2, 16.5, 2, 6.2,
    3.4, -128, -1.26, -4.73, 1.46, 5.47,
    8, -112, -1.76, -5.38, 2.25, 6.87,
    15.2, -92, -2.64, -6.73, 2.97, 7.56,
    24.5, -70, -3.22, -7.45, 2.66, 6.15,
    32.5, -52, -2.15, -6.34, 1.78, 5.28,
    36, -36, -0.13, -5.57, 0.12, 5.02,
    33.2, -21.5, 1.94, -4.63, -1.82, 4.34,
    25.2, -10.2, 3.41, -3.25, -3.38, 3.23,
    13.6, -2.8, 4.34, -1.76, -4.38, 1.77,
    0, 0, 8.6, 0, -8.6, 0,
    -13.6, -2.8, 4.38, 1.77, -4.34, -1.76,
    -25.2, -10.2, 3.38, 3.23, -3.41, -3.25,
    -33.2, -21.5, 1.82, 4.34, -1.94, -4.63,
    -36, -36, -0.12, 5.02, 0.13, -5.57,
    -32.5, -52, -1.78, 5.28, 2.15, -6.34,
    -24.5, -70, -2.66, 6.15, 3.22, -7.45,
    -15.2, -92, -2.62, 7.69, 5.72, -16.82,
  ],
  /** Aerodynamic falling liquid drop: slender whip-like concave tail + cushioned round nose */
  raindrop: [
    0.8, -156, -5.8, 19.5, 1.8, 7.2,
    3.2, -140, -1.05, -5.4, 1.2, 6.17,
    7.4, -122, -1.59, -6.08, 2.15, 8.2,
    14.2, -98, -2.74, -8.03, 2.84, 8.32,
    23.8, -74, -3.26, -8.16, 2.72, 6.8,
    31.8, -54, -2.1, -7.01, 1.79, 5.97,
    35.2, -36, -0.13, -6.23, 0.11, 5.18,
    32.5, -21, 1.96, -4.8, -1.77, 4.33,
    24.5, -9.8, 3.39, -3.23, -3.3, 3.14,
    13.2, -2.6, 4.23, -1.69, -4.25, 1.7,
    0, 0, 8.4, 0, -8.4, 0,
    -13.2, -2.6, 4.25, 1.7, -4.23, -1.69,
    -24.5, -9.8, 3.3, 3.14, -3.39, -3.23,
    -32.5, -21, 1.77, 4.33, -1.96, -4.8,
    -35.2, -36, -0.11, 5.18, 0.13, -6.23,
    -31.8, -54, -1.79, 5.97, 2.1, -7.01,
    -23.8, -74, -2.72, 6.8, 3.26, -8.16,
    -14.2, -98, -2.53, 8.42, 5.85, -19.51,
  ],
  pancake: [
    0, -104, -22, -0, 22, 0,
    24, -101, -9.82, 1.9, 11.71, 2.62,
    44, -92, -8.82, -4.72, 10.23, 6.27,
    64, -76, -5.85, -6.22, 4.94, 5.25,
    76, -58, -3.22, -6.45, 2.83, 5.65,
    82, -40, -0.95, -6.25, 0.75, 4.95,
    81, -25, 1.47, -4.79, -1.28, 4.16,
    74, -14, 3.08, -3.08, -3.4, 3.4,
    62, -6, 4.52, -1.63, -7.68, 2.77,
    38, -1, 8.12, -0.92, -12.6, 1.42,
    0, 1, 24, 0, -24, -0,
    -38, -1, 12.6, 1.42, -8.12, -0.92,
    -62, -6, 7.68, 2.77, -4.52, -1.63,
    -74, -14, 3.4, 3.4, -3.08, -3.08,
    -81, -25, 1.28, 4.16, -1.47, -4.79,
    -82, -40, -0.75, 4.95, 0.95, -6.25,
    -76, -58, -2.83, 5.65, 3.22, -6.45,
    -64, -76, -4.94, 5.25, 5.85, -6.22,
  ],
};

/** Exact glossy optics & limb detail vectors in MorphAiko space (origin 120, 198) */
export const MORPH_OPTICS_SVG = {
  /** Bright upper-left wet liquid crescent */
  specularMain:
    'M92,60 C94.89,58.02 96.2,63.96 94,66 C84.16,75.96 78.08,86.87 74,96 C71.94,98.83 68.04,95.36 69,92 C75.35,79.52 89.69,61.91 92,60 Z',
  /** Secondary upper-left pinpoint ellipse (center 66, 110, rot +10.3deg) */
  specularGlint: { cx: 66, cy: 110, rx: 2.75, ry: 5.75, rotDeg: 10.3 },
  /** Signature bright white U-curve caustic rim hugging Aiko's lower belly */
  causticArc:
    'M65.5,140 C68.15,161.84 74.22,168.58 87.5,177.5 C101.84,184.6 102,187.53 120,187.5 C138,187.5 138.17,184.63 152.5,177.5 C165.8,168.6 171.88,161.84 174.5,140',
  /** Shifted caustic rim for Pose 2 forward-stomp so front leg never clashes */
  causticArcPose2:
    'M63.5,146.5 C66.23,157.16 68.85,161.01 73,169 C80.26,177.26 87.1,181.82 96.5,186.5 C107.64,189.35 117.02,190.15 127.5,189.5',
  /** Delicate translucent armpit liquid creases + outer arm water sheen (local to 120, 198) */
  ovHangLCrease: 'M-58.6,-43.5 C-58.44,-40.3 -57.95,-38.8 -57.8,-35.8',
  ovHangLSheen: 'M-69.2,-54.5 C-70.95,-50.25 -73.23,-45.86 -73.8,-41.5',
  ovHangRCrease: 'M58.6,-43.5 C58.44,-40.3 57.95,-38.8 57.8,-35.8',
  ovHangRSheen: 'M69.2,-54.5 C70.95,-50.25 73.23,-45.86 73.8,-41.5',
  /** Akimbo hands-on-hips interior crease & highlight strokes (local to 120, 198) */
  ovAkimboSheenL: 'M-70,-64.5 C-73.66,-60.4 -79.36,-57.07 -80.5,-52 C-81.17,-47.55 -78.87,-46.15 -79.5,-42',
  ovAkimboSheenR: 'M70,-64.5 C73.67,-60.4 79.37,-57.08 80.5,-52 C81.18,-47.55 78.88,-46.15 79.5,-42',
  ovAkimboCreaseL: 'M-62.5,-55 C-59.58,-47.02 -57.39,-44.41 -55.5,-38.5 C-54.48,-32.59 -53.75,-30.99 -54,-26',
  ovAkimboNotchL1: 'M-67.5,-49.5 C-64.83,-48.67 -63.87,-48.63 -61.2,-47.8',
  ovAkimboNotchL2: 'M-72.2,-29 C-70.02,-28.69 -69.38,-28.51 -67.2,-28.2',
  ovAkimboCreaseR: 'M62.5,-55 C59.59,-47.01 57.4,-44.4 55.5,-38.5 C54.49,-32.59 53.75,-30.99 54,-26',
  ovAkimboNotchR1: 'M67.5,-49.5 C64.83,-48.67 63.87,-48.63 61.2,-47.8',
  ovAkimboNotchR2: 'M72.2,-29 C70.02,-28.69 69.38,-28.51 67.2,-28.2',
  /** Plump stubby legs (pivots at (100, 194) and (140, 194)) */
  legLShape:
    'M-19,-6 C-17.98,2.44 -16.73,7.86 -13.5,13.5 C-10.27,19.14 -4.5,25 3,25 C9.8,25 15.36,18.8 15.5,12 C15.62,6 15.4,5.48 15,0.5 C14.6,-4.48 -19.6,-10.96 -19,-6 Z',
  legLShine: 'M-10.5,10.5 C-8.26,14.4 -4.24,17.49 -0.5,20',
  legRShape:
    'M-15.5,0.5 C-15.66,6 -15.8,6.01 -15.5,12 C-15.15,18.79 -9.8,25 -3,25 C4.5,25 9.44,19.73 12.5,14 C15.56,8.27 17.98,2.44 19,-6 C19.6,-10.96 -15.35,-4.5 -15.5,0.5 Z',
  legRShine: 'M9.5,10.5 C7.27,14.41 3.74,17.5 0,20',
  /** Plump 3/4 front-facing stomping right leg (pivot at (144, 194)) */
  stompFill:
    'M-10.5,-13 C-5.81,-15.87 -5,-16.49 1.5,-16.5 C8.29,-16.23 12.94,-12.2 13,-6 C13.63,0.97 14.5,1.51 14.2,7.5 C15.4,12.87 15.58,12.86 14.8,18 C12.91,23.91 10.7,25.5 1.5,25.5 C-7.7,25.51 -9.6,23.9 -11.5,18 C-12.1,12.53 -11.42,9.2 -11.5,2 C-11.37,-4.2 -13.31,-10.15 -10.5,-13 Z',
  stompOutline:
    'M-10.5,-13 C-5.81,-15.87 -5,-16.49 1.5,-16.5 C8.29,-16.23 12.94,-12.2 13,-6 C13.63,0.97 14.5,1.51 14.2,7.5 C15.4,12.87 15.58,12.86 14.8,18 C12.91,23.91 10.7,25.5 1.5,25.5 C-7.7,25.51 -9.6,23.9 -11.5,18 C-12.1,12.53 -11.42,9.2 -11.5,2',
  stompToeCrease: 'M-5.2,12.5 C-0.81,11.52 3.81,11.51 8.2,12.5',
  stompKneeShine: 'M-3,-11.5 C0.49,-10.61 5.84,-9.19 7.5,-6',
  stompToeShine: 'M-4.5,17 C-0.53,17.48 3.53,17.51 7.5,18',
  stompDrop:
    'M18.5,18 C19.45,15.15 23.34,8.55 25.5,10 C27.57,11.57 27.61,15 26,16.5 C23.51,17.25 21.43,18.65 18.5,18 Z',
} as const;

export function resolveMorphBodyPoseKey(
  stateId: AikoRigStateId,
  activeClip: AikoActionClipId | null
): MorphBodyPoseKey {
  if (activeClip === 'climbPeek') return 'rest';
  if (activeClip === 'waveHello') return 'wave';
  if (activeClip === 'jumpSplash' || activeClip === 'doubleCelebrate') return 'cheer';
  if (stateId === 'tidur') return 'armless';
  if (stateId === 'listening') return 'listen';
  if (stateId === 'catatan' || stateId === 'mengetik') return 'think';
  if (stateId === 'fokus' || stateId === 'mengingatkan') return 'akimbo';
  if (stateId === 'merayakan' || stateId === 'semangat' || stateId === 'giggle' || stateId === 'surprised') {
    return 'cheer';
  }
  if (stateId === 'menyapa') return 'wave';
  return 'rest';
}

export function lerpMorphVertices(
  a: readonly number[],
  b: readonly number[],
  u: number,
  out: number[]
): void {
  const t = Math.min(1, Math.max(0, u));
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] + (b[i] - a[i]) * t;
  }
}

export function approachMorphVertices(
  cur: number[],
  target: readonly number[],
  dt: number,
  speed = 11.5
): void {
  const alpha = 1 - Math.exp(-speed * dt);
  for (let i = 0; i < cur.length; i++) {
    cur[i] += (target[i] - cur[i]) * alpha;
  }
}

/**
 * Serializes the 18-vertex MorphBody control array into a watertight closed SVG cubic path
 * centered at artboard (120, 198), applying live breathing, crown whip, squash/stretch,
 * and subtle organic arm drift for living water feel.
 */
export function buildMorphBodySvgPath(
  verts: readonly number[],
  opts: {
    scaleX?: number;
    scaleY?: number;
    squish?: number;
    crownLagX?: number;
    crownLagY?: number;
    armSway?: number;
    waveSwing?: number;
    climbPhase?: number;
    climbStrength?: number;
    ripplePhase?: number;
    rippleAmp?: number;
  } = {}
): string {
  const {
    scaleX = 1,
    scaleY = 1,
    squish = 0,
    crownLagX = 0,
    crownLagY = 0,
    armSway = 0,
    waveSwing = 0,
    climbPhase = 0,
    climbStrength = 0,
    ripplePhase = 0,
    rippleAmp = 0,
  } = opts;

  const sx = scaleX * (1 + squish * 0.24);
  const sy = scaleY * (1 - squish * 0.22);
  const n = 18;

  const px = new Array<number>(n);
  const py = new Array<number>(n);
  const ix = new Array<number>(n);
  const iy = new Array<number>(n);
  const ox = new Array<number>(n);
  const oy = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const base = i * 6;
    let x = verts[base];
    let y = verts[base + 1];
    let inDx = verts[base + 2];
    let inDy = verts[base + 3];
    let outDx = verts[base + 4];
    let outDy = verts[base + 5];

    // Secondary crown-tip inertia whip on top 3 vertices
    if (i <= 2) {
      const w = i === 0 ? 1.0 : i === 1 ? 0.85 : 0.55;
      x += crownLagX * w;
      y += crownLagY * w;
    }

    // True alternating one-piece climbing arm strokes (`climbPeek`) around left/right shoulders!
    if (climbStrength > 0.01 && ((i >= 4 && i <= 7) || (i >= 13 && i <= 16))) {
      const isRight = i >= 4 && i <= 7;
      const pivotX = isRight ? 56 : -56;
      const pivotY = -74;
      const weight = i === 5 || i === 6 || i === 14 || i === 15 ? 1.0 : 0.65;
      // Alternating reach up (+lift) vs push down (-push) so arms genuinely climb hand-over-hand!
      const sideSignal = isRight ? -climbPhase : climbPhase;
      const reachUp = Math.max(0, sideSignal) * climbStrength;
      const pushDown = Math.max(0, -sideSignal) * climbStrength;
      const deg = (isRight ? -1 : 1) * (reachUp * 56 - pushDown * 18) * weight;
      const rad = (deg * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const rx = x - pivotX;
      const ry = y - pivotY;
      x = pivotX + rx * cosR - ry * sinR;
      y = pivotY + rx * sinR + ry * cosR - reachUp * 18 * weight + pushDown * 6 * weight;
      const nInX = inDx * cosR - inDy * sinR;
      const nInY = inDx * sinR + inDy * cosR;
      const nOutX = outDx * cosR - outDy * sinR;
      const nOutY = outDx * sinR + outDy * cosR;
      inDx = nInX;
      inDy = nInY;
      outDx = nOutX;
      outDy = nOutY;
    }

    // Living right-hand wave rotation around right shoulder pivot (55, -80) for `menyapa` / `waveHello`!
    if (waveSwing !== 0 && i >= 4 && i <= 7) {
      const pivotX = 55;
      const pivotY = -80;
      const weight = i === 5 || i === 6 ? 1.0 : 0.62;
      const rad = (waveSwing * 22 * weight * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const rx = x - pivotX;
      const ry = y - pivotY;
      x = pivotX + rx * cosR - ry * sinR;
      y = pivotY + rx * sinR + ry * cosR;
      const nInX = inDx * cosR - inDy * sinR;
      const nInY = inDx * sinR + inDy * cosR;
      const nOutX = outDx * cosR - outDy * sinR;
      const nOutY = outDx * sinR + outDy * cosR;
      inDx = nInX;
      inDy = nInY;
      outDx = nOutX;
      outDy = nOutY;
    }

    // Gentle living arm breathing drift on arm vertices (right [4..7], left [13..16])
    if (armSway !== 0) {
      if (i >= 4 && i <= 7) {
        const aw = i === 5 || i === 6 ? 1.0 : 0.55;
        x += armSway * 1.5 * aw;
        y -= armSway * 2.2 * aw;
      } else if (i >= 13 && i <= 16) {
        const aw = i === 14 || i === 15 ? 1.0 : 0.55;
        x -= armSway * 1.5 * aw;
        y -= armSway * 2.2 * aw;
      }
    }

    // Subtle organic liquid surface shimmer
    if (rippleAmp > 0.01 && i >= 3 && i <= 17) {
      const rip = Math.sin(ripplePhase + i * 0.9) * rippleAmp * 0.45;
      x += (x >= 0 ? 1 : -1) * rip;
    }

    const fx = MORPH_ORIGIN_X + x * sx;
    const fy = MORPH_ORIGIN_Y + y * sy;
    px[i] = fx;
    py[i] = fy;
    ix[i] = fx + inDx * sx;
    iy[i] = fy + inDy * sy;
    ox[i] = fx + outDx * sx;
    oy[i] = fy + outDy * sy;
  }

  let d = `M${px[0].toFixed(1)},${py[0].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    d += ` C${ox[i].toFixed(1)},${oy[i].toFixed(1)} ${ix[j].toFixed(1)},${iy[j].toFixed(1)} ${px[j].toFixed(1)},${py[j].toFixed(1)}`;
  }
  return d + ' Z';
}
