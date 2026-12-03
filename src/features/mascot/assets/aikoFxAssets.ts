/**
 * Modular Water-World Particle, Ripple & Micro-Prop FX Asset Generators.
 *
 * Pure frame-driven math (zero random flicker) so every FX pack runs cleanly at 60fps
 * on React Native SVG (`react-native-svg`) and Web SVG alike.
 *
 * ViewBox coordinate system: 0 0 240 256.
 */

import { AikoFxPack } from './aikoFacialAssets';

export interface DropletParticle {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
  kind: 'drop' | 'ring' | 'glint' | 'heart' | 'bubble' | 'z';
  rotation?: number;
  scale?: number;
  text?: string;
}

const fract = (n: number) => n - Math.floor(n);

/**
 * Generates deterministic 60fps water-world FX elements for the active expression pack.
 * `t` is elapsed time in seconds; `hopBurst` (0..1) injects extra splash droplets on tap/jump.
 */
export function computeWaterFxParticles(
  pack: AikoFxPack,
  t: number,
  hopBurst = 0
): DropletParticle[] {
  const out: DropletParticle[] = [];

  // Extra radial water splash droplets whenever Aiko hops or gets poked!
  if (hopBurst > 0.04) {
    const splashAngles = [-2.45, -1.9, -1.25, -0.65, 0.35, 2.75];
    for (let i = 0; i < splashAngles.length; i++) {
      const a = splashAngles[i];
      const progress = 1 - hopBurst;
      const radius = 78 + progress * 34 + (i % 2) * 8;
      out.push({
        cx: 120 + Math.cos(a) * radius,
        cy: 124 + Math.sin(a) * radius * 0.92,
        r: (3.2 + (i % 3) * 1.1) * (0.4 + hopBurst * 0.65),
        opacity: Math.min(0.92, hopBurst * 1.1),
        kind: 'drop',
      });
    }
  }

  switch (pack) {
    case 'idleRipples': {
      const p1 = fract(t * 0.28);
      const p2 = fract(t * 0.28 + 0.5);
      out.push(
        { cx: 120, cy: 124, r: 78 + p1 * 28, opacity: (1 - p1) * 0.24, kind: 'ring' },
        { cx: 120, cy: 124, r: 78 + p2 * 28, opacity: (1 - p2) * 0.24, kind: 'ring' }
      );
      break;
    }

    case 'splashDrops': {
      const seeds = [
        { x: 34, y: 74, r: 5.0, spd: 2.2, ph: 0 },
        { x: 204, y: 64, r: 6.0, spd: 2.5, ph: 1.4 },
        { x: 212, y: 88, r: 3.2, spd: 2.8, ph: 2.6 },
        { x: 28, y: 102, r: 3.0, spd: 2.1, ph: 3.8 },
      ];
      for (const s of seeds) {
        const bob = Math.sin(t * s.spd + s.ph) * 6;
        out.push({
          cx: s.x,
          cy: s.y + bob,
          r: s.r,
          opacity: 0.72 + Math.sin(t * s.spd + s.ph) * 0.2,
          kind: 'drop',
        });
      }
      out.push({
        cx: 196,
        cy: 42 + Math.sin(t * 3.1) * 4,
        r: 7,
        opacity: 0.85,
        kind: 'glint',
        rotation: t * 35,
      });
      break;
    }

    case 'celebrateFountain': {
      const fountain = [
        { a: -2.4, d: 94, r: 5.6, ph: 0.0 },
        { a: -2.0, d: 104, r: 4.2, ph: 0.22 },
        { a: -1.55, d: 108, r: 5.8, ph: 0.44 },
        { a: -1.1, d: 102, r: 4.5, ph: 0.66 },
        { a: -0.65, d: 94, r: 5.4, ph: 0.82 },
      ];
      for (const f of fountain) {
        const p = fract(t * 0.95 + f.ph);
        const dist = 70 + p * (f.d - 52);
        const arcDrop = p * p * 18;
        out.push({
          cx: 120 + Math.cos(f.a) * dist,
          cy: 120 + Math.sin(f.a) * dist + arcDrop,
          r: f.r * (1 - p * 0.35),
          opacity: Math.sin(p * Math.PI) * 0.92,
          kind: 'drop',
        });
      }
      out.push(
        { cx: 36, cy: 52 + Math.sin(t * 3.6) * 5, r: 7.5, opacity: 0.9, kind: 'glint', rotation: t * 48 },
        { cx: 204, cy: 56 + Math.cos(t * 3.2) * 5, r: 6.5, opacity: 0.88, kind: 'glint', rotation: -t * 42 }
      );
      break;
    }

    case 'focusOrbit': {
      const a1 = t * 0.95;
      const a2 = a1 + Math.PI;
      out.push(
        { cx: 120, cy: 124, r: 94, opacity: 0.16, kind: 'ring' },
        { cx: 120 + Math.cos(a1) * 94, cy: 124 + Math.sin(a1) * 86, r: 4.6, opacity: 0.86, kind: 'drop' },
        { cx: 120 + Math.cos(a2) * 94, cy: 124 + Math.sin(a2) * 86, r: 3.2, opacity: 0.72, kind: 'bubble' }
      );
      break;
    }

    case 'listeningWaves': {
      for (let i = 0; i < 3; i++) {
        const p = fract(t * 0.85 + i * 0.333);
        out.push({
          cx: 120,
          cy: 124,
          r: 74 + p * 44,
          opacity: (1 - p) * 0.52,
          kind: 'ring',
        });
      }
      out.push(
        { cx: 32, cy: 112 + Math.sin(t * 5) * 6, r: 4.0, opacity: 0.82, kind: 'drop' },
        { cx: 208, cy: 112 + Math.cos(t * 5) * 6, r: 4.0, opacity: 0.82, kind: 'drop' }
      );
      break;
    }

    case 'thinkingBubbles': {
      const bubbles = [
        { x: 186, y: 84, r: 4.2, ph: 0.0 },
        { x: 200, y: 62, r: 6.5, ph: 0.32 },
        { x: 214, y: 38, r: 9.2, ph: 0.65 },
      ];
      for (const b of bubbles) {
        const lift = Math.sin(t * 2.1 + b.ph * Math.PI * 2) * 4.5;
        out.push({
          cx: b.x,
          cy: b.y + lift,
          r: b.r,
          opacity: 0.84,
          kind: 'bubble',
        });
      }
      break;
    }

    case 'speakingRipples': {
      const p = fract(t * 1.15);
      out.push(
        { cx: 120, cy: 124, r: 78 + p * 26, opacity: (1 - p) * 0.34, kind: 'ring' },
        { cx: 202, cy: 102 + Math.sin(t * 6.5) * 5, r: 4.2, opacity: 0.82, kind: 'drop' },
        { cx: 214, cy: 120 + Math.cos(t * 5.8) * 5, r: 3.0, opacity: 0.72, kind: 'bubble' }
      );
      break;
    }

    case 'sleepBubbles': {
      for (let i = 0; i < 3; i++) {
        const p = fract(t * 0.34 + i * 0.333);
        out.push({
          cx: 174 + i * 14 + Math.sin(p * Math.PI * 2) * 5,
          cy: 96 - p * 56,
          r: 10 + i * 2,
          opacity: Math.sin(p * Math.PI) * 0.82,
          kind: 'z',
          text: i === 2 ? 'Z' : 'z',
          scale: 0.82 + i * 0.16,
        });
      }
      out.push({
        cx: 144,
        cy: 138 + Math.sin(t * 1.8) * 2,
        r: 5 + Math.sin(t * 1.8) * 1.6,
        opacity: 0.72,
        kind: 'bubble',
      });
      break;
    }

    case 'rainDrops': {
      const drops = [
        { x: 46, ph: 0.1 },
        { x: 194, ph: 0.45 },
        { x: 64, ph: 0.78 },
      ];
      for (const d of drops) {
        const p = fract(t * 0.65 + d.ph);
        out.push({
          cx: d.x,
          cy: 42 + p * 116,
          r: 3.6,
          opacity: Math.sin(p * Math.PI) * 0.72,
          kind: 'drop',
        });
      }
      break;
    }

    case 'loveBubbles': {
      const hearts = [
        { x: 42, ph: 0.0, s: 0.9 },
        { x: 196, ph: 0.35, s: 1.05 },
        { x: 176, ph: 0.7, s: 0.75 },
      ];
      for (const h of hearts) {
        const p = fract(t * 0.55 + h.ph);
        out.push({
          cx: h.x + Math.sin(p * Math.PI * 2) * 6,
          cy: 108 - p * 68,
          r: 8,
          opacity: Math.sin(p * Math.PI) * 0.9,
          kind: 'heart',
          scale: h.s,
        });
      }
      break;
    }

    case 'dizzySwirls': {
      for (let i = 0; i < 3; i++) {
        const a = t * 3.8 + i * ((Math.PI * 2) / 3);
        out.push({
          cx: 120 + Math.cos(a) * 56,
          cy: 34 + Math.sin(a) * 13,
          r: 4.5,
          opacity: 0.62 + (Math.sin(a) + 1) * 0.2,
          kind: 'bubble',
        });
      }
      out.push({ cx: 120, cy: 34, r: 54, opacity: 0.24, kind: 'ring' });
      break;
    }
  }

  return out;
}

