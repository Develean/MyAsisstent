import React, { Component, useMemo, useState } from 'react';
import { View } from 'react-native';

export type AikoAuxArtboardName = 'FX_Flame' | 'widgetPreview' | 'Bubble';

export interface AikoRiveArtboardProps {
  artboardName: AikoAuxArtboardName;
  stateMachineName: string;
  width: number;
  height: number;
  paused?: boolean;
  fallback: React.ReactNode;
}

const AIKO_RIV_ASSET = require('../../../../assets/aiko.riv');
type RiveModuleShape = typeof import('@rive-app/react-native');

let cachedMod: RiveModuleShape | null | undefined;
function getRiveModule(): RiveModuleShape | null {
  if (cachedMod !== undefined) return cachedMod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@rive-app/react-native') as RiveModuleShape;
    if (mod && typeof mod.RiveView === 'function' && typeof mod.useRiveFile === 'function') {
      cachedMod = mod;
      return cachedMod;
    }
  } catch {
    // Expected in Expo Go / unit tests
  }
  cachedMod = null;
  return null;
}

class ArtboardErrorBoundary extends Component<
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

const NativeAuxArtboard: React.FC<{
  riveMod: RiveModuleShape;
  props: AikoRiveArtboardProps;
}> = ({ riveMod, props }) => {
  const { RiveView, Fit, Alignment, useRiveFile } = riveMod;
  const { riveFile, error } = useRiveFile(AIKO_RIV_ASSET);
  const [failed, setFailed] = useState(false);

  if (error || failed || !riveFile) {
    return <>{props.fallback}</>;
  }

  return (
    <View style={{ width: props.width, height: props.height }} pointerEvents="none">
      <RiveView
        file={riveFile}
        artboardName={props.artboardName}
        stateMachineName={props.stateMachineName}
        fit={Fit.Contain}
        alignment={Alignment.Center}
        autoPlay={!props.paused}
        paused={Boolean(props.paused)}
        style={{ width: props.width, height: props.height }}
        onError={() => setFailed(true)}
      />
    </View>
  );
};

export const AikoRiveArtboard: React.FC<AikoRiveArtboardProps> = (props) => {
  const riveMod = useMemo(() => getRiveModule(), []);
  if (!riveMod) {
    return <>{props.fallback}</>;
  }
  return (
    <ArtboardErrorBoundary fallback={props.fallback}>
      <NativeAuxArtboard riveMod={riveMod} props={props} />
    </ArtboardErrorBoundary>
  );
};

