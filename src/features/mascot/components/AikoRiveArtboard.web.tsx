import React from 'react';
import type { AikoRiveArtboardProps } from './AikoRiveArtboard.native';

export type { AikoAuxArtboardName, AikoRiveArtboardProps } from './AikoRiveArtboard.native';

export const AikoRiveArtboard: React.FC<AikoRiveArtboardProps> = ({ fallback }) => {
  return <>{fallback}</>;
};

