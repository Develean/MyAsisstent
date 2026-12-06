import React from 'react';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';

export type AikoRiveAvatarProps = AikoVectorRigProps;

/**
 * Web implementation of AikoRiveAvatar:
 * Renders the watermark-free 60fps fluid water-droplet AikoVectorRig on Web
 * (seamless liquid-fused `diam` arms, forward-stomp `fokus`, body-only drop-down `tidur`,
 * and continuous 6-segment cubic-Bézier raindrop -> splash -> Aiko morph for `greet`).
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  return <AikoVectorRig {...props} />;
};
