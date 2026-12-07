import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, Pressable, View } from 'react-native';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';
import {
  AIKO_RIVE_ARTBOARD,
  AIKO_RIVE_STATE_MACHINE,
  AIKO_RIVE_VIEW_MODEL,
  AikoMomentTriggerName,
  AikoRiveTriggerName,
  resolveAikoRiveInputs,
  resolveAutoStateTrigger,
  resolveImpulseTrigger,
  sampleProceduralMouthOpen,
} from '../services/aikoRiveMapper';
import { AikoRigStateId } from '../assets/aikoParametricRig';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { AikoGreetIntroAnimator } from '../moments/AikoGreetIntroAnimator';

export type AikoRiveAvatarProps = AikoVectorRigProps;

const AIKO_RIV_ASSET = require('../../../../assets/aiko.riv');
const AIKO_STATIC_DROPLET_ASSET = require('../../../../assets/aiko-droplet.png');

type RiveModuleShape = typeof import('@rive-app/react-native');

let cachedRiveModule: RiveModuleShape | null | undefined;

function loadNativeRiveModule(): RiveModuleShape | null {
  if (cachedRiveModule !== undefined) return cachedRiveModule;
  try {
    // Only succeeds in Development Build / EAS Build where Nitro native modules are linked.
    // In Expo Go or unit tests without native binaries, falls back gracefully to droplet AikoVectorRig.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@rive-app/react-native') as RiveModuleShape;
    if (mod && typeof mod.RiveView === 'function' && typeof mod.useRiveFile === 'function') {
      cachedRiveModule = mod;
      return cachedRiveModule;
    }
  } catch {
    // Expected in Expo Go / headless test environments
  }
  cachedRiveModule = null;
  return null;
}

class RiveErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const NativeRiveDropletView: React.FC<{
  riveMod: RiveModuleShape;
  props: AikoRiveAvatarProps;
  fallback: React.ReactNode;
}> = ({ riveMod, props, fallback }) => {
  const {
    RiveView,
    Fit,
    Alignment,
    useRive,
    useRiveFile,
    useViewModelInstance,
    useRiveNumber,
    useRiveBoolean,
    useRiveString,
    useRiveTrigger,
  } = riveMod;

  const size = props.size ?? 110;
  const width = size;
  const height = Math.round(size * (256 / 240));

  const [isPaused, setIsPaused] = useState(false);
  const [renderFailed, setRenderFailed] = useState(false);

  const { riveViewRef, setHybridRef } = useRive();
  const { riveFile, error: fileError } = useRiveFile(AIKO_RIV_ASSET);
  const { instance: vmi, error: vmError } = useViewModelInstance(riveFile, {
    async: true,
    viewModelName: AIKO_RIVE_VIEW_MODEL,
  });

  // Bind all 16 ViewModel properties (Bab 12.1 contract)
  const { setValue: setStateId } = useRiveNumber('stateId', vmi);
  const { setValue: setIsListening } = useRiveBoolean('isListening', vmi);
  const { setValue: setIsThinking } = useRiveBoolean('isThinking', vmi);
  const { setValue: setIsSpeaking } = useRiveBoolean('isSpeaking', vmi);
  const { setValue: setOnDark } = useRiveBoolean('onDark', vmi);
  const { setValue: setGazeX } = useRiveNumber('gazeX', vmi);
  const { setValue: setGazeY } = useRiveNumber('gazeY', vmi);
  const { setValue: setTilt } = useRiveNumber('tilt', vmi);
  const { setValue: setSquish } = useRiveNumber('squish', vmi);
  const { setValue: setMouthOpen } = useRiveNumber('mouthOpen', vmi);

  const { trigger: trigJumpSplash } = useRiveTrigger('trigJumpSplash', vmi);
  const { trigger: trigCelebrate } = useRiveTrigger('trigCelebrate', vmi);
  const { trigger: trigWave } = useRiveTrigger('trigWave', vmi);
  const { trigger: trigPoke } = useRiveTrigger('trigPoke', vmi);
  const { trigger: trigPet } = useRiveTrigger('trigPet', vmi);
  const { trigger: trigGiggle } = useRiveTrigger('trigGiggle', vmi);

  // Bind Bab 14 moment extensions (single aiko.riv contract + welcome greet)
  const { setValue: setIsReading } = useRiveBoolean('isReading', vmi);
  const { trigger: trigGreet } = useRiveTrigger('greet', vmi);
  const { trigger: trigWelcomeEntrance } = useRiveTrigger('welcomeEntrance', vmi);
  const { trigger: trigClaimCelebration } = useRiveTrigger('claimCelebration', vmi);
  const { trigger: trigStreakBirth } = useRiveTrigger('streakBirth', vmi);
  const { setValue: setStreakDays } = useRiveNumber('streakDays', vmi);
  const { setValue: setStreakPrev } = useRiveNumber('streakPrev', vmi);
  const { setValue: setTotalExp } = useRiveNumber('totalExp', vmi);
  const { setValue: setBonusExp } = useRiveNumber('bonusExp', vmi);
  const { setValue: setTierLabel } = useRiveString('tierLabel', vmi);
  const { setValue: setDurationMinutes } = useRiveNumber('durationMinutes', vmi);

  const fireMomentTrigger = useMemo(
    () => (name: AikoMomentTriggerName) => {
      switch (name) {
        case 'greet':
          trigGreet();
          break;
        case 'welcomeEntrance':
          trigWelcomeEntrance();
          break;
        case 'claimCelebration':
          trigClaimCelebration();
          break;
        case 'streakBirth':
          trigStreakBirth();
          break;
      }
      riveViewRef?.play();
    },
    [trigGreet, trigWelcomeEntrance, trigClaimCelebration, trigStreakBirth, riveViewRef]
  );

  const fireTrigger = useMemo(
    () => (name: AikoRiveTriggerName) => {
      switch (name) {
        case 'trigJumpSplash':
          trigJumpSplash();
          break;
        case 'trigCelebrate':
          trigCelebrate();
          break;
        case 'trigWave':
          trigWave();
          break;
        case 'trigPoke':
          trigPoke();
          break;
        case 'trigPet':
          trigPet();
          break;
        case 'trigGiggle':
          trigGiggle();
          break;
      }
      riveViewRef?.play();
    },
    [trigJumpSplash, trigCelebrate, trigWave, trigPoke, trigPet, trigGiggle, riveViewRef]
  );

  // Pause Rive GPU loop when app goes to background (Bab 17.5)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const inactive = nextState !== 'active';
      setIsPaused(inactive);
      if (inactive) riveViewRef?.pause();
      else riveViewRef?.play();
    });
    return () => sub.remove();
  }, [riveViewRef]);

  const inputs = useMemo(
    () =>
      resolveAikoRiveInputs({
        pose: props.pose,
        mood: props.mood,
        stateId: props.stateId,
        isListening: props.isListening,
        isThinking: props.isThinking,
        isSpeaking: props.isSpeaking,
        isReading: props.isReading,
        onDark: props.onDark,
        externalGaze: props.externalGaze,
        externalTilt: props.externalTilt,
        externalSquish: props.externalSquish,
        streakDays: props.streakDays,
        streakPrev: props.streakPrev,
        totalExp: props.totalExp,
        bonusExp: props.bonusExp,
        tierLabel: props.tierLabel,
        durationMinutes: props.durationMinutes,
      }),
    [
      props.pose,
      props.mood,
      props.stateId,
      props.isListening,
      props.isThinking,
      props.isSpeaking,
      props.isReading,
      props.onDark,
      props.externalGaze,
      props.externalTilt,
      props.externalSquish,
      props.streakDays,
      props.streakPrev,
      props.totalExp,
      props.bonusExp,
      props.tierLabel,
      props.durationMinutes,
    ]
  );

  // Sync ViewModel values into native Rive runtime (no JS per-frame SVG work!)
  const prevStateKeyRef = useRef<AikoRigStateId | null>(null);
  useEffect(() => {
    if (!vmi) return;
    setStateId(inputs.stateId);
    setIsListening(inputs.isListening);
    setIsThinking(inputs.isThinking);
    setIsSpeaking(inputs.isSpeaking);
    setIsReading(inputs.isReading);
    setOnDark(inputs.onDark);
    setGazeX(inputs.gazeX);
    setGazeY(inputs.gazeY);
    setTilt(inputs.tilt);
    setSquish(inputs.squish);
    setStreakDays(inputs.streakDays);
    setStreakPrev(inputs.streakPrev);
    setTotalExp(inputs.totalExp);
    setBonusExp(inputs.bonusExp);
    setTierLabel(inputs.tierLabel);
    setDurationMinutes(inputs.durationMinutes);

    const autoTrig = resolveAutoStateTrigger(prevStateKeyRef.current, inputs.stateKey);
    prevStateKeyRef.current = inputs.stateKey;
    if (autoTrig) {
      fireTrigger(autoTrig);
    }
  }, [
    vmi,
    inputs,
    setStateId,
    setIsListening,
    setIsThinking,
    setIsSpeaking,
    setIsReading,
    setOnDark,
    setGazeX,
    setGazeY,
    setTilt,
    setSquish,
    setStreakDays,
    setStreakPrev,
    setTotalExp,
    setBonusExp,
    setTierLabel,
    setDurationMinutes,
    fireTrigger,
  ]);

  // Fire moment entrance trigger ONLY AFTER both vmi AND riveViewRef are attached
  // so native Rive never drops the initial 'greet' trigger on mount!
  const firedMomentKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!vmi || !riveViewRef || !props.momentTrigger) return;
    const key = `${props.momentTrigger}:${props.momentNonce ?? 0}`;
    if (firedMomentKeyRef.current === key) return;
    firedMomentKeyRef.current = key;
    const timer = setTimeout(() => {
      fireMomentTrigger(props.momentTrigger!);
    }, 40);
    return () => clearTimeout(timer);
  }, [vmi, riveViewRef, props.momentTrigger, props.momentNonce, fireMomentTrigger]);

  // Fire one-shot action clips when impulseNonce increments (including initial mount nonce > 0)
  const lastImpulseRef = useRef(0);
  useEffect(() => {
    const nextNonce = props.impulseNonce ?? 0;
    if (!vmi || nextNonce === lastImpulseRef.current) return;
    lastImpulseRef.current = nextNonce;
    if (nextNonce > 0) {
      fireTrigger(resolveImpulseTrigger(props.actionClip));
    }
  }, [vmi, props.impulseNonce, props.actionClip, fireTrigger]);

  // Lightweight procedural mouthOpen cadence ONLY while isSpeaking === true (Bab 15)
  useEffect(() => {
    if (!vmi) return;
    if (!inputs.isSpeaking || isPaused) {
      setMouthOpen(0);
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      setMouthOpen(sampleProceduralMouthOpen(elapsedSec));
    }, 55);
    return () => {
      clearInterval(timer);
      setMouthOpen(0);
    };
  }, [vmi, inputs.isSpeaking, isPaused, setMouthOpen]);

  if (fileError || vmError || renderFailed) {
    return <>{fallback}</>;
  }

  // While native Rive file/ViewModel loads (~40-100ms):
  // - If momentTrigger is 'greet', hold a clean transparent stage so Aiko never flashes before TetesPolos fades in.
  // - Otherwise hold the pixel-matched droplet silhouette so tab transitions are seamless.
  if (!riveFile || !vmi) {
    if (props.momentTrigger === 'greet') {
      return <View style={{ width, height }} />;
    }
    return <StaticDropletFallback props={props} />;
  }

  const handlePress = () => {
    triggerHaptic('light');
    fireTrigger(props.actionClip ? resolveImpulseTrigger(props.actionClip) : 'trigPoke');
    props.onPress?.();
  };

  const isGreetStage = props.momentTrigger === 'greet';
  const skyExtraPx = isGreetStage ? Math.round(width * (190 / 240)) : 0;

  const content = (
    <View
      style={{ width, height, overflow: isGreetStage ? 'visible' : 'hidden' }}
      pointerEvents="none"
    >
      <RiveView
        hybridRef={setHybridRef}
        file={riveFile}
        artboardName={AIKO_RIVE_ARTBOARD}
        stateMachineName={AIKO_RIVE_STATE_MACHINE}
        dataBind={vmi}
        fit={Fit.Contain}
        alignment={isGreetStage ? Alignment.BottomCenter : Alignment.Center}
        autoPlay={true}
        paused={isPaused}
        style={
          isGreetStage
            ? { width, height: height + skyExtraPx, position: 'absolute', bottom: 0, left: 0 }
            : { width, height }
        }
        onError={() => setRenderFailed(true)}
      />
    </View>
  );

  if (props.onPress) {
    return (
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel || 'Maskot Aiko tetesan air hidup'}
        style={{ width, height, alignItems: 'center', justifyContent: 'center' }}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={props.accessibilityLabel || 'Maskot Aiko tetesan air hidup'}
      style={{ width, height, alignItems: 'center', justifyContent: 'center' }}
    >
      {content}
    </View>
  );
};

/**
 * Safe zero-SVG, zero-rAF native-driver animated fallback for Expo Go / Rive load failures (Bab 4.7).
 * Uses hardware-composited RN Animated transforms so Aiko still breathes, floats, and squishes on tap
 * without any SVG per-frame loop!
 */
const StaticDropletFallback: React.FC<{ props: AikoRiveAvatarProps }> = ({ props }) => {
  const size = props.size ?? 110;
  const height = Math.round(size * (256 / 240));

  const floatY = useRef(new Animated.Value(0)).current;
  const breathX = useRef(new Animated.Value(1)).current;
  const breathY = useRef(new Animated.Value(1)).current;
  const tapSquish = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(floatY, {
            toValue: -7,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(floatY, {
            toValue: 0,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(breathX, {
            toValue: 0.94,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(breathX, {
            toValue: 1.04,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(breathY, {
            toValue: 1.05,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(breathY, {
            toValue: 0.95,
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatY, breathX, breathY]);

  const handleTap = () => {
    Animated.sequence([
      Animated.timing(tapSquish, {
        toValue: 0.86,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(tapSquish, {
        toValue: 1.08,
        duration: 140,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
      Animated.timing(tapSquish, {
        toValue: 1,
        duration: 160,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
    props.onPress?.();
  };

  const img = (
    <Animated.View
      style={{
        transform: [
          { translateY: floatY },
          { scaleX: Animated.multiply(breathX, tapSquish) },
          { scaleY: breathY },
        ],
      }}
    >
      <Image
        source={AIKO_STATIC_DROPLET_ASSET}
        style={{ width: size, height }}
        resizeMode="contain"
      />
    </Animated.View>
  );

  const wrapped =
    props.momentTrigger === 'greet' ? (
      <AikoGreetIntroAnimator size={size} height={height} active={true}>
        {img}
      </AikoGreetIntroAnimator>
    ) : (
      img
    );

  if (props.onPress) {
    return (
      <Pressable
        onPress={handleTap}
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel || 'Maskot Aiko tetesan air'}
        style={{ width: size, height, alignItems: 'center', justifyContent: 'center' }}
      >
        {wrapped}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={props.accessibilityLabel || 'Maskot Aiko tetesan air'}
      style={{ width: size, height, alignItems: 'center', justifyContent: 'center' }}
    >
      {wrapped}
    </View>
  );
};

/**
 * Native GPU-accelerated Water-Droplet Aiko powered by @rive-app/react-native (assets/aiko.riv)
 * with zero-crash fallback (static droplet PNG when staticFallback=true per Bab 4.7,
 * or AikoVectorRig in Expo Go).
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  const riveMod = useMemo(() => loadNativeRiveModule(), []);
  // For the welcome `greet` liquid morph, always use AikoVectorRig's true 6-segment cubic-Bézier
  // raindrop -> impact splash crown -> Aiko morph when native Rive isn't linked (e.g. Expo Go)
  // rather than a 2-image PNG swap!
  const fallback =
    props.staticFallback && props.momentTrigger !== 'greet' ? (
      <StaticDropletFallback props={props} />
    ) : (
      <AikoVectorRig {...props} />
    );

  if (!riveMod) {
    return fallback;
  }

  return (
    <RiveErrorBoundary fallback={fallback}>
      <NativeRiveDropletView riveMod={riveMod} props={props} fallback={fallback} />
    </RiveErrorBoundary>
  );
};

