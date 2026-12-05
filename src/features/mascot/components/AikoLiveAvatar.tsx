import React from 'react';
import { AikoRiveAvatar, AikoRiveAvatarProps } from './AikoRiveAvatar';

export type AikoLiveAvatarProps = AikoRiveAvatarProps;

/**
 * Reusable living water-droplet Aiko avatar.
 * Renders assets/aiko.riv via native GPU @rive-app/react-native on EAS/Dev builds
 * with automatic fallback to fluid AikoVectorRig on Web & Expo Go.
 */
export const AikoLiveAvatar: React.FC<AikoLiveAvatarProps> = (props) => {
  return <AikoRiveAvatar {...props} />;
};
