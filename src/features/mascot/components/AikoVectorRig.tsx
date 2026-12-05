import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Svg, {
  G,
  Path,
  Circle,
  Ellipse,
  Rect,
  Text as SvgText,
  Defs,
  ClipPath,
  RadialGradient,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import { AikoMood, AikoPose } from '../services/aikoBrain';
import { triggerHaptic } from '../../../shared/utils/haptics';
import {
  getWaterOpticsPalette,
  IMPACT_PANCAKE_MORPH_POINTS,
  lerpDropletControlPoints,
  RAINDROP_MORPH_POINTS,
  WATER_BODY_MORPHS,
  WATER_OPTICAL_PATHS,
} from '../assets/waterBodyMorphs';
import {
  AikoRigStateId,
  applyDeadlineAnnoyance,
  approachParametricValues,
  buildParametricBrows,
  buildParametricDropletPath,
  buildParametricMouth,
  cloneParametricValues,
  computeContinuousLipSync,
  PARAMETRIC_POSES,
  resolveParametricStateId,
} from '../assets/aikoParametricRig';
import { AikoActionClipId, sampleActionClip } from '../assets/aikoActionClips';
import { computeWaterFxParticles } from '../assets/aikoFxAssets';
import {
  computeWaterSplashFrame,
  sampleMoodMotion,
  sampleRhythmicHopCycle,
  SPLASH_CENTER_X,
  SPLASH_FLOOR_Y,
  TEARDROP_SPLASH_PATH,
} from '../assets/waterSplashAssets';
import { patchSvgNode, patchSvgTransform } from '../assets/svgPatchUtils';

const VB_W = 240;
const VB_H = 256;
const INK_DARK = '#0B1328';
const INK_STROKE = '#0C1730';

export interface AikoVectorRigProps {
  size?: number;
  pose?: AikoPose;
  mood?: AikoMood;
  /** Optional explicit 16-state preset id override */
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
  /** Moment extensions (Bab 14 — single aiko.riv contract + welcome greet trigger) */
  isReading?: boolean;
  momentTrigger?: 'greet' | 'welcomeEntrance' | 'claimCelebration' | 'streakBirth';
  momentNonce?: number;
  streakDays?: number;
  streakPrev?: number;
  totalExp?: number;
  bonusExp?: number;
  tierLabel?: string | null;
  durationMinutes?: number;
  /** Bab 4.7 safety: use static droplet PNG fallback (zero SVG/rAF) if Rive runtime unavailable */
  staticFallback?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * Zero-Re-render 60/120fps Fluid Translucent Water-Droplet Engine for Aiko.
 *
 * Mounts the entire vector rig ONCE and mutates SVG paths, transforms, continuous eyelids,
 * continuous eyebrows, multi-vowel parametric lip-sync, secondary crown-tip whip, face inertia,
 * optical specular parallax, and water-particle pools directly via native refs with ZERO React
 * state updates per frame.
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

  // Live prop snapshot read inside the long-lived rAF loop (zero effect restarts!)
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
    elapsed: 0,
    prevMs: 0,
  });

  // Direct SVG element refs (mutated natively at 60-120fps)
  const clipPathRef = useRef<any>(null);
  const bodyFillRef = useRef<any>(null);
  const bodyRimWhiteRef = useRef<any>(null);
  const bodyRimAquaRef = useRef<any>(null);
  const bodyGroupRef = useRef<any>(null);
  const shadowGroupRef = useRef<any>(null);
  const causticGroupRef = useRef<any>(null);
  const specGroupRef = useRef<any>(null);
  const faceGroupRef = useRef<any>(null);

  const browLRef = useRef<any>(null);
  const browRRef = useRef<any>(null);

  // Left & Right eye modular refs (open eye, catchlights, happy arc, sleep arc, dizzy swirl)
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
  const happyArcLRef = useRef<any>(null);
  const happyArcRRef = useRef<any>(null);
  const sleepArcLRef = useRef<any>(null);
  const sleepArcRRef = useRef<any>(null);
  const dizzyLRef = useRef<any>(null);
  const dizzyRRef = useRef<any>(null);
  const lidShadeLRef = useRef<any>(null);
  const lidShadeRRef = useRef<any>(null);

  // Continuous parametric mouth refs
  const mouthStrokeRef = useRef<any>(null);
  const mouthFillRef = useRef<any>(null);
  const mouthTongueRef = useRef<any>(null);

  // Cheeks & interior micro-bubble pool
  const aquaCheekRef = useRef<any>(null);
  const roseCheekRef = useRef<any>(null);
  const tearDropRef = useRef<any>(null);
  const innerBubbleRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];

  // Reusable foreground/background FX particle pools (zero DOM allocation per frame!)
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

  // 4-Layer Landing Splash ("Efek Cipratan & Bercak Air") zero-rerender pools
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

  // Sky-high falling droplet FX refs (liquid wake ribbon + hanging condensation halo + 3 trailing beads)
  const fallWakeRef = useRef<any>(null);
  const fallHaloRef = useRef<any>(null);
  const fallBeadRefs = [useRef<any>(null), useRef<any>(null), useRef<any>(null)];

  const triggerManualSplash = (strength = 1.0, x = SPLASH_CENTER_X) => {
    simRef.current.manualSplashAge = 0;
    simRef.current.manualSplashStrength = strength;
    simRef.current.manualSplashX = x;
  };

  const playClip = (clip: AikoActionClipId) => {
    simRef.current.activeClip = clip;
    simRef.current.clipElapsed = 0;
    simRef.current.prevClipU = 0;
    if (clip === 'pokeJelly') {
      triggerManualSplash(0.76, SPLASH_CENTER_X);
    }
  };

  // Trigger choreographed action clip when external impulseNonce changes
  const lastNonceRef = useRef(impulseNonce);
  useEffect(() => {
    if (impulseNonce !== lastNonceRef.current) {
      lastNonceRef.current = impulseNonce;
      playClip(actionClip || 'jumpSplash');
    }
  }, [impulseNonce, actionClip]);

  // Restart 2.00s real-time liquid morph greet intro whenever momentTrigger="greet" fires
  const lastGreetNonceRef = useRef(momentNonce);
  useEffect(() => {
    if (momentTrigger === 'greet' && momentNonce !== lastGreetNonceRef.current) {
      lastGreetNonceRef.current = momentNonce;
      simRef.current.greetActive = true;
      simRef.current.greetElapsed = 0;
      simRef.current.greetSplashFired = false;
    }
  }, [momentTrigger, momentNonce]);

  // Subtle choreographed transition reaction when switching between expressive states
  const lastStateIdRef = useRef(resolvedId);
  useEffect(() => {
    if (resolvedId !== lastStateIdRef.current) {
      lastStateIdRef.current = resolvedId;
      if (resolvedId === 'merayakan') playClip('doubleCelebrate');
      else if (resolvedId === 'menyapa') playClip('waveHello');
      else if (resolvedId === 'giggle') playClip('giggleShimmy');
      else if (resolvedId === 'love') playClip('petPurr');
      else if (resolvedId === 'semangat' || resolvedId === 'mengingatkan') {
        simRef.current.squishVel = 3.2;
        simRef.current.hopBurst = 0.7;
      } else {
        simRef.current.squishVel = 1.9;
      }
    }
  }, [resolvedId]);

  // Master 60-120fps direct-ref fluid simulation loop
  useEffect(() => {
    let rafId: number | null = null;
    // On react-native-web, AppState.currentState can initialize as 'unknown' — treat anything except 'background' as active
    let active = AppState.currentState !== 'background';

    const step = (nowMs: number) => {
      if (!active) return;

      const s = simRef.current;
      if (s.prevMs === 0) s.prevMs = nowMs;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - s.prevMs) / 1000));
      s.prevMs = nowMs;
      s.elapsed += dt;
      const t = s.elapsed;

      const pr = propsRef.current;
      const target = applyDeadlineAnnoyance(PARAMETRIC_POSES[pr.resolvedId], pr.annoyanceLevel);

      // 1. Continuously spring-blend all 28 facial & body parameters toward active target pose
      approachParametricValues(s.live, target, dt, 10.5);
      const live = s.live;

      // 2. Sample active choreographed multi-beat action clip (if playing)
      let clipX = 0;
      let clipY = 0;
      let clipTilt = 0;
      let clipSquish = 0;
      let clipCrownX = 0;
      let clipCrownY = 0;
      let clipFaceLagY = 0;
      let clipWinkL = 0;
      let clipMouthBoost = 0;
      let clipSplash = 0;

      if (s.activeClip) {
        const clipId = s.activeClip;
        s.clipElapsed += dt;
        const sampled = sampleActionClip(clipId, s.clipElapsed);
        const dur =
          clipId === 'jumpSplash'
            ? 0.98
            : clipId === 'doubleCelebrate'
              ? 1.45
              : clipId === 'waveHello'
                ? 1.25
                : clipId === 'pokeJelly'
                  ? 0.78
                  : clipId === 'petPurr'
                    ? 1.35
                    : 1.1;
        const curU = s.clipElapsed / dur;

        // Fire true liquid landing impact splash right when Aiko hits the floor!
        if (clipId === 'jumpSplash' && s.prevClipU < 0.59 && curU >= 0.59) {
          triggerManualSplash(1.16, SPLASH_CENTER_X);
        } else if (clipId === 'doubleCelebrate') {
          if (s.prevClipU < 0.45 && curU >= 0.45) {
            triggerManualSplash(0.92, SPLASH_CENTER_X - 5);
          } else if (s.prevClipU < 0.83 && curU >= 0.83) {
            triggerManualSplash(1.22, SPLASH_CENTER_X + 5);
          }
        }
        s.prevClipU = curU;

        if (sampled.finished) {
          s.activeClip = null;
          s.clipElapsed = 0;
          s.prevClipU = 0;
        } else {
          clipX = sampled.sample.x;
          clipY = sampled.sample.y;
          clipTilt = sampled.sample.tiltDeg;
          clipSquish = sampled.sample.squish;
          clipCrownX = sampled.sample.crownWhipX;
          clipCrownY = sampled.sample.crownWhipY;
          clipFaceLagY = sampled.sample.faceLagY;
          clipWinkL = sampled.sample.winkLeft;
          clipMouthBoost = sampled.sample.mouthBoost;
          clipSplash = sampled.sample.splashBurst;
        }
      }

      // Continuous mood-appropriate choreography: full parabolic hop for `semangat`/`merayakan`,
      // and expressive per-emotion motion (`fokus` angry shiver+stomp, `sedih` sigh, `tidur` snore, etc.)
      let rhythmicSplashAge = -1;
      let rhythmicSplashStrength = 1.0;
      let rhythmicActive = false;
      let isFullHopState = false;
      if (!s.activeClip) {
        const hopBounce = sampleRhythmicHopCycle(pr.resolvedId, t);
        const motion = hopBounce ?? sampleMoodMotion(pr.resolvedId, t, pr.annoyanceLevel);
        if (motion) {
          rhythmicActive = true;
          isFullHopState = hopBounce !== null;
          clipX += motion.x;
          clipY += motion.y;
          clipTilt += motion.tiltDeg;
          clipSquish += motion.squish;
          clipCrownX += motion.crownWhipX;
          clipCrownY += motion.crownWhipY;
          clipFaceLagY += motion.faceLagY;
          clipMouthBoost = Math.max(clipMouthBoost, motion.mouthBoost);
          rhythmicSplashAge = motion.splashAgeSec;
          rhythmicSplashStrength = motion.splashStrength;
        }
      }

      // Autonomous lively idle micro-behaviors spaced calmly every ~5–6s (avoid overlapping mood choreography)
      if (!s.activeClip && !rhythmicActive && t >= s.nextIdleEmoteAt) {
        s.nextIdleEmoteAt = t + 5.2 + ((Math.sin(t * 6.7) + 1) * 0.5) * 1.0;
        if (pr.resolvedId === 'senang' || pr.resolvedId === 'menyapa') {
          const roll = (Math.sin(t * 11.3) + 1) * 0.5;
          if (roll < 0.45) {
            s.squishVel = 2.4;
            s.idleWinkUntil = t + 0.42;
            triggerManualSplash(0.42, SPLASH_CENTER_X);
          } else {
            playClip('pokeJelly');
          }
        }
      }

      if (s.manualSplashAge >= 0) {
        s.manualSplashAge += dt;
        if (s.manualSplashAge >= 0.8) s.manualSplashAge = -1;
      }

      if (s.hopBurst > 0) {
        s.hopBurst = Math.max(0, s.hopBurst - dt * 1.45);
      }
      const totalBurst = Math.max(s.hopBurst, clipSplash);

      // 3. Elastic spring-damper for interactive squish
      const sqTarget = (pr.externalSquish || 0) + clipSquish;
      s.squishVel += ((sqTarget - s.squishPos) * 145 - s.squishVel * 12) * dt;
      s.squishPos += s.squishVel * dt;

      // 4. Buoyant float & pendulum sway (dialed back when dedicated mood choreography is active so motion reads crisply!)
      const floatMult = isFullHopState ? 0.22 : rhythmicActive ? 0.34 : 1.0;
      const floatY = Math.sin(t * target.floatSpeed) * target.floatAmp * floatMult + live.bodyBaseY + clipY;
      const bodyX = clipX + Math.sin(t * (target.floatSpeed * 0.55) + 0.4) * (rhythmicActive ? 1.1 : 2.8);
      const tiltDeg = clamp(
        (pr.externalTilt || 0) +
          clipTilt +
          Math.sin(t * (target.floatSpeed * 0.62) + 0.6) * (rhythmicActive ? 1.4 : 4.0),
        -18,
        18
      );

      // 5. Secondary overlapping soft-body inertia: crown tip whips behind velocity + face lags gently!
      const velX = (bodyX - s.prevBodyX) / dt;
      const velY = (floatY - s.prevBodyY) / dt;
      s.prevBodyX = bodyX;
      s.prevBodyY = floatY;

      const desiredCrownX = clamp(-velX * 0.08 - tiltDeg * 0.65 + clipCrownX, -18, 18);
      const desiredCrownY = clamp(-velY * 0.07 + clipCrownY, -16, 16);
      s.crownLagVelX += ((desiredCrownX - s.crownLagX) * 90 - s.crownLagVelX * 10) * dt;
      s.crownLagX += s.crownLagVelX * dt;
      s.crownLagVelY += ((desiredCrownY - s.crownLagY) * 90 - s.crownLagVelY * 10) * dt;
      s.crownLagY += s.crownLagVelY * dt;

      const desiredFaceLag = clamp(-velY * 0.04 + clipFaceLagY, -9, 9);
      s.faceLagVelY += ((desiredFaceLag - s.faceLagY) * 110 - s.faceLagVelY * 11) * dt;
      s.faceLagY += s.faceLagVelY * dt;

      // 6. Natural single & double eye blinks (smooth raised-cosine curve)
      let blinkClosure = 0;
      if (target.canBlink) {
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

      // 7. Smooth gaze tracking (external touch drag OR gentle idle saccades)
      if (t >= s.nextSaccadeAt) {
        s.nextSaccadeAt = t + 1.6 + ((Math.cos(t * 9.1) + 1) * 0.5) * 1.9;
        s.saccadeX = Math.sin(t * 5.7) * 0.44;
        s.saccadeY = Math.cos(t * 4.3) * 0.24;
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

      // 8. Build continuous liquid droplet contour with secondary crown-tip whip & surface ripple
      //    When `greetActive` is running (0.00-2.00s), perform a TRUE 6-segment cubic-Bézier
      //    liquid morph: sculpted concave-neck raindrop -> wide impact pancake (+ 4-layer splash)
      //    -> continuous vertex morph into Aiko (crown sprout + staggered eyes/mouth/blush) -> 2x waveHello!
      let greetMorphPoints: readonly number[] | undefined;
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
      let greetBubblesMult = 1;
      let greetWinkL = 0;
      let greetShadowOpMult = 1;
      let greetShadowScaleX: number | null = null;
      let greetSuppressAmbient = false;

      // Sky-high falling water trail FX state (active during Beat 1-2 only)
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

      if (s.greetActive) {
        s.greetElapsed += dt;
        const gt = s.greetElapsed;
        const easeOutCubic = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
        const easeInCubic = (u: number) => {
          const c = clamp(u, 0, 1);
          return c * c * c;
        };
        const easeOutBack = (u: number, sBack = 1.65) => {
          const c = clamp(u, 0, 1) - 1;
          return 1 + (sBack + 1) * c * c * c + sBack * c * c;
        };

        if (gt < 0.27) {
          // Beat 1a (0.00-0.27s): Pure concave-neck dewdrop condenses WAY UP HIGH in the sky (~14% from top)
          const u = easeOutCubic(gt / 0.27);
          greetMorphPoints = RAINDROP_MORPH_POINTS;
          greetBodyOpacity = u;
          greetScaleX = 0.01 + u * 0.57;
          greetScaleY = 0.01 + u * 0.57;
          greetOffsetY = -268 + u * 30;
          greetFaceOpacity = 0;
          greetBubblesMult = 0;
          greetShadowOpMult = 0;
          greetSuppressAmbient = true;
          haloOp = Math.sin(u * Math.PI) * 0.52;
          haloScale = 0.35 + u * 0.85;
        } else if (gt < 0.43) {
          // Beat 1b (0.27-0.43s): Hanging surface-tension swell before detaching!
          const u = (gt - 0.27) / 0.16;
          const swell = easeInCubic(u);
          greetMorphPoints = RAINDROP_MORPH_POINTS;
          greetBodyOpacity = 1;
          greetScaleX = 0.58 - swell * 0.06;
          greetScaleY = 0.58 + swell * 0.16;
          greetOffsetY = -238 + swell * 12;
          greetTiltDeg = Math.sin(u * Math.PI) * 2.2;
          greetFaceOpacity = 0;
          greetBubblesMult = 0;
          greetShadowOpMult = u * 0.15;
          greetShadowScaleX = 0.2;
          greetSuppressAmbient = true;
          haloOp = (1 - u) * 0.3;
          haloScale = 1.2 + u * 0.25;
        } else if (gt < 1.15) {
          // Beat 2 (0.43-1.15s, 0.72s long sky-high fall!): Accelerating gravity plunge + wake + 3 trailing beads
          const u = (gt - 0.43) / 0.72;
          const fall = easeInCubic(u);
          greetMorphPoints = RAINDROP_MORPH_POINTS;
          greetBodyOpacity = 1;
          greetScaleX = 0.52 + u * 0.06;
          greetScaleY = 0.74 + u * 0.24;
          greetOffsetY = -226 + fall * 230;
          greetTiltDeg = Math.sin(u * Math.PI * 2) * 3.5;
          greetFaceOpacity = 0;
          greetBubblesMult = 0;
          greetShadowOpMult = clamp(0.15 + u * 0.95, 0, 1);
          greetShadowScaleX = 0.2 + fall * 0.72;
          greetSuppressAmbient = true;

          // Liquid slipstream wake trailing cleanly ABOVE the accelerating raindrop
          const wakeU = clamp((u - 0.08) / 0.88, 0, 1);
          wakeOp = Math.sin(wakeU * Math.PI) * 0.68;
          wakeY = greetOffsetY + 115 - wakeU * 14;
          wakeScaleY = 0.25 + Math.pow(wakeU, 0.8) * 1.15;

          // 3 glossy satellite micro-droplets peeling off the raindrop's narrow neck mid-fall
          const b1u = clamp((u - 0.10) / 0.85, 0, 1);
          beadStates[0] = {
            x: 112 - b1u * 12,
            y: -155 + easeInCubic(b1u) * 245,
            op: Math.sin(b1u * Math.PI) * 0.92,
            sc: 0.88 - b1u * 0.18,
          };
          const b2u = clamp((u - 0.22) / 0.75, 0, 1);
          beadStates[1] = {
            x: 127 + b2u * 13,
            y: -168 + easeInCubic(b2u) * 230,
            op: Math.sin(b2u * Math.PI) * 0.88,
            sc: 0.76 - b2u * 0.16,
          };
          const b3u = clamp((u - 0.34) / 0.64, 0, 1);
          beadStates[2] = {
            x: 116 - b3u * 6,
            y: -182 + easeInCubic(b3u) * 205,
            op: Math.sin(b3u * Math.PI) * 0.82,
            sc: 0.64 - b3u * 0.14,
          };
        } else if (gt < 1.33) {
          // Beat 3 (1.15-1.33s): Hard floor impact -> raindrop pancakes into wide splash dome + 4-layer cinema splash!
          if (!s.greetSplashFired) {
            s.greetSplashFired = true;
            triggerManualSplash(1.38, SPLASH_CENTER_X);
          }
          const u = easeInCubic((gt - 1.15) / 0.18);
          greetMorphPoints = lerpDropletControlPoints(RAINDROP_MORPH_POINTS, IMPACT_PANCAKE_MORPH_POINTS, u);
          greetScaleX = 0.58 + u * 0.62;
          greetScaleY = 0.98 - u * 0.32;
          greetOffsetY = 4 + u * 10;
          greetFaceOpacity = 0;
          greetBubblesMult = 0;
          greetShadowScaleX = 0.92 + u * 0.44;
          greetSuppressAmbient = true;
        } else if (gt < 1.90) {
          // Beat 4 (1.33-1.90s, 0.57s lush morph!): TRUE continuous cubic-Bézier morph from puddle into Aiko!
          const u = (gt - 1.33) / 0.57;
          const morphT = clamp(easeOutBack(clamp(u / 0.78, 0, 1), 0.52), 0, 1.10);
          greetMorphPoints = lerpDropletControlPoints(
            IMPACT_PANCAKE_MORPH_POINTS,
            WATER_BODY_MORPHS.neutral,
            u > 0.78 ? 1 : morphT
          );
          const damp = Math.exp(-u * 4.6);
          const osc = Math.cos(u * Math.PI * 3.5);
          greetScaleX = 1 + 0.22 * damp * osc;
          greetScaleY = 1 - 0.32 * damp * osc;
          greetOffsetY = 12 * damp * osc;
          greetShadowScaleX = 1 + 0.32 * damp * osc;
          greetBubblesMult = clamp((gt - 1.38) / 0.30, 0, 1);
          greetFaceOpacity = clamp((gt - 1.41) / 0.10, 0, 1);
          greetEyeScaleL = gt < 1.44 ? 0.01 : Math.max(0.01, easeOutBack((gt - 1.44) / 0.19, 1.8));
          greetEyeScaleR = gt < 1.48 ? 0.01 : Math.max(0.01, easeOutBack((gt - 1.48) / 0.19, 1.8));
          greetMouthMult = clamp((gt - 1.53) / 0.18, 0, 1);
          greetBlushMult = clamp((gt - 1.56) / 0.20, 0, 1);
          greetSuppressAmbient = gt < 1.66;
        } else if (gt < 2.67) {
          // Beat 5 (1.90-2.67s): 2x cheerful waveHello (+8deg / -6deg) + playful left eye wink!
          const u = (gt - 1.90) / 0.77;
          greetTiltDeg = Math.sin(u * Math.PI * 4) * (1 - u * 0.25) * 8.2;
          greetOffsetY = -Math.abs(Math.sin(u * Math.PI * 2)) * 6.5;
          greetWinkL = gt >= 2.02 && gt <= 2.44 ? 1 : 0;
        } else {
          s.greetActive = false;
        }
      }

      // Patch sky-high falling water trail FX refs (zero DOM allocation!)
      patchSvgTransform(fallWakeRef.current, 120, wakeY, 0, 1, wakeScaleY, 0, 0, {
        opacity: Number(wakeOp.toFixed(2)),
      });
      patchSvgTransform(fallHaloRef.current, 120, -142, 0, haloScale, haloScale, 0, 0, {
        opacity: Number(haloOp.toFixed(2)),
      });
      for (let i = 0; i < fallBeadRefs.length; i++) {
        const bd = beadStates[i];
        patchSvgTransform(fallBeadRefs[i].current, bd.x, bd.y, 0, bd.sc, bd.sc * 1.25, 0, 0, {
          opacity: Number(bd.op.toFixed(2)),
        });
      }

      const breathWave = s.greetActive ? 0 : (Math.sin(t * target.floatSpeed + 0.5) + 1) * 0.014;
      const dPath = buildParametricDropletPath({
        bodyScaleX: (s.greetActive ? 1 : live.bodyScaleX) + breathWave,
        bodyScaleY: (s.greetActive ? 1 : live.bodyScaleY) - breathWave * 0.4,
        bottomSpread: s.greetActive ? 0 : live.bottomSpread,
        crownShiftX: s.greetActive ? 0 : live.crownShiftX,
        crownLiftY: s.greetActive ? 0 : live.crownLiftY,
        crownLagX: s.greetActive ? greetTiltDeg * -0.8 : s.crownLagX,
        crownLagY: s.greetActive ? 0 : s.crownLagY,
        ripplePhase: t * 2.4,
        rippleAmp: s.greetActive ? 0.4 : target.rippleAmp + totalBurst * 1.8,
        squish: s.greetActive ? 0 : s.squishPos,
        basePoints: greetMorphPoints,
      });

      patchSvgNode(clipPathRef.current, { d: dPath });
      patchSvgNode(bodyFillRef.current, { d: dPath });
      patchSvgNode(bodyRimWhiteRef.current, { d: dPath });
      patchSvgNode(bodyRimAquaRef.current, { d: dPath });

      // Apply body levitation + pendulum tilt (+ greet morph transforms when active)
      const finalBodyX = s.greetActive ? 0 : bodyX;
      const finalBodyY = s.greetActive ? greetOffsetY : floatY;
      const finalTiltDeg = s.greetActive ? greetTiltDeg : tiltDeg;
      patchSvgTransform(
        bodyGroupRef.current,
        finalBodyX,
        finalBodyY,
        finalTiltDeg,
        greetScaleX,
        greetScaleY,
        120,
        190,
        { opacity: Number(greetBodyOpacity.toFixed(2)) }
      );

      // Detached levitating shadow reacts smoothly to jump height & squish width
      const shScaleX =
        greetShadowScaleX !== null
          ? clamp(greetShadowScaleX, 0.2, 1.38)
          : clamp(1 - (floatY - live.bodyBaseY) * 0.012 + s.squishPos * 0.28, 0.65, 1.32);
      const shOp = Number(
        (clamp(0.88 - Math.max(0, -finalBodyY) * 0.016, 0.34, 0.94) * greetShadowOpMult).toFixed(2)
      );
      patchSvgTransform(shadowGroupRef.current, 119 + finalBodyX * 0.6, 232, 0, shScaleX, 1, 0, 0, {
        opacity: shOp,
      });

      // Optical specular highlight & bottom caustic parallax
      const specX = -finalTiltDeg * 0.58 - s.gazeX * 2.6 + s.crownLagX * 0.35;
      const specY = finalBodyY * 0.12 - s.gazeY * 1.8 + s.crownLagY * 0.3;
      patchSvgTransform(specGroupRef.current, specX, specY);
      patchSvgTransform(causticGroupRef.current, -specX * 0.42, -specY * 0.32);

      // Face 2.5D head-turn parallax + secondary inertia lag + greet reveal opacity
      const faceTx = s.greetActive ? greetTiltDeg * 0.55 : s.gazeX * 4.4;
      const faceTy = s.greetActive ? 0 : s.gazeY * 3.2 + s.squishPos * 7.5 + s.faceLagY;
      patchSvgTransform(faceGroupRef.current, faceTx, faceTy, 0, 1, 1, 0, 0, {
        opacity: Number(greetFaceOpacity.toFixed(2)),
      });

      // Continuous parametric eyebrows
      const brows = buildParametricBrows({
        browLiftL: live.browLiftL + s.gazeY * 1.4 - totalBurst * 2.8,
        browLiftR: live.browLiftR + s.gazeY * 1.4 - totalBurst * 2.8,
        browTiltL: live.browTiltL,
        browTiltR: live.browTiltR,
        browArch: live.browArch,
      });
      patchSvgNode(browLRef.current, { d: brows.left });
      patchSvgNode(browRRef.current, { d: brows.right });

      // Continuous eyelid + wink + crossfade eye rig (LEFT & RIGHT)
      const idleWink = t < s.idleWinkUntil ? 1 : 0;
      const winkL = clamp(Math.max(live.winkLeft, clipWinkL, idleWink, greetWinkL), 0, 1);
      const smileArcL = clamp(Math.max(live.lowerLidSmile, winkL), 0, 1);
      const smileArcR = clamp(live.lowerLidSmile, 0, 1);
      const sleepArc = clamp((live.upperLid - 0.55) / 0.45, 0, 1);
      const dizzyOp = clamp(live.dizzySwirlOp, 0, 1);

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

      patchSvgTransform(eyeOpenLRef.current, 0, 0, 0, live.eyeScaleX * greetEyeScaleL, openScaleYL, 85, 120, {
        opacity: openOpL,
      });
      patchSvgTransform(eyeOpenRRef.current, 0, 0, 0, live.eyeScaleX * greetEyeScaleR, openScaleYR, 155, 120, {
        opacity: openOpR,
      });

      // Pupil catchlight micro-shift for living gaze
      const px = s.gazeX * 3.8;
      const py = s.gazeY * 3.1;
      patchSvgTransform(pupilLRef.current, px, py);
      patchSvgTransform(pupilRRef.current, px, py);

      // Expressive catchlight crossfades (zero hard swaps!)
      const spOp = Number(live.sparkleOp.toFixed(2));
      const lvOp = Number(live.loveHeartOp.toFixed(2));
      const trOp = Number((live.sadTearOp * 0.85).toFixed(2));
      patchSvgNode(sparkleLRef.current, { opacity: spOp });
      patchSvgNode(sparkleRRef.current, { opacity: spOp });
      patchSvgNode(loveLRef.current, { opacity: lvOp });
      patchSvgNode(loveRRef.current, { opacity: lvOp });
      patchSvgNode(tearSheenLRef.current, { opacity: trOp });
      patchSvgNode(tearSheenRRef.current, { opacity: trOp });

      // Keep eyelid shade invisible (translucent water body looks cleanest with pure curved eye squash)
      patchSvgNode(lidShadeLRef.current, { opacity: 0 });
      patchSvgNode(lidShadeRRef.current, { opacity: 0 });

      // Joyful curved smile-eye arcs (`◠ ◠`) + sleep arcs (`◡ ◡`) + spinning dizzy swirls
      patchSvgNode(happyArcLRef.current, { opacity: Number(smileArcL.toFixed(2)) });
      patchSvgNode(happyArcRRef.current, { opacity: Number(smileArcR.toFixed(2)) });
      patchSvgNode(sleepArcLRef.current, { opacity: Number(sleepArc.toFixed(2)) });
      patchSvgNode(sleepArcRRef.current, { opacity: Number(sleepArc.toFixed(2)) });

      const swirlDeg = (t * 250) % 360;
      const dizzyNum = Number(dizzyOp.toFixed(2));
      patchSvgTransform(dizzyLRef.current, 85, 120, swirlDeg, 1, 1, 0, 0, {
        opacity: dizzyNum,
      });
      patchSvgTransform(dizzyRRef.current, 155, 120, -swirlDeg, 1, 1, 0, 0, {
        opacity: dizzyNum,
      });

      // Continuous parametric mouth + multi-vowel procedural lip-sync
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
        mouthWidth: mWidth,
        mouthSmile: mSmile,
        mouthOpen: mOpen,
        mouthYOffset: live.mouthYOffset,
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

      // Cheeks, tear bead & rising internal micro-bubbles
      patchSvgNode(aquaCheekRef.current, { opacity: Number((live.aquaBlushOp * greetBlushMult).toFixed(2)) });
      patchSvgNode(roseCheekRef.current, { opacity: Number((live.roseBlushOp * greetBlushMult).toFixed(2)) });
      const tearY = Number((136 + ((t * 15) % 20)).toFixed(1));
      patchSvgNode(tearDropRef.current, {
        cy: tearY,
        opacity: Number((live.sadTearOp * 0.88).toFixed(2)),
      });

      for (let i = 0; i < innerBubbleRefs.length; i++) {
        const prog = (t * (0.34 + i * 0.11) + i * 0.37) % 1;
        const bx = Number((76 + i * 42 + Math.sin(prog * Math.PI * 2 + i) * 6.5).toFixed(1));
        const by = Number((186 - prog * 118).toFixed(1));
        const op = Number((live.innerBubblesOp * Math.sin(prog * Math.PI) * 0.68 * greetBubblesMult).toFixed(2));
        patchSvgNode(innerBubbleRefs[i].current, {
          cx: bx,
          cy: by,
          opacity: op,
        });
      }

      // Reusable FX particle pools (rings, drops/bubbles, glints, hearts, sleep Zs)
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
            ? {
                cx: Number(pt.cx.toFixed(1)),
                cy: Number(pt.cy.toFixed(1)),
                r: Number(pt.r.toFixed(1)),
                opacity: Number(pt.opacity.toFixed(2)),
              }
            : { opacity: 0 }
        );
      }

      for (let i = 0; i < dropRefs.length; i++) {
        const pt = drops[i];
        patchSvgNode(
          dropRefs[i].current,
          pt
            ? {
                cx: Number(pt.cx.toFixed(1)),
                cy: Number(pt.cy.toFixed(1)),
                r: Number(pt.r.toFixed(1)),
                opacity: Number(pt.opacity.toFixed(2)),
              }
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
          patchSvgTransform(heartRefs[i].current, pt.cx, pt.cy, 0, sc, sc, 0, 0, {
            opacity: Number(pt.opacity.toFixed(2)),
          });
        } else {
          patchSvgNode(heartRefs[i].current, { opacity: 0 });
        }
      }

      for (let i = 0; i < zRefs.length; i++) {
        const pt = zs[i];
        if (pt) {
          const sc = pt.scale || 1;
          patchSvgTransform(zRefs[i].current, pt.cx, pt.cy, 0, sc, sc, 0, 0, {
            opacity: Number(pt.opacity.toFixed(2)),
          });
        } else {
          patchSvgNode(zRefs[i].current, { opacity: 0 });
        }
      }

      // 4-Layer Liquid Landing Cipratan & Bercak Air update (zero DOM allocation!)
      const useManual = s.manualSplashAge >= 0;
      const splashAge = useManual ? s.manualSplashAge : rhythmicSplashAge;
      const splashStrength = useManual ? s.manualSplashStrength : rhythmicSplashStrength;
      const splashCenterX = useManual ? s.manualSplashX : SPLASH_CENTER_X + bodyX * 0.35;
      const sp = computeWaterSplashFrame(splashAge, splashStrength, splashCenterX, SPLASH_FLOOR_Y);

      patchSvgNode(splashPuddleRef.current, {
        d: sp.puddlePath,
        opacity: Number(sp.puddleOpacity.toFixed(2)),
      });
      patchSvgNode(splashSheenRef.current, {
        d: sp.puddleSheenPath,
        opacity: Number(sp.puddleSheenOpacity.toFixed(2)),
      });
      patchSvgNode(splashCrownLRef.current, {
        d: sp.crownLeftPath,
        opacity: Number(sp.crownOpacity.toFixed(2)),
      });
      patchSvgNode(splashCrownRRef.current, {
        d: sp.crownRightPath,
        opacity: Number(sp.crownOpacity.toFixed(2)),
      });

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
          patchSvgTransform(
            splashDropRefs[i].current,
            dr.x,
            dr.y,
            dr.rotDeg,
            dr.scaleX,
            dr.scaleY,
            0,
            0,
            { opacity: Number(dr.opacity.toFixed(2)) }
          );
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

  // Initial static path snapshots (mounted once, mutated directly via refs thereafter)
  const initialPaths = useMemo(() => {
    const bodyD = buildParametricDropletPath({
      bodyScaleX: initialTarget.bodyScaleX,
      bodyScaleY: initialTarget.bodyScaleY,
      bottomSpread: initialTarget.bottomSpread,
      crownShiftX: initialTarget.crownShiftX,
      crownLiftY: initialTarget.crownLiftY,
      crownLagX: 0,
      crownLagY: 0,
      ripplePhase: 0,
      rippleAmp: 0,
      squish: 0,
    });
    const brows = buildParametricBrows(initialTarget);
    const mouth = buildParametricMouth(initialTarget);
    return { bodyD, brows, mouth };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const optics = getWaterOpticsPalette(onDark);
  const renderedHeight = Math.round(size * (VB_H / VB_W));
  const isGreetStage = momentTrigger === 'greet';
  const skyExtraVb = isGreetStage ? 260 : 0;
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
          <ClipPath id={`dc_${uid}`}>
            <Path ref={clipPathRef} d={initialPaths.bodyD} />
          </ClipPath>

          <RadialGradient id={`wb_${uid}`} cx="45%" cy="35%" r="68%" fx="38%" fy="26%">
            <Stop offset="0%" stopColor={optics.coreStop} stopOpacity={optics.coreOpacity} />
            <Stop offset="42%" stopColor={optics.midStop} stopOpacity={optics.midOpacity} />
            <Stop offset="76%" stopColor={optics.outerStop} stopOpacity={optics.outerOpacity} />
            <Stop offset="100%" stopColor={optics.rimStop} stopOpacity={optics.rimOpacity} />
          </RadialGradient>

          <RadialGradient id={`pool_${uid}`} cx="26%" cy="84%" r="54%">
            <Stop offset="0%" stopColor={optics.poolStart} stopOpacity={optics.poolOpacity} />
            <Stop offset="52%" stopColor="#38BDF8" stopOpacity={0.30} />
            <Stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient id={`lens_${uid}`} cx="50%" cy="54%" r="36%">
            <Stop offset="0%" stopColor="#F4FCFF" stopOpacity={optics.faceMistOpacity} />
            <Stop offset="100%" stopColor="#E0F6FF" stopOpacity={0} />
          </RadialGradient>

          <RadialGradient id={`crown_${uid}`} cx="75%" cy="22%" r="48%">
            <Stop offset="0%" stopColor="#7DD3FC" stopOpacity={0.40} />
            <Stop offset="60%" stopColor="#93C5FD" stopOpacity={0.14} />
            <Stop offset="100%" stopColor="#93C5FD" stopOpacity={0} />
          </RadialGradient>

          <LinearGradient id={`caustic_${uid}`} x1="18%" y1="100%" x2="82%" y2="54%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.82} />
            <Stop offset="48%" stopColor="#BAE6FD" stopOpacity={0.38} />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>

          <RadialGradient id={`sh_${uid}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={optics.shadowColor} stopOpacity={optics.shadowOpacity} />
            <Stop offset="60%" stopColor="#60A5FA" stopOpacity={0.08} />
            <Stop offset="100%" stopColor="#60A5FA" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Reusable Background Ripple Rings Pool */}
        {ringRefs.map((ref, idx) => (
          <Circle
            key={`rg-${idx}`}
            ref={ref}
            cx={120}
            cy={124}
            r={82}
            fill="none"
            stroke={onDark ? '#BAE6FD' : '#38BDF8'}
            strokeWidth={1.3}
            opacity={0}
          />
        ))}

        {/* Levitating Detached Shadow */}
        <G ref={shadowGroupRef} transform="translate(119, 232)" opacity={momentTrigger === 'greet' ? 0 : 1}>
          <Ellipse cx={0} cy={0} rx={47} ry={9.5} fill={`url(#sh_${uid})`} />
        </G>

        {/* Ground Layer: Expanding Translucent Bercak Air (Puddle) + Perspective Floor Ripples + Settled Specks */}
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
        <Path
          ref={splashPuddleRef}
          d="M120,214 Z"
          fill={onDark ? '#38BDF8' : '#56C4FF'}
          stroke={onDark ? '#E0F7FF' : '#FFFFFF'}
          strokeWidth={1.1}
          opacity={0}
        />
        <Path
          ref={splashSheenRef}
          d="M120,214 Z"
          fill="#FFFFFF"
          opacity={0}
        />
        {splashSpeckRefs.map((ref, idx) => (
          <Ellipse
            key={`sk-${idx}`}
            ref={ref}
            cx={SPLASH_CENTER_X}
            cy={SPLASH_FLOOR_Y}
            rx={4}
            ry={1.5}
            fill={onDark ? '#7DD3FC' : '#38BDF8'}
            stroke="#FFFFFF"
            strokeWidth={0.7}
            opacity={0}
          />
        ))}

        {/* Sky-High Falling Raindrop FX: Condensation Halo + Tapered Liquid Wake + 3 Trailing Micro-Droplets */}
        {isGreetStage ? (
          <>
            <G ref={fallHaloRef} opacity={0}>
              <Circle cx={0} cy={0} r={22} fill="none" stroke="#7DD3FC" strokeWidth={1.6} />
            </G>
            <G ref={fallWakeRef} opacity={0}>
              <Path
                d="M0,-92 C5,-46 10,-12 9,2 C6,10 -6,10 -9,2 C-10,-12 -5,-46 0,-92 Z"
                fill={`url(#fwake_${uid})`}
              />
            </G>
            {fallBeadRefs.map((ref, idx) => (
              <G key={`fb-${idx}`} ref={ref} opacity={0}>
                <Path
                  d={TEARDROP_SPLASH_PATH}
                  fill={idx === 0 ? '#BAE6FD' : '#E0F7FF'}
                  stroke="#FFFFFF"
                  strokeWidth={0.8}
                />
              </G>
            ))}
          </>
        ) : null}

        {/* Main Articulated Translucent Water-Droplet Body */}
        <G ref={bodyGroupRef} opacity={momentTrigger === 'greet' ? 0 : 1}>
          <Path ref={bodyFillRef} d={initialPaths.bodyD} fill={`url(#wb_${uid})`} />

          {/* Clipped Internal Refraction, Caustic, Specular Parallax & Micro-Bubbles */}
          <G clipPath={`url(#dc_${uid})`}>
            <Rect x={20} y={16} width={200} height={206} fill={`url(#pool_${uid})`} />
            <Rect x={20} y={16} width={200} height={206} fill={`url(#crown_${uid})`} />
            <Rect x={20} y={16} width={200} height={206} fill={`url(#lens_${uid})`} />

            {/* Interior Rising Micro-Bubbles Pool */}
            {innerBubbleRefs.map((ref, idx) => (
              <Circle
                key={`ib-${idx}`}
                ref={ref}
                cx={76 + idx * 42}
                cy={150}
                r={2.2 + (idx % 2) * 1.1}
                fill="#FFFFFF"
                opacity={0}
              />
            ))}

            {/* Bottom Internal Caustic Bounce */}
            <G ref={causticGroupRef}>
              <Path d={WATER_OPTICAL_PATHS.causticArc} fill={`url(#caustic_${uid})`} />
            </G>

            {/* Wet Liquid Specular Highlight with Optical Parallax */}
            <G ref={specGroupRef}>
              <Path d={WATER_OPTICAL_PATHS.specularMain} fill="#FFFFFF" opacity={0.74} />
              <Ellipse
                cx={WATER_OPTICAL_PATHS.specularCrown.cx}
                cy={WATER_OPTICAL_PATHS.specularCrown.cy}
                rx={WATER_OPTICAL_PATHS.specularCrown.rx}
                ry={WATER_OPTICAL_PATHS.specularCrown.ry}
                fill="#FFFFFF"
                opacity={0.54}
                transform={`rotate(${WATER_OPTICAL_PATHS.specularCrown.rot} ${WATER_OPTICAL_PATHS.specularCrown.cx} ${WATER_OPTICAL_PATHS.specularCrown.cy})`}
              />
              <Circle
                cx={WATER_OPTICAL_PATHS.specularPinpoint.cx}
                cy={WATER_OPTICAL_PATHS.specularPinpoint.cy}
                r={WATER_OPTICAL_PATHS.specularPinpoint.r}
                fill="#FFFFFF"
                opacity={0.64}
              />
            </G>

            {/* Translucent Cheeks + Tear Bead */}
            <G ref={aquaCheekRef} opacity={initialTarget.aquaBlushOp}>
              <Ellipse cx={70} cy={138} rx={10.5} ry={5.5} fill="#7DD3FC" />
              <Ellipse cx={170} cy={138} rx={10.5} ry={5.5} fill="#7DD3FC" />
            </G>
            <G ref={roseCheekRef} opacity={initialTarget.roseBlushOp}>
              <Ellipse cx={70} cy={138} rx={7.5} ry={4} fill="#FDA4AF" />
              <Ellipse cx={170} cy={138} rx={7.5} ry={4} fill="#FDA4AF" />
            </G>
            <Circle ref={tearDropRef} cx={74} cy={140} r={2.8} fill="#E0F7FF" opacity={0} />
          </G>

          {/* Crisp Water Meniscus Rim */}
          <Path ref={bodyRimWhiteRef} d={initialPaths.bodyD} fill="none" stroke="#FFFFFF" strokeWidth={2.2} opacity={0.82} />
          <Path ref={bodyRimAquaRef} d={initialPaths.bodyD} fill="none" stroke="#38BDF8" strokeWidth={1.1} opacity={0.46} />

          {/* Continuous Parametric Face Group (2.5D Turn + Secondary Inertia Lag!) */}
          <G ref={faceGroupRef}>
            {/* Continuous Parametric Brows */}
            <Path ref={browLRef} d={initialPaths.brows.left} fill="none" stroke={INK_STROKE} strokeWidth={2.6} strokeLinecap="round" />
            <Path ref={browRRef} d={initialPaths.brows.right} fill="none" stroke={INK_STROKE} strokeWidth={2.6} strokeLinecap="round" />

            {/* LEFT EYE (Continuous Blink, Eyelid Angle, Catchlight Crossfade, Happy/Sleep Arcs, Dizzy) */}
            <G ref={eyeOpenLRef}>
              <Ellipse cx={85} cy={120} rx={9.8} ry={13.5} fill={INK_DARK} />
              <G ref={pupilLRef}>
                <Circle cx={81.8} cy={114.4} r={3.6} fill="#FFFFFF" />
                <Circle cx={88.5} cy={126.4} r={1.6} fill="#7DD3FC" opacity={0.62} />
                <Path
                  ref={sparkleLRef}
                  d="M82,111 Q83.5,116 88.5,117.5 Q83.5,119 82,124 Q80.5,119 75.5,117.5 Q80.5,116 82,111 Z"
                  fill="#FFFFFF"
                  opacity={initialTarget.sparkleOp}
                />
                <Path
                  ref={loveLRef}
                  d="M85,125 C78,119 78.5,111.5 85,116 C91.5,111.5 92,119 85,125 Z"
                  fill="#93E5FF"
                  opacity={initialTarget.loveHeartOp}
                />
              </G>
              <Ellipse ref={tearSheenLRef} cx={86.5} cy={129.5} rx={5.6} ry={2.8} fill="#BAE6FD" opacity={0} />
              <Rect ref={lidShadeLRef} x={72} y={102} width={26} height={12} rx={4} fill="#AEE5FF" opacity={0} />
            </G>
            <Path ref={happyArcLRef} d="M73,124 Q85,110 97,124" fill="none" stroke={INK_STROKE} strokeWidth={3.6} strokeLinecap="round" opacity={initialTarget.lowerLidSmile} />
            <Path ref={sleepArcLRef} d="M74,121 Q85,130 96,121" fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />
            <G ref={dizzyLRef} opacity={0}>
              <Circle cx={0} cy={0} r={10.5} fill="none" stroke={INK_STROKE} strokeWidth={2.5} strokeDasharray="16 6" />
              <Circle cx={0} cy={0} r={5.2} fill="none" stroke={INK_STROKE} strokeWidth={2.3} strokeDasharray="9 5" />
              <Circle cx={0} cy={0} r={1.8} fill={INK_DARK} />
            </G>

            {/* RIGHT EYE */}
            <G ref={eyeOpenRRef}>
              <Ellipse cx={155} cy={120} rx={9.8} ry={13.5} fill={INK_DARK} />
              <G ref={pupilRRef}>
                <Circle cx={151.8} cy={114.4} r={3.6} fill="#FFFFFF" />
                <Circle cx={158.5} cy={126.4} r={1.6} fill="#7DD3FC" opacity={0.62} />
                <Path
                  ref={sparkleRRef}
                  d="M152,111 Q153.5,116 158.5,117.5 Q153.5,119 152,124 Q150.5,119 145.5,117.5 Q150.5,116 152,111 Z"
                  fill="#FFFFFF"
                  opacity={initialTarget.sparkleOp}
                />
                <Path
                  ref={loveRRef}
                  d="M155,125 C148,119 148.5,111.5 155,116 C161.5,111.5 162,119 155,125 Z"
                  fill="#93E5FF"
                  opacity={initialTarget.loveHeartOp}
                />
              </G>
              <Ellipse ref={tearSheenRRef} cx={156.5} cy={129.5} rx={5.6} ry={2.8} fill="#BAE6FD" opacity={0} />
              <Rect ref={lidShadeRRef} x={142} y={102} width={26} height={12} rx={4} fill="#AEE5FF" opacity={0} />
            </G>
            <Path ref={happyArcRRef} d="M143,124 Q155,110 167,124" fill="none" stroke={INK_STROKE} strokeWidth={3.6} strokeLinecap="round" opacity={initialTarget.lowerLidSmile} />
            <Path ref={sleepArcRRef} d="M144,121 Q155,130 166,121" fill="none" stroke={INK_STROKE} strokeWidth={3.2} strokeLinecap="round" opacity={0} />
            <G ref={dizzyRRef} opacity={0}>
              <Circle cx={0} cy={0} r={10.5} fill="none" stroke={INK_STROKE} strokeWidth={2.5} strokeDasharray="16 6" />
              <Circle cx={0} cy={0} r={5.2} fill="none" stroke={INK_STROKE} strokeWidth={2.3} strokeDasharray="9 5" />
              <Circle cx={0} cy={0} r={1.8} fill={INK_DARK} />
            </G>

            {/* Continuous Parametric Mouth & Multi-Vowel Lip-Sync */}
            <Path
              ref={mouthFillRef}
              d={initialPaths.mouth.fillPath}
              fill={INK_DARK}
              opacity={initialPaths.mouth.fillOpacity}
            />
            <Path
              ref={mouthTongueRef}
              d={initialPaths.mouth.tonguePath}
              fill="#7DD3FC"
              opacity={initialPaths.mouth.fillOpacity * 0.8}
            />
            <Path
              ref={mouthStrokeRef}
              d={initialPaths.mouth.strokePath}
              fill="none"
              stroke={INK_STROKE}
              strokeWidth={3.3}
              strokeLinecap="round"
              opacity={initialPaths.mouth.strokeOpacity}
            />
          </G>
        </G>

        {/* Reusable Foreground FX Pools (Crystal Drops, Glints, Hearts, Sleep Zs) */}
        {dropRefs.map((ref, idx) => (
          <Circle
            key={`dr-${idx}`}
            ref={ref}
            cx={120}
            cy={120}
            r={4}
            fill={`url(#wb_${uid})`}
            stroke="#FFFFFF"
            strokeWidth={1.15}
            opacity={0}
          />
        ))}

        {glintRefs.map((ref, idx) => (
          <G key={`gl-${idx}`} ref={ref} opacity={0}>
            <Path
              d="M0,-7 Q1.1,-1.1 7,0 Q1.1,1.1 0,7 Q-1.1,1.1 -7,0 Q-1.1,-1.1 0,-7 Z"
              fill={onDark ? '#E0F7FF' : '#38BDF8'}
            />
          </G>
        ))}

        {heartRefs.map((ref, idx) => (
          <G key={`ht-${idx}`} ref={ref} opacity={0}>
            <Path
              d="M0,6 C-8,0 -8,-7 -3.5,-7 C-1.2,-7 0,-5.2 0,-4.2 C0,-5.2 1.2,-7 3.5,-7 C8,-7 8,0 0,6 Z"
              fill="#7DD3FC"
              stroke="#FFFFFF"
              strokeWidth={1}
            />
          </G>
        ))}

        {zRefs.map((ref, idx) => (
          <G key={`zz-${idx}`} ref={ref} opacity={0}>
            <SvgText
              x={0}
              y={0}
              fill={onDark ? '#BAE6FD' : '#2474EB'}
              fontSize={13}
              fontWeight="600"
            >
              {idx === 2 ? 'Z' : 'z'}
            </SvgText>
          </G>
        ))}

        {/* Foreground Layer: Curved Splash Crown Wings + 8 Ballistic Gravity-Arc Teardrop Cipratan */}
        <Path
          ref={splashCrownLRef}
          d="M120,214 Z"
          fill={onDark ? '#67D4FF' : '#38BDF8'}
          stroke="#FFFFFF"
          strokeWidth={1.15}
          opacity={0}
        />
        <Path
          ref={splashCrownRRef}
          d="M120,214 Z"
          fill={onDark ? '#67D4FF' : '#38BDF8'}
          stroke="#FFFFFF"
          strokeWidth={1.15}
          opacity={0}
        />
        {splashDropRefs.map((ref, idx) => (
          <G key={`sd-${idx}`} ref={ref} opacity={0}>
            <Path
              d={TEARDROP_SPLASH_PATH}
              fill={onDark ? '#7DD3FC' : '#2DA8F8'}
              stroke="#FFFFFF"
              strokeWidth={1.05}
            />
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
