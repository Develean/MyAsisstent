import React from 'react';
import type { AikoRiveArtboardProps } from './AikoRiveArtboard.native';

export type { AikoAuxArtboardName, AikoRiveArtboardProps } from './AikoRiveArtboard.native';

/**
 * Web implementation of AikoRiveArtboard:
 * Renders the crisp watermark-free vector fallback (LivingStreakFlame, widget preview, etc.)
 * without triggering Rive Free-plan splash watermarks on Web.
 */
export const AikoRiveArtboard: React.FC<AikoRiveArtboardProps> = ({ fallback }) => {
  return <>{fallback}</>;
};
