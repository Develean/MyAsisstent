import { describe, expect, it } from 'bun:test';
import {
  WATER_BODY_MORPHS,
  WaterMorphKey,
  buildLiquidDropletPath,
  getWaterOpticsPalette,
} from '../assets/waterBodyMorphs';
import {
  AIKO_EXPRESSION_PRESETS,
  BROW_PATHS,
  MOUTH_VECTORS,
  resolveAikoExpressionPreset,
  selectLipSyncMouth,
} from '../assets/aikoFacialAssets';
import { computeWaterFxParticles } from '../assets/aikoFxAssets';
import {
  AikoRigStateId,
  PARAMETRIC_POSES,
  applyDeadlineAnnoyance,
  approachParametricValues,
  buildParametricBrows,
  buildParametricDropletPath,
  buildParametricMouth,
  cloneParametricValues,
  computeContinuousLipSync,
  resolveParametricStateId,
} from '../assets/aikoParametricRig';
import {
  AIKO_ACTION_CLIPS,
  AikoActionClipId,
  sampleActionClip,
} from '../assets/aikoActionClips';
import {
  buildOrganicPuddlePath,
  computeWaterSplashFrame,
  sampleMoodMotion,
  sampleRhythmicHopCycle,
  SPLASH_FLOOR_Y,
} from '../assets/waterSplashAssets';
import { patchSvgNode, patchSvgTransform } from '../assets/svgPatchUtils';
import {
  buildCoreFlamePath,
  buildMidFlamePath,
  buildOuterFlamePath,
} from '../assets/livingFlamePaths';
import {
  approachFloatingLimbs,
  computeTargetFloatingLimbs,
  createInitialLimbsPose,
  DEW_FIST_PATH,
  DEW_FOOT_PATH,
  DEW_MITTEN_LEFT_PATH,
  DEW_MITTEN_RIGHT_PATH,
} from '../assets/aikoLimbAssets';
import {
  buildMorphBodySvgPath,
  lerpMorphVertices,
  MORPH_BODY_SHAPES,
  resolveMorphBodyPoseKey,
} from '../assets/aikoMorphBodyAssets';

describe('Water-Droplet Aiko Modular Animation Assets', () => {
  it('provides 8 watertight 6-segment liquid body morph silhouettes', () => {
    const keys = Object.keys(WATER_BODY_MORPHS) as WaterMorphKey[];
    expect(keys.length).toBe(8);

    for (const key of keys) {
      const pts = WATER_BODY_MORPHS[key];
      expect(pts.length).toBe(38);
      expect(pts[pts.length - 2]).toBe(pts[0]);
      expect(pts[pts.length - 1]).toBe(pts[1]);
    }
  });

  it('blends morph keyframes continuously with ripples and squish into valid SVG paths', () => {
    const d1 = buildLiquidDropletPath({
      primary: 'neutral',
      secondary: 'stretch',
      blend: 0.5,
      ripplePhase: 1.2,
      rippleAmp: 1.8,
      squish: 0.25,
    });
    expect(d1.startsWith('M')).toBe(true);
    expect(d1.endsWith('Z')).toBe(true);
    expect(d1.includes('NaN')).toBe(false);
    expect((d1.match(/C/g) || []).length).toBe(6);
  });

  it('calibrates translucent water optics distinctly for light vs dark surfaces', () => {
    const light = getWaterOpticsPalette(false);
    const dark = getWaterOpticsPalette(true);
    expect(dark.coreOpacity).toBeGreaterThan(light.coreOpacity);
    expect(dark.midOpacity).toBeGreaterThanOrEqual(0.88);
    expect(dark.shadowColor).toBe('#38BDF8');
    expect(light.shadowColor).toBe('#2474EB');
  });

  it('resolves all 16 expression presets, brows, mouths, and lip-sync thresholds accurately', () => {
    expect(Object.keys(AIKO_EXPRESSION_PRESETS).length).toBe(16);

    for (const preset of Object.values(AIKO_EXPRESSION_PRESETS)) {
      expect(WATER_BODY_MORPHS[preset.bodyMorph]).toBeDefined();
      expect(WATER_BODY_MORPHS[preset.secondaryMorph]).toBeDefined();
      expect(BROW_PATHS[preset.brows]).toBeDefined();
      expect(MOUTH_VECTORS[preset.mouth]).toBeDefined();
    }

    expect(resolveAikoExpressionPreset({ isListening: true }).id).toBe('listening');
    expect(resolveAikoExpressionPreset({ isThinking: true }).id).toBe('catatan');
    expect(resolveAikoExpressionPreset({ isSpeaking: true }).id).toBe('speaking');
    expect(resolveAikoExpressionPreset({ mood: 'love' }).id).toBe('love');
    expect(resolveAikoExpressionPreset({ mood: 'dizzy' }).id).toBe('dizzy');
    expect(resolveAikoExpressionPreset({ pose: 'merayakan' }).id).toBe('merayakan');

    expect(selectLipSyncMouth(0.05)).toBe('gentleSmile');
    expect(selectLipSyncMouth(0.3)).toBe('talkLow');
    expect(selectLipSyncMouth(0.6)).toBe('talkMid');
    expect(selectLipSyncMouth(0.95)).toBe('talkHigh');
  });

  it('generates deterministic water-world FX particles and hop splash bursts for all 11 FX packs', () => {
    const uniquePacks = Array.from(
      new Set(Object.values(AIKO_EXPRESSION_PRESETS).map((p) => p.fx))
    );
    expect(uniquePacks.length).toBe(11);

    for (const pack of uniquePacks) {
      const particles = computeWaterFxParticles(pack, 1.35, 0);
      expect(particles.length).toBeGreaterThan(0);
      for (const pt of particles) {
        expect(Number.isFinite(pt.cx)).toBe(true);
        expect(Number.isFinite(pt.cy)).toBe(true);
        expect(Number.isFinite(pt.r)).toBe(true);
      }
    }

    const withBurst = computeWaterFxParticles('idleRipples', 1.0, 0.8);
    const dropBurstCount = withBurst.filter((p) => p.kind === 'drop').length;
    expect(dropBurstCount).toBe(6);
  });

  it('continuously spring-interpolates all 17 parametric rig states with zero snapping', () => {
    const stateIds = Object.keys(PARAMETRIC_POSES) as AikoRigStateId[];
    expect(stateIds.length).toBe(17);

    const live = cloneParametricValues(PARAMETRIC_POSES.senang);
    const target = PARAMETRIC_POSES.tidur;

    // Halfway step smoothly moves toward target without jumping straight to 100%
    approachParametricValues(live, target, 0.05, 10);
    expect(live.upperLid).toBeGreaterThan(0.1);
    expect(live.upperLid).toBeLessThan(0.9);
    expect(live.bodyScaleX).toBeGreaterThan(1.0);
    expect(live.bodyScaleX).toBeLessThan(target.bodyScaleX);

    // After 60 frames (~1 second), converges cleanly within 0.01
    for (let i = 0; i < 60; i++) {
      approachParametricValues(live, target, 1 / 60, 10.5);
    }
    expect(Math.abs(live.upperLid - target.upperLid)).toBeLessThan(0.01);
    expect(Math.abs(live.bodyScaleX - target.bodyScaleX)).toBeLessThan(0.01);

    // Parametric droplet contour with crown-tip whip & drag pull produces clean closed SVG path
    const path = buildParametricDropletPath({
      bodyScaleX: live.bodyScaleX,
      bodyScaleY: live.bodyScaleY,
      bottomSpread: live.bottomSpread,
      crownShiftX: live.crownShiftX,
      crownLiftY: live.crownLiftY,
      crownLagX: -8.5,
      crownLagY: 6.2,
      ripplePhase: 1.5,
      rippleAmp: 1.8,
      squish: 0.2,
      dragX: 12,
      dragY: -6,
    });
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path.includes('NaN')).toBe(false);

    const brows = buildParametricBrows(live);
    expect(brows.left.startsWith('M')).toBe(true);
    expect(brows.right.startsWith('M')).toBe(true);

    const mouth = buildParametricMouth({
      mouthWidth: 1.1,
      mouthSmile: 0.9,
      mouthOpen: 0.7,
      mouthYOffset: 0,
    });
    expect(mouth.fillOpacity).toBeGreaterThan(0.9);
    expect(mouth.fillPath.includes('NaN')).toBe(false);

    const lip = computeContinuousLipSync(1.23);
    expect(lip.openDelta).toBeGreaterThanOrEqual(0);
    expect(lip.openDelta).toBeLessThanOrEqual(1);
    expect(resolveParametricStateId({ isSpeaking: true })).toBe('speaking');
  });

  it('samples all 7 choreographed multi-beat Disney-12-Principles action clips smoothly', () => {
    const clipIds = Object.keys(AIKO_ACTION_CLIPS) as AikoActionClipId[];
    expect(clipIds.length).toBe(7);

    for (const id of clipIds) {
      const def = AIKO_ACTION_CLIPS[id];
      const start = sampleActionClip(id, 0.05);
      const mid = sampleActionClip(id, def.durationSec * 0.4);
      const end = sampleActionClip(id, def.durationSec + 0.01);

      expect(start.finished).toBe(false);
      expect(mid.finished).toBe(false);
      expect(end.finished).toBe(true);
      expect(Number.isFinite(mid.sample.y)).toBe(true);
      expect(Number.isFinite(mid.sample.squish)).toBe(true);
      expect(Number.isFinite(mid.sample.crownWhipX)).toBe(true);
    }

    // Verify jumpSplash has true anticipation crouch (+y, +squish) followed by upward leap (-y)
    const anticipation = sampleActionClip('jumpSplash', 0.12);
    const airborne = sampleActionClip('jumpSplash', 0.36);
    expect(anticipation.sample.y).toBeGreaterThan(0);
    expect(anticipation.sample.squish).toBeGreaterThan(0);
    expect(airborne.sample.y).toBeLessThan(-10);
  });

  it('computes 4-layer landing splash, organic puddle (bercak air), ballistic teardrops & semangat hop landings', () => {
    const idleSplash = computeWaterSplashFrame(-1);
    expect(idleSplash.active).toBe(false);
    expect(idleSplash.puddleOpacity).toBe(0);

    const earlySplash = computeWaterSplashFrame(0.14, 1.1);
    expect(earlySplash.active).toBe(true);
    expect(earlySplash.puddlePath.startsWith('M')).toBe(true);
    expect(earlySplash.puddlePath.endsWith('Z')).toBe(true);
    expect(earlySplash.puddleOpacity).toBeGreaterThan(0.4);
    expect(earlySplash.crownOpacity).toBeGreaterThan(0.5);
    expect(earlySplash.drops.length).toBe(8);
    expect(earlySplash.ripples.length).toBe(2);
    expect(earlySplash.specks.length).toBe(4);

    // Ballistic teardrop launches upward above floor on early impact
    const flyingDrops = earlySplash.drops.filter((d) => d.opacity > 0.2 && d.y < SPLASH_FLOOR_Y - 12);
    expect(flyingDrops.length).toBeGreaterThanOrEqual(4);

    // Later phase: settled surface bercak specks appear on the floor
    const lateSplash = computeWaterSplashFrame(0.35, 1.1);
    const visibleSpecks = lateSplash.specks.filter((s) => s.opacity > 0.3);
    expect(visibleSpecks.length).toBe(4);

    // Puddle path stays finite and valid
    const puddle = buildOrganicPuddlePath(120, SPLASH_FLOOR_Y, 55, 11, 1.2);
    expect(puddle.includes('NaN')).toBe(false);

    // Semangat & Merayakan run rhythmic hop -> impact splash cycles; calm states return null
    expect(sampleRhythmicHopCycle('senang', 0.5)).toBeNull();
    const semangatJump = sampleRhythmicHopCycle('semangat', 0.52); // mid-air
    const semangatLand = sampleRhythmicHopCycle('semangat', 0.92); // just landed!
    expect(semangatJump).not.toBeNull();
    expect(semangatJump!.y).toBeLessThan(-15);
    expect(semangatLand).not.toBeNull();
    expect(semangatLand!.splashAgeSec).toBeGreaterThanOrEqual(0);
    expect(semangatLand!.splashAgeSec).toBeLessThan(0.3);

    // Expressive mood motions fire once every ~5.6s with calm breathing rest in between
    const fokusShiver = sampleMoodMotion('fokus', 0.68);
    const fokusStompHop = sampleMoodMotion('fokus', 1.18);
    const fokusLanding = sampleMoodMotion('fokus', 1.45);
    const fokusRest = sampleMoodMotion('fokus', 3.5);
    expect(fokusShiver).not.toBeNull();
    expect(Math.abs(fokusShiver!.x) + Math.abs(fokusShiver!.tiltDeg)).toBeGreaterThan(1);
    expect(fokusStompHop!.y).toBeLessThan(-5);
    expect(fokusLanding!.splashAgeSec).toBeGreaterThanOrEqual(0);
    expect(fokusRest).toBeNull();

    for (const moodId of ['sedih', 'tidur', 'surprised', 'catatan', 'dizzy', 'senang'] as const) {
      const m = sampleMoodMotion(moodId, 0.55);
      expect(m).not.toBeNull();
      expect(
        Math.abs(m!.x) + Math.abs(m!.y) + Math.abs(m!.tiltDeg) + Math.abs(m!.squish)
      ).toBeGreaterThan(0.5);
      expect(sampleMoodMotion(moodId, 3.8)).toBeNull();
    }

    // Progressive deadline annoyance escalates brow furrow, squint, frown, and heated blush without elongating body
    const mild = applyDeadlineAnnoyance(PARAMETRIC_POSES.fokus, 0.2);
    const furious = applyDeadlineAnnoyance(PARAMETRIC_POSES.fokus, 1.0);
    expect(furious.browTiltL).toBeLessThan(mild.browTiltL);
    expect(furious.upperLid).toBeGreaterThan(mild.upperLid);
    expect(furious.mouthSmile).toBeLessThan(mild.mouthSmile);
    expect(furious.roseBlushOp).toBeGreaterThan(mild.roseBlushOp);
    expect(furious.bodyScaleY).toBeLessThanOrEqual(1.0);
    expect(semangatJump!.squish).toBeGreaterThanOrEqual(0);
  });

  it('unwraps react-native-svg WebShape elementRef.current on Web and passes numeric props on Native', () => {
    const domAttrs: Record<string, string> = {};
    const webShapeLikeNode = {
      elementRef: {
        current: {
          setAttribute: (k: string, v: string) => {
            domAttrs[k] = v;
          },
        },
      },
      // Simulate WebShape.setNativeProps ignoring top-level props
      setNativeProps: () => {
        throw new Error('Should unwrap elementRef.current instead of calling WebShape.setNativeProps');
      },
    };

    patchSvgNode(webShapeLikeNode, { d: 'M0,0 L10,10 Z', opacity: 0.85 });
    expect(domAttrs.d).toBe('M0,0 L10,10 Z');
    expect(domAttrs.opacity).toBe('0.85');

    patchSvgTransform(webShapeLikeNode, 5, -8, 10, 1, 1, 120, 126, { opacity: 0.9 });
    expect(domAttrs.transform).toContain('matrix(');
    expect(domAttrs.opacity).toBe('0.9');

    let nativeReceived: any = null;
    const nativeSvgNode = {
      setNativeProps: (p: any) => {
        nativeReceived = p;
      },
    };
    patchSvgTransform(nativeSvgNode, 3, -6, 0, 1, 1, 0, 0, { opacity: 0.75 });
    expect(Array.isArray(nativeReceived.matrix)).toBe(true);
    expect(nativeReceived.matrix.length).toBe(6);
    expect(typeof nativeReceived.opacity).toBe('number');
    expect(nativeReceived.opacity).toBe(0.75);
  });

  it('generates continuously animated multi-layer living streak flame contours', () => {
    const outer0 = buildOuterFlamePath(0);
    const outer1 = buildOuterFlamePath(0.35);
    const mid0 = buildMidFlamePath(0.2);
    const core0 = buildCoreFlamePath(0.2);

    expect(outer0.startsWith('M')).toBe(true);
    expect(outer0.endsWith('Z')).toBe(true);
    expect(outer0.includes('NaN')).toBe(false);
    expect(outer1).not.toBe(outer0);
    expect(mid0.startsWith('M') && mid0.endsWith('Z') && !mid0.includes('NaN')).toBe(true);
    expect(core0.startsWith('M') && core0.endsWith('Z') && !core0.includes('NaN')).toBe(true);
  });

  it('computes attached droplet hands & feet with open/clenched swap across moods and greet reveal', () => {
    expect(DEW_MITTEN_LEFT_PATH.startsWith('M') && DEW_MITTEN_LEFT_PATH.endsWith('Z')).toBe(true);
    expect(DEW_MITTEN_RIGHT_PATH.startsWith('M') && DEW_MITTEN_RIGHT_PATH.endsWith('Z')).toBe(true);
    expect(DEW_FIST_PATH.startsWith('M') && DEW_FIST_PATH.endsWith('Z')).toBe(true);
    expect(DEW_FOOT_PATH.startsWith('M') && DEW_FOOT_PATH.endsWith('Z')).toBe(true);

    // Fokus swaps to akimbo hands-on-hips + bent stomping right leg
    const fokusLimbs = computeTargetFloatingLimbs({
      stateId: 'fokus',
      t: 0.5,
      annoyanceLevel: 0.9,
      bodyX: 0,
      bodyY: 0,
      tiltDeg: 0,
      squish: 0,
      activeClip: null,
      greetActive: false,
      greetElapsed: 0,
    });
    expect(fokusLimbs.clenched).toBe(true);
    expect(fokusLimbs.stompRight).toBe(true);

    // Merayakan raises both open liquid arms high cheering
    const celebrateLimbs = computeTargetFloatingLimbs({
      stateId: 'merayakan',
      t: 0.3,
      bodyX: 0,
      bodyY: 0,
      tiltDeg: 0,
      squish: 0,
      activeClip: null,
      greetActive: false,
      greetElapsed: 0,
    });
    expect(celebrateLimbs.clenched).toBe(false);
    expect(celebrateLimbs.stompRight).toBe(false);
    expect(celebrateLimbs.handL.rotDeg).toBeGreaterThan(30);
    expect(celebrateLimbs.handR.rotDeg).toBeLessThan(-30);

    // Sedih droops both arms downward & turns feet slightly inward
    const sadLimbs = computeTargetFloatingLimbs({
      stateId: 'sedih',
      t: 0.4,
      bodyX: 0,
      bodyY: 0,
      tiltDeg: 0,
      squish: 0,
      activeClip: null,
      greetActive: false,
      greetElapsed: 0,
    });
    expect(sadLimbs.handL.rotDeg).toBeLessThan(-65);
    expect(sadLimbs.handR.rotDeg).toBeGreaterThan(65);
    expect(sadLimbs.footL.rotDeg).toBeLessThan(0);
    expect(sadLimbs.footR.rotDeg).toBeGreaterThan(0);

    // Hidden during sky raindrop fall (< 1.50s), visible after morph reveal (> 1.88s)
    const fallingLimbs = computeTargetFloatingLimbs({
      stateId: 'senang',
      t: 0.8,
      bodyX: 0,
      bodyY: 0,
      tiltDeg: 0,
      squish: 0,
      activeClip: null,
      greetActive: true,
      greetElapsed: 0.8,
    });
    expect(fallingLimbs.handL.opacity).toBe(0);

    const live = createInitialLimbsPose();
    approachFloatingLimbs(live, fokusLimbs, 0.05, 15);
    expect(live.clenched).toBe(true);
    expect(live.stompRight).toBe(true);
    expect(fokusLimbs.footR.scale).toBeGreaterThan(1.0);

    // Tidur retracts arms & legs completely so only the sleeping teardrop body drops down
    const sleepLimbs = computeTargetFloatingLimbs({
      stateId: 'tidur',
      t: 1.0,
      bodyX: 0,
      bodyY: 0,
      tiltDeg: 0,
      squish: 0,
      activeClip: null,
      greetActive: false,
      greetElapsed: 0,
    });
    expect(sleepLimbs.handL.opacity).toBe(0);
    expect(sleepLimbs.handR.opacity).toBe(0);
    expect(sleepLimbs.footL.opacity).toBe(0);
    expect(sleepLimbs.footR.opacity).toBe(0);
    expect(PARAMETRIC_POSES.tidur.bodyBaseY).toBeGreaterThanOrEqual(20);
  });

  it('morphs all 11 one-piece 18-vertex MorphAiko silhouettes continuously without NaN', () => {
    const keys = Object.keys(MORPH_BODY_SHAPES) as Array<keyof typeof MORPH_BODY_SHAPES>;
    expect(keys.length).toBe(11);
    for (const k of keys) {
      expect(MORPH_BODY_SHAPES[k].length).toBe(108);
      const d = buildMorphBodySvgPath(MORPH_BODY_SHAPES[k], {
        scaleX: 1.04,
        scaleY: 0.96,
        armSway: 0.5,
        waveSwing: k === 'wave' ? 0.85 : 0,
      });
      expect(d.startsWith('M')).toBe(true);
      expect(d.endsWith('Z')).toBe(true);
      expect(d.includes('NaN')).toBe(false);
    }

    // Liquid sky-drop sequence: dropBead -> dropStretch -> raindrop morphs cleanly without NaN
    const dropMid = new Array<number>(108);
    lerpMorphVertices(MORPH_BODY_SHAPES.dropBead, MORPH_BODY_SHAPES.dropStretch, 0.5, dropMid);
    const dropStretchPath = buildMorphBodySvgPath(dropMid);
    expect(dropStretchPath.startsWith('M') && dropStretchPath.endsWith('Z') && !dropStretchPath.includes('NaN')).toBe(true);
    lerpMorphVertices(MORPH_BODY_SHAPES.dropStretch, MORPH_BODY_SHAPES.raindrop, 0.5, dropMid);
    const dropFallPath = buildMorphBodySvgPath(dropMid);
    expect(dropFallPath.startsWith('M') && dropFallPath.endsWith('Z') && !dropFallPath.includes('NaN')).toBe(true);

    // Active waveSwing & climbPeek deform real one-piece arms cleanly without NaN
    const waveLeft = buildMorphBodySvgPath(MORPH_BODY_SHAPES.wave, { waveSwing: -1 });
    const waveRight = buildMorphBodySvgPath(MORPH_BODY_SHAPES.wave, { waveSwing: 1 });
    expect(waveLeft).not.toBe(waveRight);

    const climbLeft = buildMorphBodySvgPath(MORPH_BODY_SHAPES.rest, { climbPhase: 1, climbStrength: 1 });
    const climbRight = buildMorphBodySvgPath(MORPH_BODY_SHAPES.rest, { climbPhase: -1, climbStrength: 1 });
    expect(climbLeft).not.toBe(climbRight);
    expect(climbLeft.includes('NaN')).toBe(false);
    expect(climbRight.includes('NaN')).toBe(false);
    expect(resolveMorphBodyPoseKey('listening', 'climbPeek')).toBe('rest');

    const out = new Array<number>(108);
    lerpMorphVertices(MORPH_BODY_SHAPES.listen, MORPH_BODY_SHAPES.think, 0.5, out);
    const midPath = buildMorphBodySvgPath(out);
    expect(midPath.startsWith('M') && midPath.endsWith('Z') && !midPath.includes('NaN')).toBe(true);

    expect(resolveMorphBodyPoseKey('diam', null)).toBe('rest');
    expect(resolveMorphBodyPoseKey('menyapa', null)).toBe('wave');
    expect(resolveMorphBodyPoseKey('listening', null)).toBe('listen');
    expect(resolveMorphBodyPoseKey('catatan', null)).toBe('think');
    expect(resolveMorphBodyPoseKey('fokus', null)).toBe('akimbo');
    expect(resolveMorphBodyPoseKey('tidur', null)).toBe('armless');
    expect(resolveMorphBodyPoseKey('merayakan', null)).toBe('cheer');
  });
});
