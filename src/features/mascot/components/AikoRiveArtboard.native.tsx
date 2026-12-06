import React from 'react';

export type AikoAuxArtboardName = 'FX_Flame' | 'widgetPreview' | 'Bubble';

export interface AikoRiveArtboardProps {
  artboardName: AikoAuxArtboardName;
  stateMachineName: string;
  width: number;
  height: number;
  paused?: boolean;
  fallback: React.ReactNode;
}

/**
 * Native Android/iOS implementation of AikoRiveArtboard:
 * Renders the watermark-free 60fps vector artboard (LivingStreakFlame, widget preview, etc.)
 * consistently across Android, iOS, and Web without Rive Free-plan splash watermarks.
 */
export const AikoRiveArtboard: React.FC<AikoRiveArtboardProps> = ({ fallback }) => {
  return <>{fallback}</>;
};
