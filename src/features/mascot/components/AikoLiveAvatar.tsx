import React from 'react';
import { AikoMood, AikoPose } from '../services/aikoBrain';
import { AikoVectorRig } from './AikoVectorRig';
import { AikoRigStateId } from '../assets/aikoParametricRig';
import { AikoActionClipId } from '../assets/aikoActionClips';

interface AikoLiveAvatarProps {
  size?: number;
  pose?: AikoPose;
  mood?: AikoMood;
  stateId?: AikoRigStateId;
  isListening?: boolean;
  isThinking?: boolean;
  isSpeaking?: boolean;
  onDark?: boolean;
  impulseNonce?: number;
  actionClip?: AikoActionClipId;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/**
 * Reusable living water-droplet Aiko avatar powered by the zero-rerender 60/120fps fluid AikoVectorRig.
 */
export const AikoLiveAvatar: React.FC<AikoLiveAvatarProps> = (props) => {
  return <AikoVectorRig {...props} />;
};
