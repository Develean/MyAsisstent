import React from 'react';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';

export type AikoRiveAvatarProps = AikoVectorRigProps;

/**
 * Web implementation of AikoRiveAvatar:
 * Renders the live 60fps fluid water-droplet AikoVectorRig on Web,
 * including native real-time 6-segment cubic-Bézier raindrop -> splash -> Aiko morphing
 * whenever momentTrigger="greet" is set (zero 2-image crossfade!).
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  return <AikoVectorRig {...props} />;
};
