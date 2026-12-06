import React from 'react';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';

export type AikoRiveAvatarProps = AikoVectorRigProps;

/**
 * Native Android/iOS implementation of AikoRiveAvatar:
 * Renders the exact new 18-vertex one-piece MorphAiko design via zero-rerender 60fps
 * AikoVectorRig — identical to Web, with zero Rive Free-plan splash watermark and
 * fluid raindrop -> splash pancake -> Aiko morphing, seamless `diam` arms,
 * forward-stomp `fokus`, and body-only drop-down `tidur`.
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  return <AikoVectorRig {...props} />;
};
