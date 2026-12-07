import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Svg, {
  G,
  Path,
  Circle,
  Ellipse,
  Text as SvgText,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { AikoMood, AikoPose } from '../services/aikoBrain';
import { triggerHaptic } from '../../../shared/utils/haptics';
import {
  AikoRigStateId,
  applyDeadlineAnnoyance,
  approachParametricValues,
  buildParametricMouth,
  cloneParametricValues,
  computeContinuousLipSync,
  PARAMETRIC_POSES,
  resolveParametricStateId,
} from '../assets/aikoParametricRig';
import { AIKO_ACTION_CLIPS, AikoActionClipId, sampleActionClip } from '../assets/aikoActionClips';
import { computeWaterFxParticles } from '../assets/aikoFxAssets';
import {
  computeWaterSplashFrame,
  sampleMoodMotion,
  sampleRhythmicHopCycle,
  SPLASH_CENTER_X,
  SPLASH_FLOOR_Y,
  TEARDROP_SPLASH_PATH,
} from '../assets/waterSplashAssets';
import {
  approachMorphVertices,
  buildMorphBodySvgPath,
  lerpMorphVertices,
  MORPH_BODY_SHAPES,
  MORPH_OPTICS_SVG,
  MORPH_ORIGIN_X,
  MORPH_ORIGIN_Y,
  resolveMorphBodyPoseKey,
} from '../assets/aikoMorphBodyAssets';
import { patchSvgNode, patchSvgTransform } from '../assets/svgPatchUtils';

const VB_W = 240;
const VB_H = 256;
const INK_DARK = '#0E1A36';
const INK_STROKE = '#0E1A36';

// Exact FaceGroup coordinates from the new MorphAiko artboard (origin 120, 198 -> FaceGroup y=114)
const EYE_LX = 99;
const EYE_RX = 141;
const EYE_Y = 114;

export interface AikoVectorRigProps {
  size?: number;
  pose?: AikoPose;
  mood?: AikoMood;
  /** Optional explicit 17-state preset id override (0..16 incl. `diam`) */
  stateId?: AikoRigStateId;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
  /** Render water optics calibrated for dark or richly colored blue surfaces */
  onDark?: boolean;
  /** Optional external gaze offset (-1..1), e.g. from touch drag in ProfileScreen */
  externalGaze?: { x: number; y: number } | null;
  /** Optional external lean angle in degrees */
  externalTilt?: number;
  /** Optional external squish factor (0..0.45 plump squash; never stretches vertically) */
  externalSquish?: number;
  /** Progressive deadline annoyance intensity (0 = calm .. 1 = furious/H-0 or overdue) */
  annoyanceLevel?: number;
  /** Increment to trigger a choreographed jump/splash or custom actionClip */
  impulseNonce?: number;
  /** Optional choreographed action clip triggered when impulseNonce increments */
  actionClip?: AikoActionClipId;
  /** Moment extensions */
  isReading?: boolean;
  momentTrigger?: 'greet' | 'welcomeEntrance' | 'claimCelebration' | 'streakBirth';
  momentNonce?: number;
  streakDays?: number;
  streakPrev?: number;
  totalExp?: number;
  bonusExp?: number;
  tierLabel?: string | null;
  durationMinutes?: number;
  /** Kept for prop compatibility */
  staticFallback?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function buildMorphBrows(params: {
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;
  browTiltR: number;
  browArch: number;
}): { left: string; right: string } {
  const { browLiftL, browLiftR, browTiltL, browTiltR, browArch } = params;
  const ly = 96 + browLiftL;
  const lInnerY = ly - browTiltL * 0.55;
  const lOuterY = ly + browTiltL * 0.45;
  const lMidY = (lInnerY + lOuterY) * 0.5 - browArch * 0.65;

  const ry = 96 + browLiftR;
  const rInnerY = ry - browTiltR * 0.55;
  const rOuterY = ry + browTiltR * 0.45;
  const rMidY = (rInnerY + rOuterY) * 0.5 - browArch * 0.65;

  return {
    left: `M${(EYE_LX - 10).toFixed(1)},${lOuterY.toFixed(1)} Q${EYE_LX.toFixed(1)},${lMidY.toFixed(1)} ${(EYE_LX + 10).toFixed(1)},${lInnerY.toFixed(1)}`,
    right: `M${(EYE_RX - 10).toFixed(1)},${rInnerY.toFixed(1)} Q${EYE_RX.toFixed(1)},${rMidY.toFixed(1)} ${(EYE_RX + 10).toFixed(1)},${rOuterY.toFixed(1)}`,
  };
}

/**
 * Zero-Re-render 60/120fps One-Piece MorphAiko Fluid Water-Droplet Engine.
 *
 * Renders the exact new glossy MorphAiko silhouette (18-vertex continuous cubic-Bézier
 * one-piece body+arms morphing with ZERO shoulder seams, plump stubby legs, front-facing
 * forward stomp for `fokus`, pure armless/legless drop-down blob for `tidur`, and fluid
 * raindrop -> splash pancake -> blooming Aiko morph for `greet`) with ZERO Rive splash watermark!
 */
export const AikoVectorRig: React.FC<AikoVectorRigProps> = ({
  size = 110,
  pose,
  mood = 'normal',
  stateId,
  isListening = false,
  isThinking = false,
  isSpeaking = false,
  onDark = false,
  externalGaze = null,
  externalTilt = 0,
  externalSquish = 0,
  annoyanceLevel = 0,
  impulseNonce = 0,
  actionClip,
  momentTrigger,
  momentNonce = 0,
  onPress,
  accessibilityLabel = 'Maskot Aiko tetesan air hidup',
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const resolvedId: AikoRigStateId =
    stateId ?? resolveParametricStateId({ pose, mood, isListening, isThinking, isSpeaking });
  const initialTarget = applyDeadlineAnnoyance(PARAMETRIC_POSES[resolvedId], annoyanceLevel);
  const initialMorphKey = resolveMorphBodyPoseKey(resolvedId, null);

  const propsRef = useRef({
    resolvedId,
    isSpeaking,
    externalGaze,
    externalTilt,
    externalSquish,
    annoyanceLevel,
    onDark,
  });
  propsRef.current = {
    resolvedId,
    isSpeaking,
    externalGaze,
    externalTilt,
    externalSquish,
    annoyanceLevel,
    onDark,
  };

  // Continuous physics + spring-interpolated rig state (zero GC, zero React re-renders)
  const simRef = useRef({
    live: cloneParametricValues(initialTarget),
    morphVerts: Array.from(
      momentTrigger === 'greet' ? MORPH_BODY_SHAPES.dropBead : MORPH_BODY_SHAPES[initialMorphKey]
    ),
    greetMorphScratch: Array.from(MORPH_BODY_SHAPES.rest),
    squishPos: 0,
    squishVel: 0,
    crownLagX: 0,
    crownLagVelX: 0,
    crownLagY: 0,
    crownLagVelY: 0,
    faceLagY: 0,
    faceLagVelY: 0,
    prevBodyX: 0,
    prevBodyY: 0,
    gazeX: initialTarget.defaultGazeX,
    gazeY: initialTarget.defaultGazeY,
    nextBlinkAt: 1.6,
    doubleBlink: false,
    nextSaccadeAt: 1.2,
    saccadeX: 0,
    saccadeY: 0,
    nextIdleEmoteAt: 3.6,
    idleWinkUntil: 0,
    activeClip: null as AikoActionClipId | null,
    clipElapsed: 0,
    prevClipU: 0,
    greetActive: momentTrigger === 'greet',
    greetElapsed: 0,
    greetSplashFired: false,
    manualSplashAge: -1,
    manualSplashStrength: 1.0,
    manualSplashX: SPLASH_CENTER_X,
    hopBurst: 0,
    // Smoothly interpolated limb & overlay blend state
    ovHangOp: momentTrigger === 'greet' ? 0 : initialMorphKey === 'rest' ? 1 : 0,
    ovAkimboOp: momentTrigger === 'greet' ? 0 : initialMorphKey === 'akimbo' ? 1 : 0,
    legVis: momentTrigger === 'greet' || resolvedId === 'tidur' ? 0 : 1,
    legRetractY: momentTrigger === 'greet' || resolvedId === 'tidur' ? -18 : 0,
    legScaleY: momentTrigger === 'greet' || resolvedId === 'tidur' ? 0.05 : 1,
    stompMix: resolvedId === 'fokus' ? 1 : 0,
    sleepDropY: resolvedId === 'tidur' ? 27 : 0,
    elapsed: 0,
    prevMs: 0,
  });

  // Direct SVG element refs (mutated natively at 60-120fps)
  const bodyGroupRef = useRef<any>(null);
  const bodyFillRef = useRef<any>(null);
  const ovHangLRef = useRef<any>(null);
  const ovHangRRef = useRef<any>(null);
  const ovAkimboRef = useRef<any>(null);
  const footLRef = useRef<any>(null);
  const footRRef = useRef<any>(null);
  const footRStompRef = useRef<any>(null);
  const stompDropRef = useRef<any>(null);
  const shadowGroupRef = useRef<any>(null);
  const causticRef = useRef<any>(null);
  const causticPose2Ref = useRef<any>(null);
  const specGroupRef = useRef<any>(null);
  const faceGroupRef = useRef<any>(null);
  const sleepBubbleRef = useRef<any>(null);

  const browLRef = useRef<any>(null);
  const browRRef = useRef<any>(null);

  const eyeOpenLRef = useRef<any>(null);
  const eyeOpenRRef = useRef<any>(null);
  const pupilLRef = useRef<any>(null);
  const pupilRRef = useRef<any>(null);
  const sparkleLRef = useRef<any>(null);
  const sparkleRRef = useRef<any>(null);
  const loveLRef = useRef<any>(null);
  const loveRRef = useRef<any>(null);
  const tearSheenLRef = useRef<any>(null);
  const tearSheenRRef = useRef<any>(null);
  const angryLidLRef = useRef<any>(null);
  const angryLidRRef = useRef<any>(null);
  const happyArcLRef = useRef<any>(null);
  const happyArcRRef = useRef<any>(null);
  const sleepArcLRef = useRef<any>(null);
  const sleepArcRRef = useRef<any>(null);
  const dizzyLRef = useRef<any>(null);
  const dizzyRRef = useRef<any>(null);

  const mouthStrokeRef = useRef<any>(null);
  const mouthFillRef = useRef<any>(null);
  const mouthTongueRef = useRef<any>(null);

  const aquaCheekRef = useRef<any>(null);
  const roseCheekRef = useRef<any>(null);
  const tearDropRef = useRef<any>(null);

  // Reusable FX particle pools
  const ringRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];
  const dropRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];
  const glintRefs = [useRef<any>(null), useRef<any>(null)];
  const heartRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];
  const zRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];

  // 4-Layer Landing Splash pools
  const splashPuddleRef = useRef<any>(null);
  const splashSheenRef = useRef<any>(null);
  const splashCrownLRef = useRef<any>(null);
  const splashCrownRRef = useRef<any>(null);
  const splashRippleRefs = [useRef<any>(null), useRef<any>(null)];
  const splashSpeckRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null), useRef<any>(null)];
  const splashDropRefs = [
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
    useRef<any>(null),
  ];

  // Sky-high falling raindrop FX refs
  const fallWakeRef = useRef<any>(null);
  const fallHaloRef = useRef<any>(null);
  const fallBeadRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];

  const triggerManualSplash = (strength = 1.0, x = SPLASH_CENTER_X) => {
    simRef.current.manualSplashAge = 0;
    simRef.current.manualSplashStrength = strength;
    simRef.current.manualSplashX = x;
  };

  const playClip = (clipId: AikoActionClipId) => {
    const s = simRef.current;
    s.activeClip = clipId;
    s.clipElapsed = 0;
    s.prevClipU = 0;
    s.hopBurst = 1.0;
    if (clipId === 'pokeJelly') {
      s.squishVel += 4.6;
      triggerManualSplash(0.75, SPLASH_CENTER_X);
    } else if (clipId === 'jumpSplash') {
      s.squishVel += 3.2;
    } else if (clipId === 'doubleCelebrate') {
      s.squishVel += 3.8;
    }
  };

  const prevStateRef = useRef<AikoRigStateId>(resolvedId);
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = resolvedId;
    if (prev !== resolvedId) {
      if (resolvedId === 'merayakan') {
        playClip('doubleCelebrate');
      } else if (resolvedId === 'menyapa') {
        playClip('waveHello');
      } else if (resolvedId === 'love') {
        playClip('petPurr');
      } else if (resolvedId === 'giggle') {
        playClip('giggleShimmy');
      } else if (prev === 'tidur' && resolvedId === 'surprised') {
        playClip('jumpSplash');
      } else if (resolvedId === 'semangat') {
        simRef.current.squishVel += 3.0;
        simRef.current.hopBurst = 0.8;
      }
    }
  }, [resolvedId]);

  const lastImpulseRef = useRef(0);
  useEffect(() => {
    if (impulseNonce !== lastImpulseRef.current) {
      lastImpulseRef.current = impulseNonce;
      if (impulseNonce > 0) {
        playClip(actionClip || 'jumpSplash');
      }
    }
  }, [impulseNonce, actionClip]);

  const lastMomentRef = useRef<string | null>(
    momentTrigger === 'greet' ? `greet:${momentNonce}` : null
  );
  useEffect(() => {
    if (momentTrigger !== 'greet') return;
    const key = `greet:${momentNonce}`;
    if (lastMomentRef.current === key) return;
    lastMomentRef.current = key;
    const s = simRef.current;
    s.greetActive = true;
    s.greetElapsed = 0;
    s.greetSplashFired = false;
    s.morphVerts = Array.from(MORPH_BODY_SHAPES.raindrop);
  }, [momentTrigger, momentNonce]);

  useEffect(() => {
    let rafId: number | null = null;
    let active = true;

    const step = (nowMs: number) => {
      if (!active) return;
      const s = simRef.current;
      const pr = propsRef.current;

      const dt = s.prevMs > 0 ? Math.min(0.05, Math.max(0.001, (nowMs - s.prevMs) / 1000)) : 1 / 60;
      s.prevMs = nowMs;
      s.elapsed += dt;
      const t = s.elapsed;

      // 1. Approach target parametric expression values
      const target = applyDeadlineAnnoyance(PARAMETRIC_POSES[pr.resolvedId], pr.annoyanceLevel);
      approachParametricValues(s.live, target, dt, 10.5);
      const live = s.live;

      // 2. Sample active action clip
      let clipX = 0;
      let clipY = 0;
      let clipTilt = 0;
      let clipSquish = 0;
      let clipCrownX = 0;
      let clipFaceLagY = 0;
      let clipMouthBoost = 0;
      let clipWinkL = 0;

      if (s.activeClip) {
        s.clipElapsed += dt;
        const sampled = sampleActionClip(s.activeClip, s.clipElapsed);
        clipX = sampled.sample.x;
        clipY = sampled.sample.y;
        clipTilt = sampled.sample.tiltDeg;
        clipSquish = sampled.sample.squish;
        clipCrownX = sampled.sample.crownWhipX;
        clipFaceLagY = sampled.sample.faceLagY;
        clipMouthBoost = sampled.sample.mouthBoost;
        clipWinkL = sampled.sample.winkLeft;

        const clipDef = AIKO_ACTION_CLIPS[s.activeClip];
        const curU = clipDef ? Math.min(1, s.clipElapsed / clipDef.durationSec) : 1;
        if (s.activeClip === 'jumpSplash' && s.prevClipU < 0.62 && curU >= 0.62) {
          triggerManualSplash(1.15, SPLASH_CENTER_X + clipX * 0.4);
          s.hopBurst = 1.0;
        } else if (s.activeClip === 'doubleCelebrate') {
          if (s.prevClipU < 0.45 && curU >= 0.45) {
            triggerManualSplash(0.95, SPLASH_CENTER_X);
            s.hopBurst = 0.9;
          } else if (s.prevClipU < 0.78 && curU >= 0.78) {
            triggerManualSplash(1.25, SPLASH_CENTER_X);
            s.hopBurst = 1.0;
          }
        }
        s.prevClipU = curU;
        if (sampled.finished) {
          s.activeClip = null;
        }
      }

      if (s.manualSplashAge >= 0) {
        s.manualSplashAge += dt;
        if (s.manualSplashAge > 0.72) {
          s.manualSplashAge = -1;
        }
      }

      // 3. Rhythmic hop cycles & expressive mood motions
      const rhythmicHop =
        !s.activeClip && !s.greetActive ? sampleRhythmicHopCycle(pr.resolvedId, t) : null;
      const moodMotion =
        !s.activeClip && !rhythmicHop && !s.greetActive
          ? sampleMoodMotion(pr.resolvedId, t, pr.annoyanceLevel)
          : null;

      let rhythmicX = 0;
      let rhythmicY = 0;
      let rhythmicTilt = 0;
      let rhythmicSquish = 0;
      let rhythmicSplashAge = -1;
      let rhythmicSplashStrength = 0;
      let rhythmicBurst = 0;

      if (rhythmicHop) {
        rhythmicX = rhythmicHop.x;
        rhythmicY = rhythmicHop.y;
        rhythmicTilt = rhythmicHop.tiltDeg;
        rhythmicSquish = rhythmicHop.squish;
        rhythmicSplashAge = rhythmicHop.splashAgeSec;
        rhythmicSplashStrength = rhythmicHop.splashStrength;
        clipMouthBoost = Math.max(clipMouthBoost, rhythmicHop.mouthBoost);
        rhythmicBurst =
          rhythmicHop.splashAgeSec >= 0 && rhythmicHop.splashAgeSec < 0.35
            ? (1 - rhythmicHop.splashAgeSec / 0.35) * rhythmicHop.splashStrength
            : 0;
      } else if (moodMotion) {
        rhythmicX = moodMotion.x;
        rhythmicY = moodMotion.y;
        rhythmicTilt = moodMotion.tiltDeg;
        rhythmicSquish = moodMotion.squish;
        rhythmicSplashAge = moodMotion.splashAgeSec;
        rhythmicSplashStrength = moodMotion.splashStrength;
        clipMouthBoost = Math.max(clipMouthBoost, moodMotion.mouthBoost);
        rhythmicBurst =
          moodMotion.splashAgeSec >= 0 && moodMotion.splashAgeSec < 0.35
            ? (1 - moodMotion.splashAgeSec / 0.35) * moodMotion.splashStrength
            : 0;
      }

      // 4. Squish spring (damped jelly)
      const desiredSquish = clamp(
        Math.max(0, pr.externalSquish) + Math.max(0, clipSquish) + Math.max(0, rhythmicSquish),
        0,
        0.46
      );
      s.squishVel += ((desiredSquish - s.squishPos) * 165 - s.squishVel * 11.5) * dt;
      s.squishPos = clamp(s.squishPos + s.squishVel * dt, 0, 0.5);
      s.hopBurst = Math.max(0, s.hopBurst - dt * 1.45);
      const totalBurst = Math.max(s.hopBurst, rhythmicBurst);

      // 5. Sleep body-only drop-down & angry forward stomp motion
      const isSleeping = pr.resolvedId === 'tidur' && !s.greetActive;
      const isFokusStomp = pr.resolvedId === 'fokus' && !s.greetActive;
      const a = clamp(pr.annoyanceLevel, 0, 1);

      const sleepDropTarget = isSleeping ? 26 : 0;
      s.sleepDropY += (sleepDropTarget - s.sleepDropY) * (1 - Math.exp(-7.5 * dt));

      // Forward stomp phase for `fokus` (asymmetric: forward lift -> snappy slam down!)
      let stompFootY = 0;
      let stompFootX = 0;
      let stompFootScaleX = 1;
      let stompFootScaleY = 1;
      let stompFootRot = 0;
      let stompBodyJoltY = 0;
      let stompBodyTilt = 0;
      let stompDropOp = 0;
      let stompDropTx = 0;
      let stompDropTy = 0;

      if (isFokusStomp) {
        const cycle = (t % 3.5) / 3.5; // 3.5s cycle matching scene.rml (210 frames @ 60fps)
        // Two crisp forward stomps at cycle 0.24..0.46 and 0.48..0.70
        const evalStomp = (u: number) => {
          if (u < 0 || u > 1) return null;
          if (u < 0.42) {
            // Forward lift toward camera
            const k = Math.sin((u / 0.42) * Math.PI * 0.5);
            return {
              x: k * 3.5,
              y: -14.5 * k,
              sx: 1 + 0.22 * k,
              sy: 1 + 0.16 * k,
              rot: 8 * k,
              bodyY: -3.2 * k,
              bodyTilt: -2.6 * k,
              dropOp: 0,
              dropU: 0,
            };
          } else if (u < 0.62) {
            // Fast hard SLAM straight down in front!
            const k = Math.pow((u - 0.42) / 0.2, 2);
            return {
              x: 3.5 + k * 1.0,
              y: -14.5 + k * 23.0, // slams down to +8.5 in foreground!
              sx: 1.22 + k * 0.1,
              sy: 1.16 - k * 0.34,
              rot: 8 * (1 - k) - 2 * k,
              bodyY: -3.2 + k * 8.2,
              bodyTilt: -2.6 + k * 4.8,
              dropOp: k > 0.7 ? 1 : 0,
              dropU: Math.max(0, (k - 0.7) / 0.3),
            };
          } else {
            // Rebound & planted hold in front
            const k = (u - 0.62) / 0.38;
            const settle = 1 - Math.exp(-7 * k);
            return {
              x: 4.5 - settle * 1.5,
              y: 8.5 - settle * 4.5,
              sx: 1.32 - settle * 0.16,
              sy: 0.82 + settle * 0.18,
              rot: -2 * (1 - settle),
              bodyY: 5.0 * (1 - settle),
              bodyTilt: 2.2 * (1 - settle),
              dropOp: Math.max(0, 1 - k * 1.8),
              dropU: k,
            };
          }
        };

        const st =
          evalStomp((cycle - 0.22) / 0.24) ?? evalStomp((cycle - 0.48) / 0.24);
        if (st) {
          stompFootX = st.x;
          stompFootY = st.y;
          stompFootScaleX = st.sx;
          stompFootScaleY = st.sy;
          stompFootRot = st.rot;
          stompBodyJoltY = st.bodyY * (0.85 + a * 0.25);
          stompBodyTilt = st.bodyTilt;
          stompDropOp = st.dropOp;
          stompDropTx = st.dropU * 12;
          stompDropTy = -Math.sin(st.dropU * Math.PI) * 9;
        }
      }

      // 6. Floating bob + gentle idle tilt
      const idleFloat = isSleeping
        ? Math.sin(t * 1.45) * 1.8
        : Math.sin(t * target.floatSpeed) * target.floatAmp;
      const floatY =
        (isSleeping ? s.sleepDropY : live.bodyBaseY * 0.35) +
        idleFloat +
        clipY +
        rhythmicY +
        stompBodyJoltY;
      const idleTilt = Math.sin(t * target.floatSpeed * 0.55) * (isSleeping ? 1.8 : 2.1);
      const tiltDeg = clamp(
        idleTilt + pr.externalTilt + clipTilt + rhythmicTilt + stompBodyTilt,
        -22,
        22
      );
      const bodyX = clipX + rhythmicX;

      const velX = (bodyX - s.prevBodyX) / dt;
      const velY = (floatY - s.prevBodyY) / dt;
      s.prevBodyX = bodyX;
      s.prevBodyY = floatY;

      const desiredCrownX = clamp(-velX * 0.045 - tiltDeg * 0.35 + clipCrownX, -11, 11);
      const desiredCrownY = clamp(-velY * 0.03, -8, 8);
      s.crownLagVelX += ((desiredCrownX - s.crownLagX) * 95 - s.crownLagVelX * 9.5) * dt;
      s.crownLagX += s.crownLagVelX * dt;
      s.crownLagVelY += ((desiredCrownY - s.crownLagY) * 95 - s.crownLagVelY * 9.5) * dt;
      s.crownLagY += s.crownLagVelY * dt;

      const desiredFaceLag = clamp(-velY * 0.03 + clipFaceLagY, -7, 7);
      s.faceLagVelY += ((desiredFaceLag - s.faceLagY) * 110 - s.faceLagVelY * 11) * dt;
      s.faceLagY += s.faceLagVelY * dt;

      // 7. Natural single & double blinks
      let blinkClosure = 0;
      if (target.canBlink && !isSleeping) {
        const since = t - s.nextBlinkAt;
        if (since >= 0 && since < 0.15) {
          blinkClosure = Math.sin((since / 0.15) * Math.PI);
        } else if (s.doubleBlink && since >= 0.21 && since < 0.34) {
          blinkClosure = Math.sin(((since - 0.21) / 0.13) * Math.PI);
        } else if (since >= 0.36) {
          const jitter = ((Math.sin(t * 13.7) + 1) * 0.5) * 2.4;
          s.nextBlinkAt = t + 2.3 + jitter;
          s.doubleBlink = Math.sin(t * 7.3) > 0.62;
        }
      }

      // 8. Smooth gaze tracking
      if (t >= s.nextSaccadeAt) {
        s.nextSaccadeAt = t + 1.6 + ((Math.cos(t * 9.1) + 1) * 0.5) * 1.9;
        s.saccadeX = Math.sin(t * 5.7) * 0.42;
        s.saccadeY = Math.cos(t * 4.3) * 0.22;
      }
      const gxT = pr.externalGaze
        ? clamp(pr.externalGaze.x, -1, 1)
        : clamp(target.defaultGazeX + s.saccadeX, -1, 1);
      const gyT = pr.externalGaze
        ? clamp(pr.externalGaze.y, -1, 1)
        : clamp(target.defaultGazeY + s.saccadeY, -1, 1);
      const gazeAlpha = 1 - Math.exp(-11 * dt);
      s.gazeX += (gxT - s.gazeX) * gazeAlpha;
      s.gazeY += (gyT - s.gazeY) * gazeAlpha;

      // 9. Welcome `greet` sky-high fluid raindrop -> splash pancake -> rising teardrop -> blooming Aiko!
      let greetBodyOpacity = 1;
      let greetScaleX = 1;
      let greetScaleY = 1;
      let greetOffsetY = 0;
      let greetTiltDeg = 0;
      let greetFaceOpacity = 1;
      let greetEyeScaleL = 1;
      let greetEyeScaleR = 1;
      let greetMouthMult = 1;
      let greetBlushMult = 1;
      let greetWinkL = 0;
      let greetShadowOpMult = 1;
      let greetShadowScaleX: number | null = null;
      let greetSuppressAmbient = false;
      let greetLegVis = 1;
      let greetLegScaleY = 1;
      let greetLegRetractY = 0;
      let greetOvHangMult = 1;
      let greetCausticMult = 1;

      let wakeOp = 0;
      let wakeY = -200;
      let wakeScaleY = 0.2;
      let haloOp = 0;
      let haloScale = 0.3;
      const beadStates = [
        { x: 112, y: -200, op: 0, sc: 0.7 },
        { x: 128, y: -210, op: 0, sc: 0.6 },
        { x: 116, y: -220, op: 0, sc: 0.5 },
      ];

      let activeMorphVerts: readonly number[] = s.morphVerts;

      if (s.greetActive) {
        s.greetElapsed += dt;
        const gt = s.greetElapsed;
        const easeOutCubic = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
        const easeInCubic = (u: number) => {
          const c = clamp(u, 0, 1);
          return c * c * c;
        };
        const easeOutBack = (u: number, sBack = 1.55) => {
          const c = clamp(u, 0, 1) - 1;
          return 1 + (sBack + 1) * c * c * c + sBack * c * c;
        };

        if (gt < 0.22) {
          // Beat 1a: Plump surface-tension liquid bead condenses higher in the sky
          const u = easeOutCubic(gt / 0.22);
          activeMorphVerts = MORPH_BODY_SHAPES.dropBead;
          greetBodyOpacity = u;
          greetScaleX = 0.16 + u * 0.56;
          greetScaleY = 0.16 + u * 0.52;
          greetOffsetY = -270 + u * 30;
          greetTiltDeg = Math.sin(u * Math.PI) * 1.8;
          greetFaceOpacity = 0;
          greetMouthMult = 0;
          greetBlushMult = 0;
          greetLegVis = 0;
          greetOvHangMult = 0;
          greetCausticMult = 0;
          greetShadowOpMult = 0;
          greetSuppressAmbient = true;
          haloOp = Math.sin(u * Math.PI) * 0.56;
          haloScale = 0.35 + u * 0.9;
        } else if (gt < 0.38) {
          // Beat 1b: Surface-tension hang swell & concave S-neck pinch-off (`dropBead` -> `dropStretch`)
          const u = (gt - 0.22) / 0.16;
          const swell = easeInCubic(u);
          lerpMorphVertices(
            MORPH_BODY_SHAPES.dropBead,
            MORPH_BODY_SHAPES.dropStretch,
            easeOutCubic(u),
            s.greetMorphScratch
          );
          activeMorphVerts = s.greetMorphScratch;
          greetScaleX = 0.72 - swell * 0.05;
          greetScaleY = 0.68 + swell * 0.12;
          greetOffsetY = -240 + swell * 16;
          greetTiltDeg = Math.sin(u * Math.PI * 1.35) * 3.2;
          greetFaceOpacity = 0;
          greetMouthMult = 0;
          greetBlushMult = 0;
          greetLegVis = 0;
          greetOvHangMult = 0;
          greetCausticMult = 0;
          greetShadowOpMult = u * 0.18;
          greetShadowScaleX = 0.22;
          greetSuppressAmbient = true;
          haloOp = (1 - u) * 0.32;
          haloScale = 1.25 + u * 0.25;
        } else if (gt < 0.92) {
          // Beat 2: Continuous gravity plunge (`dropStretch` -> `raindrop`) with volume-preserving capillary wobble & S-sway
          const u = (gt - 0.38) / 0.54;
          const fall = Math.pow(clamp(u, 0, 1), 2.55);
          const shapeBlend = clamp(
            easeOutCubic(u * 1.15) + Math.sin(u * Math.PI * 3.0) * 0.14 * (1 - u * 0.5),
            0,
            1
          );
          lerpMorphVertices(
            MORPH_BODY_SHAPES.dropStretch,
            MORPH_BODY_SHAPES.raindrop,
            shapeBlend,
            s.greetMorphScratch
          );
          activeMorphVerts = s.greetMorphScratch;
          const capillary = Math.sin(u * Math.PI * 3.2) * (1 - u * 0.4);
          greetScaleX = 0.69 + u * 0.06 + capillary * 0.055;
          greetScaleY = 0.8 + Math.pow(u, 1.35) * 0.12 - capillary * 0.06;
          greetOffsetY = -224 + fall * 228;
          greetTiltDeg = Math.sin(u * Math.PI * 2.4) * (1 - u * 0.45) * 3.8;
          greetFaceOpacity = 0;
          greetMouthMult = 0;
          greetBlushMult = 0;
          greetLegVis = 0;
          greetOvHangMult = 0;
          greetCausticMult = 0;
          greetShadowOpMult = clamp(0.18 + Math.pow(u, 1.35) * 0.88, 0, 1);
          greetShadowScaleX = 0.22 + fall * 0.74;
          greetSuppressAmbient = true;

          const wakeU = clamp((u - 0.06) / 0.9, 0, 1);
          wakeOp = Math.sin(wakeU * Math.PI) * 0.72;
          wakeY = greetOffsetY + 96 - wakeU * 16;
          wakeScaleY = 0.3 + Math.pow(wakeU, 0.8) * 1.25;

          const b1u = clamp((u - 0.08) / 0.86, 0, 1);
          beadStates[0] = { x: 112 - b1u * 13, y: -194 + easeInCubic(b1u) * 282, op: Math.sin(b1u * Math.PI) * 0.92, sc: 0.9 - b1u * 0.2 };
          const b2u = clamp((u - 0.2) / 0.76, 0, 1);
          beadStates[1] = { x: 128 + b2u * 14, y: -208 + easeInCubic(b2u) * 268, op: Math.sin(b2u * Math.PI) * 0.88, sc: 0.78 - b2u * 0.18 };
          const b3u = clamp((u - 0.32) / 0.65, 0, 1);
          beadStates[2] = { x: 115 - b3u * 7, y: -222 + easeInCubic(b3u) * 244, op: Math.sin(b3u * Math.PI) * 0.82, sc: 0.66 - b3u * 0.16 };
        } else if (gt < 1.1) {
          // Beat 3: Impact pancake morph + full 4-layer liquid splash!
          if (!s.greetSplashFired) {
            s.greetSplashFired = true;
            triggerManualSplash(1.42, SPLASH_CENTER_X);
          }
          const u = easeOutCubic((gt - 0.92) / 0.18);
          lerpMorphVertices(MORPH_BODY_SHAPES.raindrop, MORPH_BODY_SHAPES.pancake, u, s.greetMorphScratch);
          activeMorphVerts = s.greetMorphScratch;
          greetScaleX = 0.72 + u * 0.5;
          greetScaleY = 1.04 - u * 0.32;
          greetOffsetY = 4 + u * 13;
          greetFaceOpacity = 0;
          greetMouthMult = 0;
          greetBlushMult = 0;
          greetLegVis = 0;
          greetOvHangMult = 0;
          greetCausticMult = 0;
          greetShadowScaleX = 0.94 + u * 0.42;
          greetSuppressAmbient = true;
        } else if (gt < 1.7) {
          // Beat 4: Lush elastic rise -> armless teardrop -> seamless blooming arms & stubby feet!
          const greetSettleKey = resolveMorphBodyPoseKey(pr.resolvedId, null);
          const settleVerts = MORPH_BODY_SHAPES[greetSettleKey] ?? MORPH_BODY_SHAPES.rest;
          const u = (gt - 1.1) / 0.6;
          if (gt < 1.36) {
            const m1 = easeOutCubic((gt - 1.1) / 0.26);
            lerpMorphVertices(MORPH_BODY_SHAPES.pancake, MORPH_BODY_SHAPES.armless, m1, s.greetMorphScratch);
          } else {
            const m2 = easeOutCubic((gt - 1.36) / 0.3);
            lerpMorphVertices(MORPH_BODY_SHAPES.armless, settleVerts, m2, s.greetMorphScratch);
          }
          activeMorphVerts = s.greetMorphScratch;

          const damp = Math.exp(-u * 4.5);
          const osc = Math.cos(u * Math.PI * 3.1);
          greetScaleX = 1 + 0.2 * damp * osc;
          greetScaleY = 1 - 0.25 * damp * osc;
          greetOffsetY = 13 * damp * osc;
          greetShadowScaleX = 1 + 0.28 * damp * osc;

          // Staggered organic bloom: caustic -> face -> legs -> arm sheen
          greetCausticMult = clamp((gt - 1.16) / 0.24, 0, 1);
          greetFaceOpacity = clamp((gt - 1.2) / 0.14, 0, 1);
          greetEyeScaleL = gt < 1.22 ? 0.01 : Math.max(0.01, easeOutBack((gt - 1.22) / 0.2, 1.55));
          greetEyeScaleR = gt < 1.26 ? 0.01 : Math.max(0.01, easeOutBack((gt - 1.26) / 0.2, 1.55));
          greetMouthMult = clamp((gt - 1.3) / 0.18, 0, 1);
          greetBlushMult = clamp((gt - 1.34) / 0.2, 0, 1);

          const legU = clamp((gt - 1.36) / 0.28, 0, 1);
          greetLegVis = clamp(legU * 2.4, 0, 1);
          greetLegScaleY = legU <= 0 ? 0.05 : Math.max(0.05, easeOutBack(legU, 1.35));
          greetLegRetractY = (1 - easeOutCubic(legU)) * -18;
          greetOvHangMult = greetSettleKey === 'rest' ? clamp((gt - 1.46) / 0.2, 0, 1) : 0;
          greetSuppressAmbient = gt < 1.46;
        } else if (gt < 2.34) {
          // Beat 5: Cheerful greeting wave + playful wink settling seamlessly into target pose!
          const greetSettleKey = resolveMorphBodyPoseKey(pr.resolvedId, null);
          const settleVerts = MORPH_BODY_SHAPES[greetSettleKey] ?? MORPH_BODY_SHAPES.rest;
          const u = (gt - 1.7) / 0.64;
          activeMorphVerts = settleVerts;
          for (let i = 0; i < settleVerts.length; i++) {
            s.morphVerts[i] = settleVerts[i];
          }
          greetOvHangMult = greetSettleKey === 'rest' ? 1 : 0;
          greetTiltDeg = Math.sin(u * Math.PI * 3.2) * (1 - u * 0.25) * 6.8;
          greetOffsetY = -Math.abs(Math.sin(u * Math.PI * 2)) * 5.2;
          greetWinkL = gt >= 1.82 && gt <= 2.16 ? 1 : 0;
        } else {
          const greetSettleKey = resolveMorphBodyPoseKey(pr.resolvedId, null);
          const settleVerts = MORPH_BODY_SHAPES[greetSettleKey] ?? MORPH_BODY_SHAPES.rest;
          s.greetActive = false;
          for (let i = 0; i < settleVerts.length; i++) {
            s.morphVerts[i] = settleVerts[i];
          }
        }
      } else {
        // Continuous spring morph between any of the 17 states!
        const targetMorphKey = resolveMorphBodyPoseKey(pr.resolvedId, s.activeClip);
        const morphSpeed = pr.resolvedId === 'tidur' ? 6.5 : 11.5;
        approachMorphVertices(s.morphVerts, MORPH_BODY_SHAPES[targetMorphKey], dt, morphSpeed);
        activeMorphVerts = s.morphVerts;
      }

      // Patch falling trail FX
      patchSvgTransform(fallWakeRef.current, 120, wakeY, 0, 1, wakeScaleY, 0, 0, {
        opacity: Number(wakeOp.toFixed(2)),
      });
      patchSvgTransform(fallHaloRef.current, 120, -196, 0, haloScale, haloScale, 0, 0, {
        opacity: Number(haloOp.toFixed(2)),
      });
      for (let i = 0; i < fallBeadRefs.length; i++) {
        const bd = beadStates[i];
        patchSvgTransform(fallBeadRefs[i].current, bd.x, bd.y, 0, bd.sc, bd.sc * 1.25, 0, 0, {
          opacity: Number(bd.op.toFixed(2)),
        });
      }

      // Build seamless one-piece 18-vertex MorphBody SVG path
      const breathWave = s.greetActive
        ? 0
        : isSleeping
          ? (Math.sin(t * 1.55) + 1) * 0.032
          : (Math.sin(t * target.floatSpeed + 0.5) + 1) * 0.014;
      const isClimbingClip = s.activeClip === 'climbPeek';
      const climbDef = AIKO_ACTION_CLIPS.climbPeek;
      const climbU = isClimbingClip ? clamp(s.clipElapsed / climbDef.durationSec, 0, 1) : 0;
      const climbStrength = isClimbingClip && climbU < 0.8 ? Math.sin((climbU / 0.8) * Math.PI) : 0;
      const climbPhase = isClimbingClip ? Math.sin(climbU * Math.PI * 3.0) : 0;

      const poseKey = resolveMorphBodyPoseKey(pr.resolvedId, s.activeClip);
      const armSway = !s.greetActive && !isClimbingClip && poseKey === 'rest' ? Math.sin(t * 1.65) : 0;

      // Expressive state-driven arm & posture kinematics:
      // 1) `menyapa` / `wave`: lively rhythmic hand waving with friendly brief pause
      // 2) `listening`: attentive ear-cupping sway + head lean toward user
      // 3) `catatan` (thinking): contemplative head tilt + gentle chin-tap motion
      let waveSwing = 0;
      let stateTiltBonus = 0;
      let menyapaWink = 0;
      if (poseKey === 'wave') {
        if (s.greetActive) {
          if (s.greetElapsed >= 1.55) {
            waveSwing = Math.sin((s.greetElapsed - 1.55) * 11.5) * 0.92;
          }
        } else {
          // 2.8s lively wave cycle: 1.9s active waving + 0.9s warm smiling pause
          const cyc = t % 2.8;
          if (cyc < 1.9) {
            const env = Math.sin((cyc / 1.9) * Math.PI);
            waveSwing = Math.sin(cyc * 9.8) * env * 1.0;
            stateTiltBonus = -waveSwing * 4.2 - 3.2 * env;
            if (cyc >= 0.72 && cyc <= 1.05) {
              menyapaWink = 1;
            }
          } else {
            waveSwing = Math.sin(t * 2.2) * 0.14;
            stateTiltBonus = -2.2;
          }
        }
      } else if (!s.greetActive && poseKey === 'listen') {
        // Attentive listening lean + gentle encouraging micro-nods
        waveSwing = Math.sin(t * 4.2) * 0.2;
        stateTiltBonus = 5.6 + Math.sin(t * 2.8) * 2.4;
      } else if (!s.greetActive && poseKey === 'think') {
        // Contemplative thinking tilt + slow chin-pondering rhythm
        waveSwing = Math.sin(t * 2.4) * 0.16;
        stateTiltBonus = -6.8 + Math.sin(t * 1.45) * 2.4;
      }

      const bodyScaleX = s.greetActive
        ? 1
        : (isSleeping ? 1.08 : live.bodyScaleX) + breathWave;
      const bodyScaleY = s.greetActive
        ? 1
        : (isSleeping ? 0.91 : live.bodyScaleY) - breathWave * 0.75;

      const dPath = buildMorphBodySvgPath(activeMorphVerts, {
        scaleX: bodyScaleX,
        scaleY: bodyScaleY,
        squish: s.greetActive ? 0 : s.squishPos,
        crownLagX: s.greetActive ? greetTiltDeg * -0.7 : s.crownLagX,
        crownLagY: s.greetActive ? 0 : s.crownLagY,
        armSway,
        waveSwing,
        climbPhase,
        climbStrength,
        ripplePhase: t * 2.2,
        rippleAmp: s.greetActive || isSleeping ? 0 : target.rippleAmp * 0.55 + totalBurst * 1.2,
      });

      patchSvgNode(bodyFillRef.current, { d: dPath });

      // Apply whole-character transform around MorphAiko bottom-center (120, 198)
      const RIG_SCALE = 0.94;
      const finalBodyX = s.greetActive ? 0 : bodyX;
      const finalBodyY = s.greetActive ? greetOffsetY : floatY;
      const finalTiltDeg = s.greetActive ? greetTiltDeg : clamp(tiltDeg + stateTiltBonus, -22, 22);
      patchSvgTransform(
        bodyGroupRef.current,
        finalBodyX,
        finalBodyY,
        finalTiltDeg,
        greetScaleX * RIG_SCALE,
        greetScaleY * RIG_SCALE,
        MORPH_ORIGIN_X,
        MORPH_ORIGIN_Y,
        { opacity: Number(greetBodyOpacity.toFixed(2)) }
      );

      // Ground shadow reacts smoothly to jump height, landing squish, and sleep drop-down
      const shScaleX =
        greetShadowScaleX !== null
          ? clamp(greetShadowScaleX, 0.2, 1.38)
          : isSleeping
            ? 1.26 + breathWave * 1.6
            : clamp(1 - finalBodyY * 0.011 + s.squishPos * 0.28, 0.65, 1.32);
      const shOp = Number(
        (clamp(0.88 - Math.max(0, -finalBodyY) * 0.015, 0.34, 0.94) * greetShadowOpMult).toFixed(2)
      );
      patchSvgTransform(shadowGroupRef.current, 120 + finalBodyX * 0.55, 232, 0, shScaleX, 1, 0, 0, {
        opacity: shOp,
      });

      // Smoothly update arm detail overlays (OvHangL/R & OvAkimbo) & legs (MorphLegL/R + StompFront)
      const ovAlpha = 1 - Math.exp(-12 * dt);
      const wantOvHang =
        !s.greetActive && !isClimbingClip && poseKey === 'rest' ? 1 : s.greetActive ? greetOvHangMult : 0;
      const wantOvAkimbo = !s.greetActive && poseKey === 'akimbo' ? 1 : 0;
      s.ovHangOp += (wantOvHang - s.ovHangOp) * ovAlpha;
      s.ovAkimboOp += (wantOvAkimbo - s.ovAkimboOp) * ovAlpha;

      const wantLegVis = s.greetActive ? greetLegVis : isSleeping ? 0 : 1;
      const wantLegRetractY = s.greetActive ? greetLegRetractY : isSleeping ? -18 : 0;
      const wantLegScaleY = s.greetActive ? greetLegScaleY : isSleeping ? 0.05 : 1;
      const wantStompMix = isFokusStomp ? 1 : 0;

      const legAlpha = 1 - Math.exp(-(isSleeping ? 7.5 : 13) * dt);
      s.legVis += (wantLegVis - s.legVis) * legAlpha;
      s.legRetractY += (wantLegRetractY - s.legRetractY) * legAlpha;
      s.legScaleY += (wantLegScaleY - s.legScaleY) * legAlpha;
      s.stompMix += (wantStompMix - s.stompMix) * ovAlpha;

      // Sync delicate arm sheen with armSway
      patchSvgTransform(ovHangLRef.current, MORPH_ORIGIN_X - armSway * 1.1, MORPH_ORIGIN_Y - armSway * 1.6, 0, 1, 1, 0, 0, {
        opacity: Number(s.ovHangOp.toFixed(2)),
      });
      patchSvgTransform(ovHangRRef.current, MORPH_ORIGIN_X + armSway * 1.1, MORPH_ORIGIN_Y - armSway * 1.6, 0, 1, 1, 0, 0, {
        opacity: Number(s.ovHangOp.toFixed(2)),
      });
      patchSvgNode(ovAkimboRef.current, { opacity: Number(s.ovAkimboOp.toFixed(2)) });

      // Legs: tucked cleanly at (100, 194) and (140, 194) with gentle sway
      const legSwayDeg = !s.greetActive && !isSleeping ? Math.sin(t * 1.65) * 3.2 : 0;
      const legLOp = Number(clamp(s.legVis, 0, 1).toFixed(2));
      const legROp = Number(clamp(s.legVis * (1 - s.stompMix), 0, 1).toFixed(2));
      const stompOp = Number(clamp(s.legVis * s.stompMix, 0, 1).toFixed(2));

      patchSvgTransform(footLRef.current, 100, 194 + s.legRetractY, legSwayDeg, 1, s.legScaleY, 0, 0, {
        opacity: legLOp,
      });
      patchSvgTransform(footRRef.current, 140, 194 + s.legRetractY, -legSwayDeg, 1, s.legScaleY, 0, 0, {
        opacity: legROp,
      });
      patchSvgTransform(
        footRStompRef.current,
        144 + stompFootX,
        194 + stompFootY,
        stompFootRot,
        stompFootScaleX,
        stompFootScaleY,
        0,
        0,
        { opacity: stompOp }
      );
      patchSvgTransform(stompDropRef.current, stompDropTx, stompDropTy, 0, 1, 1, 0, 0, {
        opacity: Number((stompDropOp * stompOp).toFixed(2)),
      });

      // Optics: CausticArc crossfade + Specular parallax (clamped cleanly inside silhouette!)
      const specBaseX = isSleeping ? 7.5 : 2.2;
      const specX = clamp(-finalTiltDeg * 0.28 - s.gazeX * 1.1 + s.crownLagX * 0.18 + specBaseX, isSleeping ? 5.5 : 0.4, isSleeping ? 9.5 : 4.2);
      const specY = clamp(-s.gazeY * 0.9 + s.crownLagY * 0.18, -2.5, 2.5);
      patchSvgTransform(specGroupRef.current, specX, specY, 0, 1, 1, 0, 0, {
        opacity: Number((s.greetActive ? greetCausticMult : 1).toFixed(2)),
      });
      const causticBaseOp = (s.greetActive ? greetCausticMult : 1) * 0.96;
      patchSvgNode(causticRef.current, {
        opacity: Number((causticBaseOp * (1 - s.stompMix)).toFixed(2)),
      });
      patchSvgNode(causticPose2Ref.current, {
        opacity: Number((causticBaseOp * s.stompMix).toFixed(2)),
      });

      // Face 2.5D head-turn parallax + secondary inertia lag + sleep face sink
      const faceTx = s.greetActive ? greetTiltDeg * 0.48 : s.gazeX * 4.0;
      const faceTy = s.greetActive
        ? 0
        : s.gazeY * 2.8 + s.squishPos * 6.5 + s.faceLagY + (isSleeping ? 8 : 0);
      patchSvgTransform(faceGroupRef.current, faceTx, faceTy, 0, 1, 1, 0, 0, {
        opacity: Number(greetFaceOpacity.toFixed(2)),
      });

      // Eyebrows (only shown on expressive states like fokus/sedih/catatan/listening/surprised, hidden in clean diam/senang/menyapa!)
      const showBrows =
        !s.greetActive &&
        pr.resolvedId !== 'diam' &&
        pr.resolvedId !== 'senang' &&
        pr.resolvedId !== 'menyapa' &&
        pr.resolvedId !== 'tidur';
      const brows = buildMorphBrows({
        browLiftL: live.browLiftL + s.gazeY * 1.2 - totalBurst * 2.0,
        browLiftR: live.browLiftR + s.gazeY * 1.2 - totalBurst * 2.0,
        browTiltL: live.browTiltL,
        browTiltR: live.browTiltR,
        browArch: live.browArch,
      });
      const browOp = showBrows ? 1 : 0;
      patchSvgNode(browLRef.current, { d: brows.left, opacity: browOp });
      patchSvgNode(browRRef.current, { d: brows.right, opacity: browOp });

      // Continuous eyelid + wink + crossfade eye rig
      const idleWink = t < s.idleWinkUntil ? 1 : 0;
      const winkL = clamp(Math.max(live.winkLeft, clipWinkL, idleWink, greetWinkL, menyapaWink), 0, 1);
      const smileArcL = clamp(Math.max(live.lowerLidSmile, winkL), 0, 1);
      const smileArcR = clamp(live.lowerLidSmile, 0, 1);
      const sleepArc = clamp((live.upperLid - 0.55) / 0.45, 0, 1);
      const dizzyOp = clamp(live.dizzySwirlOp, 0, 1);
      const angryLidOp = pr.resolvedId === 'fokus' ? 1 : 0;

      const openScaleYL = clamp(
        live.eyeScaleY *
          greetEyeScaleL *
          (1 - live.upperLid * 0.22) *
          (1 - blinkClosure * 0.92) *
          (1 - smileArcL * 0.92) *
          (1 - sleepArc * 0.94),
        0.01,
        1.35
      );
      const openScaleYR = clamp(
        live.eyeScaleY *
          greetEyeScaleR *
          (1 - live.upperLid * 0.22) *
          (1 - blinkClosure * 0.92) *
          (1 - smileArcR * 0.92) *
          (1 - sleepArc * 0.94),
        0.01,
        1.35
      );
      const openOpL = Number(
        (clamp(1 - Math.max(smileArcL, sleepArc, dizzyOp) * 1.15, 0, 1) * (greetEyeScaleL > 0.02 ? 1 : 0)).toFixed(2)
      );
      const openOpR = Number(
        (clamp(1 - Math.max(smileArcR, sleepArc, dizzyOp) * 1.15, 0, 1) * (greetEyeScaleR > 0.02 ? 1 : 0)).toFixed(2)
      );

      patchSvgTransform(eyeOpenLRef.current, 0, 0, 0, live.eyeScaleX * greetEyeScaleL, openScaleYL, EYE_LX, EYE_Y, {
        opacity: openOpL,
      });
      patchSvgTransform(eyeOpenRRef.current, 0, 0, 0, live.eyeScaleX * greetEyeScaleR, openScaleYR, EYE_RX, EYE_Y, {
        opacity: openOpR,
      });

      const px = s.gazeX * 3.2;
      const py = s.gazeY * 2.6;
      patchSvgTransform(pupilLRef.current, px, py);
      patchSvgTransform(pupilRRef.current, px, py);

      const spOp = Number(live.sparkleOp.toFixed(2));
      const lvOp = Number(live.loveHeartOp.toFixed(2));
      const trOp = Number((live.sadTearOp * 0.85).toFixed(2));
      patchSvgNode(sparkleLRef.current, { opacity: spOp });
      patchSvgNode(sparkleRRef.current, { opacity: spOp });
      patchSvgNode(loveLRef.current, { opacity: lvOp });
      patchSvgNode(loveRRef.current, { opacity: lvOp });
      patchSvgNode(tearSheenLRef.current, { opacity: trOp });
      patchSvgNode(tearSheenRRef.current, { opacity: trOp });
      patchSvgNode(angryLidLRef.current, { opacity: angryLidOp });
      patchSvgNode(angryLidRRef.current, { opacity: angryLidOp });

      patchSvgNode(happyArcLRef.current, { opacity: Number(smileArcL.toFixed(2)) });
      patchSvgNode(happyArcRRef.current, { opacity: Number(smileArcR.toFixed(2)) });
      patchSvgNode(sleepArcLRef.current, { opacity: Number(sleepArc.toFixed(2)) });
      patchSvgNode(sleepArcRRef.current, { opacity: Number(sleepArc.toFixed(2)) });

      const swirlDeg = (t * 250) % 360;
      const dizzyNum = Number(dizzyOp.toFixed(2));
      patchSvgTransform(dizzyLRef.current, EYE_LX, EYE_Y, swirlDeg, 1, 1, 0, 0, { opacity: dizzyNum });
      patchSvgTransform(dizzyRRef.current, EYE_RX, EYE_Y, -swirlDeg, 1, 1, 0, 0, { opacity: dizzyNum });

      // Continuous parametric mouth + lip-sync (centered at y=132)
      let mOpen = clamp(live.mouthOpen + clipMouthBoost * 0.55, 0, 1);
      let mWidth = live.mouthWidth;
      let mSmile = live.mouthSmile;
      if (pr.isSpeaking || pr.resolvedId === 'speaking') {
        const lip = computeContinuousLipSync(t);
        mOpen = clamp(lip.openDelta, 0, 1);
        mWidth = live.mouthWidth * lip.widthMult;
        mSmile = clamp(live.mouthSmile + lip.smileDelta, -1, 1);
      }
      const mouth = buildParametricMouth({
        mouthWidth: mWidth * 0.9,
        mouthSmile: mSmile,
        mouthOpen: mOpen,
        mouthYOffset: live.mouthYOffset - 4,
      });
      patchSvgNode(mouthStrokeRef.current, {
        d: mouth.strokePath,
        opacity: Number((mouth.strokeOpacity * greetMouthMult).toFixed(2)),
      });
      patchSvgNode(mouthFillRef.current, {
        d: mouth.fillPath,
        opacity: Number((mouth.fillOpacity * greetMouthMult).toFixed(2)),
      });
      patchSvgNode(mouthTongueRef.current, {
        d: mouth.tonguePath,
        opacity: Number((mouth.fillOpacity * 0.8 * greetMouthMult).toFixed(2)),
      });

      // Sleep breath bubble pulsing right beside sleeping mouth
      const sleepBubbleScale = isSleeping ? 0.55 + (Math.sin(t * 1.55) + 1) * 0.45 : 0.01;
      patchSvgTransform(sleepBubbleRef.current, 130, 141, 0, sleepBubbleScale, sleepBubbleScale, 0, 0, {
        opacity: isSleeping ? 0.88 : 0,
      });

      // Cheeks & tear bead (hidden completely during raindrop fall!)
      const cheekVis = greetFaceOpacity * greetBlushMult;
      patchSvgNode(aquaCheekRef.current, { opacity: Number((live.aquaBlushOp * cheekVis).toFixed(2)) });
      patchSvgNode(roseCheekRef.current, { opacity: Number((live.roseBlushOp * cheekVis).toFixed(2)) });
      const tearY = Number((128 + ((t * 15) % 18)).toFixed(1));
      patchSvgNode(tearDropRef.current, {
        cy: tearY,
        opacity: Number((live.sadTearOp * 0.88).toFixed(2)),
      });

      // Foreground/background FX particles (rings, drops, glints, hearts, sleep Zzz)
      const fx = greetSuppressAmbient ? [] : computeWaterFxParticles(target.fx, t, totalBurst);
      const rings = fx.filter((p) => p.kind === 'ring');
      const drops = fx.filter((p) => p.kind === 'drop' || p.kind === 'bubble');
      const glints = fx.filter((p) => p.kind === 'glint');
      const hearts = fx.filter((p) => p.kind === 'heart');
      const zs = fx.filter((p) => p.kind === 'z');

      for (let i = 0; i < ringRefs.length; i++) {
        const pt = rings[i];
        patchSvgNode(
          ringRefs[i].current,
          pt
            ? { cx: Number(pt.cx.toFixed(1)), cy: Number(pt.cy.toFixed(1)), r: Number(pt.r.toFixed(1)), opacity: Number((pt.opacity * 0.45).toFixed(2)) }
            : { opacity: 0 }
        );
      }
      for (let i = 0; i < dropRefs.length; i++) {
        const pt = drops[i];
        patchSvgNode(
          dropRefs[i].current,
          pt
            ? { cx: Number(pt.cx.toFixed(1)), cy: Number(pt.cy.toFixed(1)), r: Number(pt.r.toFixed(1)), opacity: Number(pt.opacity.toFixed(2)) }
            : { opacity: 0 }
        );
      }
      for (let i = 0; i < glintRefs.length; i++) {
        const pt = glints[i];
        if (pt) {
          patchSvgTransform(glintRefs[i].current, pt.cx, pt.cy, pt.rotation || 0, pt.r / 7, pt.r / 7, 0, 0, {
            opacity: Number(pt.opacity.toFixed(2)),
          });
        } else {
          patchSvgNode(glintRefs[i].current, { opacity: 0 });
        }
      }
      for (let i = 0; i < heartRefs.length; i++) {
        const pt = hearts[i];
        if (pt) {
          const sc = pt.scale || 1;
          patchSvgTransform(heartRefs[i].current, pt.cx, pt.cy, 0, sc, sc, 0, 0, { opacity: Number(pt.opacity.toFixed(2)) });
        } else {
          patchSvgNode(heartRefs[i].current, { opacity: 0 });
        }
      }
      for (let i = 0; i < zRefs.length; i++) {
        const pt = zs[i];
        if (pt) {
          const sc = pt.scale || 1;
          // Shift Zzz slightly lower so they float cleanly above dropped sleeping body!
          patchSvgTransform(zRefs[i].current, pt.cx, pt.cy + (isSleeping ? 24 : 0), 0, sc, sc, 0, 0, {
            opacity: Number(pt.opacity.toFixed(2)),
          });
        } else {
          patchSvgNode(zRefs[i].current, { opacity: 0 });
        }
      }

      // 4-Layer Liquid Landing Splash
      const useManual = s.manualSplashAge >= 0;
      const splashAge = useManual ? s.manualSplashAge : rhythmicSplashAge;
      const splashStrength = useManual ? s.manualSplashStrength : rhythmicSplashStrength;
      const splashCenterX = useManual ? s.manualSplashX : SPLASH_CENTER_X + bodyX * 0.35;
      const sp = computeWaterSplashFrame(splashAge, splashStrength, splashCenterX, SPLASH_FLOOR_Y);

      patchSvgNode(splashPuddleRef.current, { d: sp.puddlePath, opacity: Number(sp.puddleOpacity.toFixed(2)) });
      patchSvgNode(splashSheenRef.current, { d: sp.puddleSheenPath, opacity: Number(sp.puddleSheenOpacity.toFixed(2)) });
      patchSvgNode(splashCrownLRef.current, { d: sp.crownLeftPath, opacity: Number(sp.crownOpacity.toFixed(2)) });
      patchSvgNode(splashCrownRRef.current, { d: sp.crownRightPath, opacity: Number(sp.crownOpacity.toFixed(2)) });

      for (let i = 0; i < splashRippleRefs.length; i++) {
        const rp = sp.ripples[i];
        patchSvgNode(splashRippleRefs[i].current, {
          cx: Number(rp.cx.toFixed(1)),
          cy: Number(rp.cy.toFixed(1)),
          rx: Number(rp.rx.toFixed(1)),
          ry: Number(rp.ry.toFixed(1)),
          opacity: Number(rp.opacity.toFixed(2)),
        });
      }
      for (let i = 0; i < splashSpeckRefs.length; i++) {
        const sk = sp.specks[i];
        patchSvgNode(splashSpeckRefs[i].current, {
          cx: Number(sk.cx.toFixed(1)),
          cy: Number(sk.cy.toFixed(1)),
          rx: Number(sk.rx.toFixed(1)),
          ry: Number(sk.ry.toFixed(1)),
          opacity: Number(sk.opacity.toFixed(2)),
        });
      }
      for (let i = 0; i < splashDropRefs.length; i++) {
        const dr = sp.drops[i];
        if (dr && dr.opacity > 0.01) {
          patchSvgTransform(splashDropRefs[i].current, dr.x, dr.y, dr.rotDeg, dr.scaleX, dr.scaleY, 0, 0, {
            opacity: Number(dr.opacity.toFixed(2)),
          });
        } else {
          patchSvgNode(splashDropRefs[i].current, { opacity: 0 });
        }
      }

      rafId = requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (rafId !== null) return;
      simRef.current.prevMs = 0;
      rafId = requestAnimationFrame(step);
    };
    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    if (active) startLoop();
    const sub = AppState.addEventListener('change', (next) => {
      active = next !== 'background';
      if (active) startLoop();
      else stopLoop();
    });

    return () => {
      stopLoop();
      sub.remove();
    };
  }, []);

  const initialPaths = useMemo(() => {
    const bodyD = buildMorphBodySvgPath(
      momentTrigger === 'greet' ? MORPH_BODY_SHAPES.dropBead : MORPH_BODY_SHAPES[initialMorphKey]
    );
    const brows = buildMorphBrows(initialTarget);
    const mouth = buildParametricMouth({
      mouthWidth: initialTarget.mouthWidth * 0.9,
      mouthSmile: initialTarget.mouthSmile,
      mouthOpen: initialTarget.mouthOpen,
      mouthYOffset: initialTarget.mouthYOffset - 4,
    });
    return { bodyD, brows, mouth };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderedHeight = Math.round(size * (VB_H / VB_W));
  const isGreetStage = momentTrigger === 'greet';
  const skyExtraVb = isGreetStage ? 320 : 0;
  const skyExtraPx = isGreetStage ? Math.round(size * (skyExtraVb / VB_W)) : 0;

  const handlePress = () => {
    triggerHaptic('light');
    playClip(actionClip || 'pokeJelly');
    onPress?.();
  };

  const content = (
    <View style={[styles.wrap, { width: size, height: renderedHeight, overflow: 'visible' }]}>
      <Svg
        width={size}
        height={renderedHeight + skyExtraPx}
        viewBox={`0 ${-skyExtraVb} ${VB_W} ${VB_H + skyExtraVb}`}
        style={isGreetStage ? { position: 'absolute', bottom: 0, left: 0 } : undefined}
        pointerEvents={isGreetStage ? 'none' : 'auto'}
      >
        <Defs>
          <LinearGradient id={`fwake_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#E0F7FF" stopOpacity={0} />
            <Stop offset="55%" stopColor="#7DD3FC" stopOpacity={0.55} />
            <Stop offset="100%" stopColor="#BAE6FD" stopOpacity={0} />
          </LinearGradient>

          {/* Exact MorphBody vertical liquid gradient from new design */}
          <LinearGradient id={`mbFill_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#F2FCFF" stopOpacity={1} />
            <Stop offset="26%" stopColor="#C4EFFE" stopOpacity={1} />
            <Stop offset="54%" stopColor="#87D9FA" stopOpacity={1} />
            <Stop offset="76%" stopColor="#48BDF6" stopOpacity={1} />
            <Stop offset="92%" stopColor="#1C82EE" stopOpacity={1} />
            <Stop offset="100%" stopColor="#0E62C6" stopOpacity={1} />
          </LinearGradient>

          {/* Exact MorphBody outer cerulean gradient outline */}
          <LinearGradient id={`mbStroke_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#5AB4EC" stopOpacity={1} />
            <Stop offset="52%" stopColor="#2484E3" stopOpacity={1} />
            <Stop offset="100%" stopColor="#1458B8" stopOpacity={1} />
          </LinearGradient>

          {/* Exact stubby leg vertical liquid gradient */}
          <LinearGradient id={`legGrad_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#1562CE" stopOpacity={1} />
            <Stop offset="34%" stopColor="#278CE8" stopOpacity={1} />
            <Stop offset="72%" stopColor="#5AC6F8" stopOpacity={1} />
            <Stop offset="100%" stopColor="#9EE9FE" stopOpacity={1} />
          </LinearGradient>

          {/* Plump front-facing stomp leg fill & top-fading outline */}
          <LinearGradient id={`stompFill_${uid}`} x1="40%" y1="0%" x2="60%" y2="100%">
            <Stop offset="0%" stopColor="#2B95F0" stopOpacity={1} />
            <Stop offset="36%" stopColor="#4EC1F7" stopOpacity={1} />
            <Stop offset="70%" stopColor="#32A1F2" stopOpacity={1} />
            <Stop offset="100%" stopColor="#1977E4" stopOpacity={1} />
          </LinearGradient>
          <LinearGradient id={`stompStroke_${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#227CE0" stopOpacity={0} />
            <Stop offset="28%" stopColor="#1B68CC" stopOpacity={1} />
            <Stop offset="100%" stopColor="#1458B8" stopOpacity={1} />
          </LinearGradient>

          <RadialGradient id={`sh_${uid}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={onDark ? '#0B2447' : '#1E3A5F'} stopOpacity={onDark ? 0.36 : 0.22} />
            <Stop offset="70%" stopColor={onDark ? '#1E3A5F' : '#60A5FA'} stopOpacity={0.08} />
            <Stop offset="100%" stopColor="#60A5FA" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Subtle Background Ripple Rings */}
        {ringRefs.map((ref, idx) => (
          <Circle
            key={`rg-${idx}`}
            ref={ref}
            cx={120}
            cy={124}
            r={82}
            fill="none"
            stroke={onDark ? '#BAE6FD' : '#38BDF8'}
            strokeWidth={1.2}
            opacity={0}
          />
        ))}

        {/* Ground Shadow */}
        <G ref={shadowGroupRef} transform="translate(120, 232)" opacity={isGreetStage ? 0 : 1}>
          <Ellipse cx={0} cy={0} rx={50} ry={9.5} fill={`url(#sh_${uid})`} />
        </G>

        {/* 4-Layer Ground Splash (Ripples, Puddle, Sheen, Specks) */}
        {splashRippleRefs.map((ref, idx) => (
          <Ellipse
            key={`sr-${idx}`}
            ref={ref}
            cx={SPLASH_CENTER_X}
            cy={SPLASH_FLOOR_Y + 1}
            rx={24}
            ry={5}
            fill="none"
            stroke={onDark ? '#BAE6FD' : '#38BDF8'}
            strokeWidth={1.5}
            opacity={0}
          />
        ))}
        <Path ref={splashPuddleRef} d="M120,214 Z" fill={onDark ? '#38BDF8' : '#56C4FF'} stroke="#FFFFFF" strokeWidth={1.1} opacity={0} />
        <Path ref={splashSheenRef} d="M120,214 Z" fill="#FFFFFF" opacity={0} />
        {splashSpeckRefs.map((ref, idx) => (
          <Ellipse key={`sk-${idx}`} ref={ref} cx={SPLASH_CENTER_X} cy={SPLASH_FLOOR_Y} rx={4} ry={1.5} fill="#38BDF8" stroke="#FFFFFF" strokeWidth={0.7} opacity={0} />
        ))}

        {/* Sky-High Raindrop Fall FX */}
        {isGreetStage ? (
          <>
            <G ref={fallHaloRef} opacity={0}>
              <Circle cx={0} cy={0} r={22} fill="none" stroke="#7DD3FC" strokeWidth={1.6} />
            </G>
            <G ref={fallWakeRef} opacity={0}>
              <Path d="M0,-92 C5,-46 10,-12 9,2 C6,10 -6,10 -9,2 C-10,-12 -5,-46 0,-92 Z" fill={`url(#fwake_${uid})`} />
            </G>
            {fallBeadRefs.map((ref, idx) => (
              <G key={`fb-${idx}`} ref={ref} opacity={0}>
                <Path d={TEARDROP_SPLASH_PATH} fill={idx === 0 ? '#BAE6FD' : '#E0F7FF'} stroke="#FFFFFF" strokeWidth={0.8} />
              </G>
            ))}
          </>
        ) : null}

        {/* ================================================================ */}
        {/* MAIN NEW MORPHAIKO CHARACTER (1-Piece Seamless Body + Stubby Feet) */}
        {/* ================================================================ */}
        <G ref={bodyGroupRef} opacity={isGreetStage ? 0 : 1}>
          {/* Plump Stubby Legs (tucked cleanly behind MorphBody bottom curve) */}
          <G ref={footLRef} transform="translate(100, 194)" opacity={isGreetStage || resolvedId === 'tidur' ? 0 : 1}>
            <Path d={MORPH_OPTICS_SVG.legLShape} fill={`url(#legGrad_${uid})`} stroke="#1458B8" strokeWidth={3.9} strokeLinejoin="round" />
            <Path d={MORPH_OPTICS_SVG.legLShine} fill="none" stroke="#D4F8FF" strokeWidth={3.4} strokeLinecap="round" opacity={0.68} />
          </G>
          <G ref={footRRef} transform="translate(140, 194)" opacity={isGreetStage || resolvedId === 'tidur' ? 0 : 1}>
            <Path d={MORPH_OPTICS_SVG.legRShape} fill={`url(#legGrad_${uid})`} stroke="#1458B8" strokeWidth={3.9} strokeLinejoin="round" />
            <Path d={MORPH_OPTICS_SVG.legRShine} fill="none" stroke="#D4F8FF" strokeWidth={3.4} strokeLinecap="round" opacity={0.68} />
          </G>

          {/* ONE-PIECE SEAMLESS MORPHBODY (Body + Arms in ONE continuous cubic Bézier silhouette!) */}
          <Path
            ref={bodyFillRef}
            d={initialPaths.bodyD}
            fill={`url(#mbFill_${uid})`}
            stroke={`url(#mbStroke_${uid})`}
            strokeWidth={4.0}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Delicate Translucent Resting-Arm Dimple & Gloss Sheen (moves with arm sway!) */}
          <G ref={ovHangLRef} transform="translate(120, 198)" opacity={initialMorphKey === 'rest' && !isGreetStage ? 1 : 0}>
            <Path d={MORPH_OPTICS_SVG.ovHangLCrease} fill="none" stroke="#207BE0" strokeWidth={2.1} strokeLinecap="round" opacity={0.22} />
            <Path d={MORPH_OPTICS_SVG.ovHangLSheen} fill="none" stroke="#E6FCFF" strokeWidth={2.7} strokeLinecap="round" opacity={0.42} />
          </G>
          <G ref={ovHangRRef} transform="translate(120, 198)" opacity={initialMorphKey === 'rest' && !isGreetStage ? 1 : 0}>
            <Path d={MORPH_OPTICS_SVG.ovHangRCrease} fill="none" stroke="#207BE0" strokeWidth={2.1} strokeLinecap="round" opacity={0.22} />
            <Path d={MORPH_OPTICS_SVG.ovHangRSheen} fill="none" stroke="#E6FCFF" strokeWidth={2.7} strokeLinecap="round" opacity={0.42} />
          </G>

          {/* Akimbo Hands-on-Hips Creases & Elbow Sheen (shown on `fokus` / `mengingatkan`) */}
          <G ref={ovAkimboRef} transform="translate(120, 198)" opacity={initialMorphKey === 'akimbo' && !isGreetStage ? 1 : 0}>
            <Path d={MORPH_OPTICS_SVG.ovAkimboSheenL} fill="none" stroke="#E4FCFF" strokeWidth={3.4} strokeLinecap="round" opacity={0.62} />
            <Path d={MORPH_OPTICS_SVG.ovAkimboSheenR} fill="none" stroke="#E4FCFF" strokeWidth={3.4} strokeLinecap="round" opacity={0.62} />
            <Path d={MORPH_OPTICS_SVG.ovAkimboCreaseL} fill="none" stroke="#1760C4" strokeWidth={3.2} strokeLinecap="round" />
            <Path d={MORPH_OPTICS_SVG.ovAkimboNotchL1} fill="none" stroke="#1760C4" strokeWidth={2.8} strokeLinecap="round" />
            <Path d={MORPH_OPTICS_SVG.ovAkimboNotchL2} fill="none" stroke="#1760C4" strokeWidth={2.6} strokeLinecap="round" />
            <Path d={MORPH_OPTICS_SVG.ovAkimboCreaseR} fill="none" stroke="#1760C4" strokeWidth={3.2} strokeLinecap="round" />
            <Path d={MORPH_OPTICS_SVG.ovAkimboNotchR1} fill="none" stroke="#1760C4" strokeWidth={2.8} strokeLinecap="round" />
            <Path d={MORPH_OPTICS_SVG.ovAkimboNotchR2} fill="none" stroke="#1760C4" strokeWidth={2.6} strokeLinecap="round" />
          </G>

          {/* Signature Glossy White Bottom Caustic Rim (full U-curve vs Pose 2 stomp curve) */}
          <Path
            ref={causticRef}
            d={MORPH_OPTICS_SVG.causticArc}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3.8}
            strokeLinecap="round"
            opacity={isGreetStage ? 0 : 0.96}
          />
          <Path
            ref={causticPose2Ref}
            d={MORPH_OPTICS_SVG.causticArcPose2}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3.8}
            strokeLinecap="round"
            opacity={0}
          />

          {/* Crisp Upper-Left Liquid Specular Highlights */}
          <G ref={specGroupRef}>
            <Path d={MORPH_OPTICS_SVG.specularMain} fill="#FFFFFF" opacity={0.86} />
            <Ellipse
              cx={MORPH_OPTICS_SVG.specularGlint.cx}
              cy={MORPH_OPTICS_SVG.specularGlint.cy}
              rx={MORPH_OPTICS_SVG.specularGlint.rx}
              ry={MORPH_OPTICS_SVG.specularGlint.ry}
              fill="#FFFFFF"
              opacity={0.82}
              transform={`rotate(${MORPH_OPTICS_SVG.specularGlint.rotDeg} ${MORPH_OPTICS_SVG.specularGlint.cx} ${MORPH_OPTICS_SVG.specularGlint.cy})`}
            />
          </G>

          {/* Soft Cheeks + Tear Bead */}
          <G ref={aquaCheekRef} opacity={initialTarget.aquaBlushOp}>
            <Ellipse cx={83} cy={130} rx={11.5} ry={5.2} fill="#96EBFF" />
            <Ellipse cx={157} cy={130} rx={11.5} ry={5.2} fill="#96EBFF" />
          </G>
          <G ref={roseCheekRef} opacity={initialTarget.roseBlushOp}>
            <Ellipse cx={83} cy={130} rx={8.5} ry={4.2} fill="#FDA4AF" />
            <Ellipse cx={157} cy={130} rx={8.5} ry={4.2} fill="#FDA4AF" />
          </G>
          <Circle ref={tearDropRef} cx={89} cy={132} r={2.8} fill="#E0F7FF" opacity={0} />

          {/* Plump 3/4 Front-Facing Stomping Right Foot (`fokus` — layers cleanly IN FRONT of lower belly!) */}
          <G ref={footRStompRef} transform="translate(144, 194)" opacity={0}>
            <Path d={MORPH_OPTICS_SVG.stompFill} fill={`url(#stompFill_${uid})`} />
            <Path
              d={MORPH_OPTICS_SVG.stompOutline}
              fill="none"
              stroke={`url(#stompStroke_${uid})`}
              strokeWidth={3.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d={MORPH_OPTICS_SVG.stompToeCrease} fill="none" stroke="#1760C4" strokeWidth={2.2} strokeLinecap="round" opacity={0.48} />
            <Path d={MORPH_OPTICS_SVG.stompKneeShine} fill="none" stroke="#D8F8FF" strokeWidth={3.6} strokeLinecap="round" opacity={0.78} />
            <Path d={MORPH_OPTICS_SVG.stompToeShine} fill="none" stroke="#C4F3FF" strokeWidth={2.8} strokeLinecap="round" opacity={0.72} />
            <G ref={stompDropRef} opacity={0}>
              <Path d={MORPH_OPTICS_SVG.stompDrop} fill="#B0ECFF" stroke="#46A6EE" strokeWidth={1.6} strokeLinejoin="round" />
            </G>
          </G>

          {/* Cute MorphAiko Face Group */}
          <G ref={faceGroupRef}>
            <Path ref={browLRef} d={initialPaths.brows.left} fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />
            <Path ref={browRRef} d={initialPaths.brows.right} fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />

            {/* LEFT EYE */}
            <G ref={eyeOpenLRef}>
              <Ellipse cx={EYE_LX} cy={EYE_Y} rx={8.6} ry={11.8} fill={INK_DARK} />
              <G ref={pupilLRef}>
                <Circle cx={EYE_LX - 2.8} cy={EYE_Y - 4.2} r={3.2} fill="#FFFFFF" />
                <Circle cx={EYE_LX + 2.6} cy={EYE_Y + 4.4} r={1.5} fill="#9EE9FE" opacity={0.72} />
                <Path
                  ref={sparkleLRef}
                  d={`M${EYE_LX - 2.5},${EYE_Y - 8.5} Q${EYE_LX - 1},${EYE_Y - 4} ${EYE_LX + 3.5},${EYE_Y - 2.5} Q${EYE_LX - 1},${EYE_Y - 1} ${EYE_LX - 2.5},${EYE_Y + 3.5} Q${EYE_LX - 4},${EYE_Y - 1} ${EYE_LX - 8.5},${EYE_Y - 2.5} Q${EYE_LX - 4},${EYE_Y - 4} ${EYE_LX - 2.5},${EYE_Y - 8.5} Z`}
                  fill="#FFFFFF"
                  opacity={initialTarget.sparkleOp}
                />
                <Path
                  ref={loveLRef}
                  d={`M${EYE_LX},${EYE_Y + 5} C${EYE_LX - 6.5},${EYE_Y - 1} ${EYE_LX - 6},${EYE_Y - 8} ${EYE_LX},${EYE_Y - 3.5} C${EYE_LX + 6},${EYE_Y - 8} ${EYE_LX + 6.5},${EYE_Y - 1} ${EYE_LX},${EYE_Y + 5} Z`}
                  fill="#93E5FF"
                  opacity={initialTarget.loveHeartOp}
                />
              </G>
              <Ellipse ref={tearSheenLRef} cx={EYE_LX + 1} cy={EYE_Y + 8} rx={5.2} ry={2.5} fill="#BAE6FD" opacity={0} />
              <Path ref={angryLidLRef} d={`M${EYE_LX - 10},${EYE_Y + 6} Q${EYE_LX},${EYE_Y + 5.5} ${EYE_LX + 9},${EYE_Y + 8.5}`} fill="none" stroke={INK_STROKE} strokeWidth={3.0} strokeLinecap="round" opacity={0} />
            </G>
            <Path ref={happyArcLRef} d={`M${EYE_LX - 10.5},${EYE_Y + 3} Q${EYE_LX},${EYE_Y - 9} ${EYE_LX + 10.5},${EYE_Y + 3}`} fill="none" stroke={INK_STROKE} strokeWidth={3.5} strokeLinecap="round" opacity={initialTarget.lowerLidSmile} />
            <Path ref={sleepArcLRef} d={`M${EYE_LX - 10},${EYE_Y + 1} Q${EYE_LX},${EYE_Y + 9} ${EYE_LX + 10},${EYE_Y + 1}`} fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />
            <G ref={dizzyLRef} opacity={0}>
              <Circle cx={0} cy={0} r={9.5} fill="none" stroke={INK_STROKE} strokeWidth={2.4} strokeDasharray="15 6" />
              <Circle cx={0} cy={0} r={4.6} fill="none" stroke={INK_STROKE} strokeWidth={2.2} strokeDasharray="8 4" />
              <Circle cx={0} cy={0} r={1.6} fill={INK_DARK} />
            </G>

            {/* RIGHT EYE */}
            <G ref={eyeOpenRRef}>
              <Ellipse cx={EYE_RX} cy={EYE_Y} rx={8.6} ry={11.8} fill={INK_DARK} />
              <G ref={pupilRRef}>
                <Circle cx={EYE_RX - 2.8} cy={EYE_Y - 4.2} r={3.2} fill="#FFFFFF" />
                <Circle cx={EYE_RX + 2.6} cy={EYE_Y + 4.4} r={1.5} fill="#9EE9FE" opacity={0.72} />
                <Path
                  ref={sparkleRRef}
                  d={`M${EYE_RX - 2.5},${EYE_Y - 8.5} Q${EYE_RX - 1},${EYE_Y - 4} ${EYE_RX + 3.5},${EYE_Y - 2.5} Q${EYE_RX - 1},${EYE_Y - 1} ${EYE_RX - 2.5},${EYE_Y + 3.5} Q${EYE_RX - 4},${EYE_Y - 1} ${EYE_RX - 8.5},${EYE_Y - 2.5} Q${EYE_RX - 4},${EYE_Y - 4} ${EYE_RX - 2.5},${EYE_Y - 8.5} Z`}
                  fill="#FFFFFF"
                  opacity={initialTarget.sparkleOp}
                />
                <Path
                  ref={loveRRef}
                  d={`M${EYE_RX},${EYE_Y + 5} C${EYE_RX - 6.5},${EYE_Y - 1} ${EYE_RX - 6},${EYE_Y - 8} ${EYE_RX},${EYE_Y - 3.5} C${EYE_RX + 6},${EYE_Y - 8} ${EYE_RX + 6.5},${EYE_Y - 1} ${EYE_RX},${EYE_Y + 5} Z`}
                  fill="#93E5FF"
                  opacity={initialTarget.loveHeartOp}
                />
              </G>
              <Ellipse ref={tearSheenRRef} cx={EYE_RX + 1} cy={EYE_Y + 8} rx={5.2} ry={2.5} fill="#BAE6FD" opacity={0} />
              <Path ref={angryLidRRef} d={`M${EYE_RX - 9},${EYE_Y + 8.5} Q${EYE_RX},${EYE_Y + 5.5} ${EYE_RX + 10},${EYE_Y + 6}`} fill="none" stroke={INK_STROKE} strokeWidth={3.0} strokeLinecap="round" opacity={0} />
            </G>
            <Path ref={happyArcRRef} d={`M${EYE_RX - 10.5},${EYE_Y + 3} Q${EYE_RX},${EYE_Y - 9} ${EYE_RX + 10.5},${EYE_Y + 3}`} fill="none" stroke={INK_STROKE} strokeWidth={3.5} strokeLinecap="round" opacity={initialTarget.lowerLidSmile} />
            <Path ref={sleepArcRRef} d={`M${EYE_RX - 10},${EYE_Y + 1} Q${EYE_RX},${EYE_Y + 9} ${EYE_RX + 10},${EYE_Y + 1}`} fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />
            <G ref={dizzyRRef} opacity={0}>
              <Circle cx={0} cy={0} r={9.5} fill="none" stroke={INK_STROKE} strokeWidth={2.4} strokeDasharray="15 6" />
              <Circle cx={0} cy={0} r={4.6} fill="none" stroke={INK_STROKE} strokeWidth={2.2} strokeDasharray="8 4" />
              <Circle cx={0} cy={0} r={1.6} fill={INK_DARK} />
            </G>

            {/* Continuous Parametric Mouth & Lip-Sync */}
            <Path ref={mouthFillRef} d={initialPaths.mouth.fillPath} fill={INK_DARK} opacity={initialPaths.mouth.fillOpacity} />
            <Path ref={mouthTongueRef} d={initialPaths.mouth.tonguePath} fill="#7DD3FC" opacity={initialPaths.mouth.fillOpacity * 0.8} />
            <Path ref={mouthStrokeRef} d={initialPaths.mouth.strokePath} fill="none" stroke={INK_STROKE} strokeWidth={3.3} strokeLinecap="round" opacity={initialPaths.mouth.strokeOpacity} />

            {/* Cozy Sleep Breath Bubble (visible in `tidur`) */}
            <G ref={sleepBubbleRef} transform="translate(130, 141)" opacity={0}>
              <Circle cx={0} cy={0} r={7.5} fill="#D6F4FF" fillOpacity={0.55} stroke="#FFFFFF" strokeWidth={1.6} />
              <Circle cx={-2.5} cy={-2.5} r={2} fill="#FFFFFF" opacity={0.9} />
            </G>
          </G>
        </G>

        {/* Foreground FX Pools */}
        {dropRefs.map((ref, idx) => (
          <Circle key={`dr-${idx}`} ref={ref} cx={120} cy={120} r={4} fill="#87D9FA" stroke="#FFFFFF" strokeWidth={1.15} opacity={0} />
        ))}
        {glintRefs.map((ref, idx) => (
          <G key={`gl-${idx}`} ref={ref} opacity={0}>
            <Path d="M0,-7 Q1.1,-1.1 7,0 Q1.1,1.1 0,7 Q-1.1,1.1 -7,0 Q-1.1,-1.1 0,-7 Z" fill={onDark ? '#E0F7FF' : '#38BDF8'} />
          </G>
        ))}
        {heartRefs.map((ref, idx) => (
          <G key={`ht-${idx}`} ref={ref} opacity={0}>
            <Path d="M0,6 C-8,0 -8,-7 -3.5,-7 C-1.2,-7 0,-5.2 0,-4.2 C0,-5.2 1.2,-7 3.5,-7 C8,-7 8,0 0,6 Z" fill="#7DD3FC" stroke="#FFFFFF" strokeWidth={1} />
          </G>
        ))}
        {zRefs.map((ref, idx) => (
          <G key={`zz-${idx}`} ref={ref} opacity={0}>
            <SvgText x={0} y={0} fill={onDark ? '#BAE6FD' : '#1E6CE0'} fontSize={14} fontWeight="700">
              {idx === 2 ? 'Z' : 'z'}
            </SvgText>
          </G>
        ))}

        {/* Foreground Splash Crown & Ballistic Teardrops */}
        <Path ref={splashCrownLRef} d="M120,214 Z" fill="#48BDF6" stroke="#FFFFFF" strokeWidth={1.15} opacity={0} />
        <Path ref={splashCrownRRef} d="M120,214 Z" fill="#48BDF6" stroke="#FFFFFF" strokeWidth={1.15} opacity={0} />
        {splashDropRefs.map((ref, idx) => (
          <G key={`sd-${idx}`} ref={ref} opacity={0}>
            <Path d={TEARDROP_SPLASH_PATH} fill="#48BDF6" stroke="#FFFFFF" strokeWidth={1.05} />
            <Circle cx={-1.1} cy={-1.8} r={1.2} fill="#FFFFFF" opacity={0.9} />
          </G>
        ))}
      </Svg>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={{ overflow: 'visible' }}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={{ overflow: 'visible' }}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
