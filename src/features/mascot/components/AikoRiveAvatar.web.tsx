import React from 'react';
import { AikoVectorRig, AikoVectorRigProps } from './AikoVectorRig';

export type AikoRiveAvatarProps = AikoVectorRigProps;

/**
 * Web implementation of AikoRiveAvatar:
 * Renders the 60fps fluid translucent water-droplet AikoVectorRig with 100% offline reliability
 * (native Android/iOS builds render assets/aiko.riv via @rive-app/react-native GPU runtime).
 */
export const AikoRiveAvatar: React.FC<AikoRiveAvatarProps> = (props) => {
  return <AikoVectorRig {...props} />;
};

