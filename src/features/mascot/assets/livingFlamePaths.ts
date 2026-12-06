export interface EmberSeed {
  x0: number;
  y0: number;
  rise: number;
  driftAmp: number;
  driftFreq: number;
  speed: number;
  phase: number;
  r: number;
  color: string;
}

export const EMBER_SEEDS: EmberSeed[] = [
  { x0: 80, y0: 112, rise: 96, driftAmp: 12, driftFreq: 4.2, speed: 0.78, phase: 0.0, r: 3.4, color: '#FEF08A' },
  { x0: 66, y0: 120, rise: 88, driftAmp: -14, driftFreq: 3.6, speed: 0.66, phase: 0.19, r: 2.8, color: '#FDE047' },
  { x0: 95, y0: 118, rise: 92, driftAmp: 13, driftFreq: 4.8, speed: 0.72, phase: 0.37, r: 3.0, color: '#FB923C' },
  { x0: 74, y0: 105, rise: 84, driftAmp: -10, driftFreq: 5.1, speed: 0.86, phase: 0.54, r: 2.4, color: '#FFFBEB' },
  { x0: 88, y0: 124, rise: 98, driftAmp: 15, driftFreq: 3.9, speed: 0.62, phase: 0.71, r: 3.2, color: '#FACC15' },
  { x0: 60, y0: 132, rise: 78, driftAmp: -11, driftFreq: 4.5, speed: 0.82, phase: 0.86, r: 2.2, color: '#FDBA74' },
  { x0: 98, y0: 130, rise: 82, driftAmp: 9, driftFreq: 5.4, speed: 0.90, phase: 0.45, r: 2.3, color: '#FEF9C3' },
];

const f = (n: number) => n.toFixed(1);

/**
 * Pure procedural multi-harmonic Bézier generator for a living outer flame silhouette
 * with a main dancing central tongue and a lively organic left side-lick.
 */
export function buildOuterFlamePath(t: number): string {
  const swayMain = Math.sin(t * 4.5) * 8.5 + Math.sin(t * 7.8 + 0.9) * 3.8;
  const liftMain = Math.sin(t * 5.6 + 0.4) * 6.5 + Math.cos(t * 9.2) * 2.4;
  const bellyBreath = Math.sin(t * 3.7) * 3.0;
  const lickSway = Math.sin(t * 5.8 + 1.6) * 5.5 + Math.cos(t * 8.4) * 2.2;
  const lickLift = Math.sin(t * 6.3 + 2.1) * 5.2;

  const tipX = 82 + swayMain;
  const tipY = 26 - liftMain;

  const rightBellyX = 128 + bellyBreath;
  const rightBellyY = 124 + Math.sin(t * 4.2 + 0.7) * 2.5;
  const baseY = 172;

  const leftBellyX = 34 - bellyBreath * 0.9;
  const leftBellyY = 124 + Math.cos(t * 4.4) * 2.5;

  const lickTipX = 50 + lickSway;
  const lickTipY = 74 - lickLift;
  const notchX = 63 + swayMain * 0.35;
  const notchY = 96 - liftMain * 0.25;

  return (
    `M${f(tipX)},${f(tipY)} ` +
    `C${f(tipX + 20 + swayMain * 0.3)},${f(tipY + 26)} ${f(rightBellyX + 6)},${f(rightBellyY - 38)} ${f(rightBellyX)},${f(rightBellyY)} ` +
    `C${f(rightBellyX - 4)},${f(baseY - 12)} ${f(108)},${f(baseY)} ${f(80)},${f(baseY)} ` +
    `C${f(52)},${f(baseY)} ${f(leftBellyX + 4)},${f(baseY - 12)} ${f(leftBellyX)},${f(leftBellyY)} ` +
    `C${f(leftBellyX - 3)},${f(leftBellyY - 22)} ${f(lickTipX - 10)},${f(lickTipY + 18)} ${f(lickTipX)},${f(lickTipY)} ` +
    `C${f(lickTipX + 8)},${f(lickTipY + 6)} ${f(notchX - 6)},${f(notchY + 2)} ${f(notchX)},${f(notchY)} ` +
    `C${f(notchX - 2 + swayMain * 0.25)},${f(notchY - 24)} ${f(tipX - 14 + swayMain * 0.4)},${f(tipY + 20)} ${f(tipX)},${f(tipY)} Z`
  );
}

/**
 * Mid golden-amber flame dancing with a slight natural phase lag behind the outer tongue.
 */
export function buildMidFlamePath(t: number): string {
  const tl = t - 0.11;
  const sway = Math.sin(tl * 5.2 + 0.5) * 6.8 + Math.sin(tl * 8.6) * 2.6;
  const lift = Math.sin(tl * 6.1 + 1.0) * 5.4;
  const breath = Math.sin(tl * 4.3 + 0.8) * 2.6;

  const tipX = 81 + sway;
  const tipY = 62 - lift;
  const rightX = 113 + breath;
  const leftX = 48 - breath;
  const midY = 132;
  const baseY = 166;

  return (
    `M${f(tipX)},${f(tipY)} ` +
    `C${f(tipX + 16 + sway * 0.25)},${f(tipY + 22)} ${f(rightX + 4)},${f(midY - 24)} ${f(rightX)},${f(midY)} ` +
    `C${f(rightX - 2)},${f(baseY - 10)} ${f(100)},${f(baseY)} ${f(80)},${f(baseY)} ` +
    `C${f(60)},${f(baseY)} ${f(leftX + 2)},${f(baseY - 10)} ${f(leftX)},${f(midY)} ` +
    `C${f(leftX - 4)},${f(midY - 24)} ${f(tipX - 16 + sway * 0.25)},${f(tipY + 22)} ${f(tipX)},${f(tipY)} Z`
  );
}

/**
 * Bright incandescent yellow-white inner core flickering warmly near the heart of the flame.
 */
export function buildCoreFlamePath(t: number): string {
  const tc = t - 0.19;
  const sway = Math.sin(tc * 6.4 + 1.2) * 4.2;
  const lift = Math.sin(tc * 7.2 + 0.3) * 3.8;
  const breath = Math.cos(tc * 5.0) * 1.8;

  const tipX = 80 + sway;
  const tipY = 104 - lift;
  const rightX = 99 + breath;
  const leftX = 61 - breath;
  const midY = 144;
  const baseY = 162;

  return (
    `M${f(tipX)},${f(tipY)} ` +
    `C${f(tipX + 10)},${f(tipY + 14)} ${f(rightX + 2)},${f(midY - 14)} ${f(rightX)},${f(midY)} ` +
    `C${f(rightX - 2)},${f(baseY - 6)} ${f(91)},${f(baseY)} ${f(80)},${f(baseY)} ` +
    `C${f(69)},${f(baseY)} ${f(leftX + 2)},${f(baseY - 6)} ${f(leftX)},${f(midY)} ` +
    `C${f(leftX - 2)},${f(midY - 14)} ${f(tipX - 10)},${f(tipY + 14)} ${f(tipX)},${f(tipY)} Z`
  );
}

