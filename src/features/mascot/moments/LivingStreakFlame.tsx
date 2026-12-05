import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AppState, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { patchSvgNode, patchSvgTransform } from '../assets/svgPatchUtils';
import {
  buildCoreFlamePath,
  buildMidFlamePath,
  buildOuterFlamePath,
  EMBER_SEEDS,
} from '../assets/livingFlamePaths';

export interface LivingStreakFlameProps {
  width?: number;
  height?: number;
  paused?: boolean;
}

const VB_W = 160;
const VB_H = 196;

/**
 * 60fps Living Animated Fire Engine for Streak Birth & Celebrations:
 * Multi-layered procedural dancing flame tongues, pulsing radial heat glow,
 * incandescent core, and 7 rising glowing embers (zero React re-renders per frame!).
 */
export const LivingStreakFlame: React.FC<LivingStreakFlameProps> = ({
  width = 132,
  height = 158,
  paused = false,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const auraRef = useRef<any>(null);
  const shadowRef = useRef<any>(null);
  const outerFlameRef = useRef<any>(null);
  const midFlameRef = useRef<any>(null);
  const coreFlameRef = useRef<any>(null);
  const emberRefs = useRef<Array<React.RefObject<any>>>(
    EMBER_SEEDS.map(() => React.createRef<any>())
  ).current;

  const initialPaths = useMemo(
    () => ({
      outer: buildOuterFlamePath(0),
      mid: buildMidFlamePath(0),
      core: buildCoreFlamePath(0),
    }),
    []
  );

  useEffect(() => {
    if (paused) return;

    let rafId: number | null = null;
    let active = AppState.currentState !== 'background';
    let prevMs = 0;
    let elapsed = 0;

    const tick = (nowMs: number) => {
      if (!active) return;
      if (prevMs === 0) prevMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      elapsed += dt;
      const t = elapsed;

      // 1. Update live dancing outer, mid, and core fire contours
      patchSvgNode(outerFlameRef.current, { d: buildOuterFlamePath(t) });
      patchSvgNode(midFlameRef.current, { d: buildMidFlamePath(t) });
      patchSvgNode(coreFlameRef.current, { d: buildCoreFlamePath(t) });

      // 2. Warm breathing radial fire glow & ground shadow pulse
      const glowPulse = 1 + Math.sin(t * 5.2) * 0.07 + Math.cos(t * 8.1) * 0.03;
      const glowOp = 0.78 + Math.sin(t * 4.8 + 0.6) * 0.16;
      patchSvgTransform(auraRef.current, 80, 118, 0, glowPulse, glowPulse, 0, 0, {
        opacity: Number(glowOp.toFixed(2)),
      });
      patchSvgTransform(shadowRef.current, 80, 178, 0, glowPulse * 0.98, 1, 0, 0, {
        opacity: Number((0.28 + Math.sin(t * 5.2) * 0.06).toFixed(2)),
      });

      // 3. 7 Rising glowing fire sparks / embers drifting along warm convection waves
      for (let i = 0; i < EMBER_SEEDS.length; i++) {
        const seed = EMBER_SEEDS[i];
        const u = (t * seed.speed + seed.phase) % 1;
        const ex = seed.x0 + Math.sin(u * Math.PI * seed.driftFreq + i * 1.3) * seed.driftAmp * (0.35 + u * 0.8);
        const ey = seed.y0 - Math.pow(u, 0.88) * seed.rise;
        const fadeIn = Math.min(1, u / 0.15);
        const fadeOut = u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1;
        const op = Math.max(0, fadeIn * fadeOut * 0.95);
        const sc = Math.max(0.25, 1.05 - u * 0.68);
        patchSvgTransform(emberRefs[i].current, ex, ey, 0, sc, sc, 0, 0, {
          opacity: Number(op.toFixed(2)),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    if (active) {
      rafId = requestAnimationFrame(tick);
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      const nextActive = nextState !== 'background';
      if (nextActive && !active) {
        active = true;
        prevMs = 0;
        rafId = requestAnimationFrame(tick);
      } else if (!nextActive && active) {
        active = false;
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
      }
    });

    return () => {
      active = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      sub.remove();
    };
  }, [paused, emberRefs]);

  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        <Defs>
          <RadialGradient id={`faura_${uid}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#FDE047" stopOpacity={0.52} />
            <Stop offset="48%" stopColor="#F97316" stopOpacity={0.22} />
            <Stop offset="100%" stopColor="#EA580C" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient id={`fsh_${uid}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#EA580C" stopOpacity={0.45} />
            <Stop offset="100%" stopColor="#F97316" stopOpacity={0} />
          </RadialGradient>

          <LinearGradient id={`fouter_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#FDE047" />
            <Stop offset="32%" stopColor="#FB923C" />
            <Stop offset="72%" stopColor="#F97316" />
            <Stop offset="100%" stopColor="#DC2626" />
          </LinearGradient>

          <LinearGradient id={`fmid_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#FEF08A" />
            <Stop offset="45%" stopColor="#FACC15" />
            <Stop offset="100%" stopColor="#F97316" />
          </LinearGradient>

          <LinearGradient id={`fcore_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="55%" stopColor="#FEF9C3" />
            <Stop offset="100%" stopColor="#FDE047" />
          </LinearGradient>
        </Defs>

        {/* Soft pulsing radial heat glow (zero hard-edged circle/pill) */}
        <G ref={auraRef} transform="translate(80, 118)">
          <Circle cx={0} cy={0} r={74} fill={`url(#faura_${uid})`} />
        </G>

        {/* Ground heat bounce shadow */}
        <G ref={shadowRef} transform="translate(80, 178)" opacity={0.28}>
          <Ellipse cx={0} cy={0} rx={42} ry={8.5} fill={`url(#fsh_${uid})`} />
        </G>

        {/* Layer 1: Outer vibrant fiery-orange dancing silhouette */}
        <Path ref={outerFlameRef} d={initialPaths.outer} fill={`url(#fouter_${uid})`} />

        {/* Layer 2: Mid golden-amber dancing tongue (phase-lagged) */}
        <Path ref={midFlameRef} d={initialPaths.mid} fill={`url(#fmid_${uid})`} opacity={0.94} />

        {/* Layer 3: Bright incandescent yellow-white core */}
        <Path ref={coreFlameRef} d={initialPaths.core} fill={`url(#fcore_${uid})`} opacity={0.96} />

        {/* Layer 4: 7 Rising glowing fire embers / sparks */}
        {EMBER_SEEDS.map((seed, idx) => (
          <G key={`em-${idx}`} ref={emberRefs[idx]} opacity={0}>
            <Circle cx={0} cy={0} r={seed.r * 1.9} fill={seed.color} opacity={0.32} />
            <Circle cx={0} cy={0} r={seed.r} fill={seed.color} />
          </G>
        ))}
      </Svg>
    </View>
  );
};
