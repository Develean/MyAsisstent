import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';
import {
  AIKO_RIVE_ARTBOARD,
  AIKO_RIVE_STATE_MACHINE,
  AIKO_RIVE_VIEW_MODEL,
  AikoRiveTriggerName,
  resolveAikoRiveInputs,
  resolveAutoStateTrigger,
  resolveImpulseTrigger,
  sampleProceduralMouthOpen,
} from '../services/aikoRiveMapper';
import { AikoRigStateId } from '../assets/aikoParametricRig';
import { triggerHaptic } from '../../../shared/utils/haptics';

export type AikoRiveAvatarProps = AikoVectorRigProps;

const AIKO_RIV_ASSET = require('../../../../assets/aiko.riv');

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
        onDark: props.onDark,
        externalGaze: props.externalGaze,
        externalTilt: props.externalTilt,
        externalSquish: props.externalSquish,
      }),
    [
      props.pose,
      props.mood,
      props.stateId,
      props.isListening,
      props.isThinking,
      props.isSpeaking,
      props.onDark,
      props.externalGaze,
      props.externalTilt,
      props.externalSquish,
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
    setOnDark(inputs.onDark);
    setGazeX(inputs.gazeX);
    setGazeY(inputs.gazeY);
    setTilt(inputs.tilt);
    setSquish(inputs.squish);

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
    setOnDark,
    setGazeX,
    setGazeY,
    setTilt,
    setSquish,
    fireTrigger,
  ]);

  // Fire one-shot action clips when impulseNonce increments
  const lastImpulseRef = useRef(props.impulseNonce ?? 0);
  useEffect(() => {
    const nextNonce = props.impulseNonce ?? 0;
    if (!vmi || nextNonce === lastImpulseRef.current) return;
    lastImpulseRef.current = nextNonce;
    fireTrigger(resolveImpulseTrigger(props.actionClip));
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

  if (fileError || vmError || renderFailed || !riveFile || !vmi) {
    return <>{fallback}</>;
  }

  const handlePress = () => {
    triggerHaptic('light');
    fireTrigger(props.actionClip ? resolveImpulseTrigger(props.actionClip) : 'trigPoke');
    props.onPress?.();
  };

  const content = (
    <View style={{ width, height }} pointerEvents="none">
      <RiveView
        hybridRef={setHybridRef}
        file={riveFile}
        artboardName={AIKO_RIVE_ARTBOARD}
        stateMachineName={AIKO_RIVE_STATE_MACHINE}
        dataBind={vmi}
        fit={Fit.Contain}
        alignment={Alignment.Center}
        autoPlay={true}
        paused={isPaused}
        style={{ width, height }}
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
 * Native GPU-accelerated Water-Droplet Aiko powered by @rive-app/react-native (assets/aiko.riv)
 * with zero-crash fallback to AikoVectorRig in Expo Go or if the .riv fails to load.
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  const riveMod = useMemo(() => loadNativeRiveModule(), []);
  const fallback = <AikoVectorRig {...props} />;

  if (!riveMod) {
    return fallback;
  }

  return (
    <RiveErrorBoundary fallback={fallback}>
      <NativeRiveDropletView riveMod={riveMod} props={props} fallback={fallback} />
    </RiveErrorBoundary>
  );
};

