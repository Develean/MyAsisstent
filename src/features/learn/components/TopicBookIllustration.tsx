import React from 'react';
import Svg, { Rect, Path, Circle, Line, Polygon, G } from 'react-native-svg';
import { LearnCategoryId } from '../data/mockBooks';

interface TopicBookIllustrationProps {
  category: LearnCategoryId;
  variant?: 'a' | 'b';
  size?: number;
}

/**
 * Custom editorial vector illustrations centered inside each pastel micro-book card
 * (evoking the playful bold object silhouettes from the Discover card layout).
 */
export const TopicBookIllustration: React.FC<TopicBookIllustrationProps> = ({
  category,
  variant = 'a',
  size = 92,
}) => {
  switch (category) {
    case 'basic_knowledge':
      return (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Open pocket book base */}
          <Path
            d="M14,68 C28,60 44,62 55,70 C66,62 82,60 96,68 L92,36 C79,30 65,32 55,39 C45,32 31,30 18,36 Z"
            fill="#FFFFFF"
            stroke="#5B21B6"
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <Path d="M55,39 L55,70" stroke="#7C3AED" strokeWidth={2.2} strokeLinecap="round" />
          {/* Soft book shadow spine */}
          <Path
            d="M16,72 C30,65 44,67 55,75 C66,67 80,65 94,72"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth={3.2}
            strokeLinecap="round"
            opacity={0.45}
          />
          {/* Glowing insight lightbulb hovering above book */}
          <Circle cx={55} cy={22} r={13} fill="#C4B5FD" stroke="#5B21B6" strokeWidth={2.3} />
          <Path
            d="M49,21 C49,17.5 51.8,15 55,15 C58.2,15 61,17.5 61,21 C61,23.5 59,25 58,27 L52,27 C51,25 49,23.5 49,21 Z"
            fill="#FEF08A"
            stroke="#5B21B6"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Line x1={55} y1={4} x2={55} y2={8} stroke="#7C3AED" strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={38} y1={14} x2={41} y2={16} stroke="#7C3AED" strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={72} y1={14} x2={69} y2={16} stroke="#7C3AED" strokeWidth={2.2} strokeLinecap="round" />
          {/* Subtle text lines on pages */}
          <Line x1={25} y1={46} x2={45} y2={48} stroke="#A78BFA" strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={26} y1={54} x2={43} y2={56} stroke="#C4B5FD" strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={65} y1={48} x2={84} y2={46} stroke="#A78BFA" strokeWidth={2.2} strokeLinecap="round" />
          <Line x1={66} y1={56} x2={82} y2={54} stroke="#C4B5FD" strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      );

    case 'life_skill':
      return variant === 'b' ? (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Speech bubbles + heart spark (Assertive Communication) */}
          <Rect
            x={16}
            y={20}
            width={50}
            height={34}
            rx={14}
            fill="#FFFFFF"
            stroke="#BE123C"
            strokeWidth={2.4}
          />
          <Path d="M28,54 L23,64 L38,54" fill="#FFFFFF" stroke="#BE123C" strokeWidth={2.2} strokeLinejoin="round" />
          <Rect
            x={44}
            y={38}
            width={50}
            height={34}
            rx={14}
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth={2.4}
          />
          <Path d="M82,72 L87,81 L72,72" fill="#FB7185" stroke="#9F1239" strokeWidth={2.2} strokeLinejoin="round" />
          <Line x1={26} y1={33} x2={52} y2={33} stroke="#FDA4AF" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={26} y1={41} x2={42} y2={41} stroke="#FECDD3" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={55} y1={52} x2={82} y2={52} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={55} y1={60} x2={74} y2={60} stroke="#FFE4E6" strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      ) : (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Compass / Focus timer emblem (Time Management & Life Skill) */}
          <Circle cx={55} cy={49} r={30} fill="#FFFFFF" stroke="#BE123C" strokeWidth={2.5} />
          <Circle cx={55} cy={49} r={23} fill="#FFE4E6" />
          {/* Top crown button */}
          <Rect x={47} y={10} width={16} height={7} rx={3.5} fill="#FB7185" stroke="#9F1239" strokeWidth={2.2} />
          {/* Active wedge slice */}
          <Path d="M55,49 L55,26 A23,23 0 0,1 76,58 Z" fill="#FB7185" opacity={0.85} />
          {/* Compass needle */}
          <Polygon points="55,31 60,49 55,66 50,49" fill="#9F1239" />
          <Circle cx={55} cy={49} r={4.2} fill="#FFFFFF" stroke="#9F1239" strokeWidth={2} />
          {/* Spark accents */}
          <Circle cx={88} cy={26} r={4} fill="#F43F5E" opacity={0.55} />
          <Circle cx={22} cy={30} r={3} fill="#FB7185" opacity={0.65} />
        </Svg>
      );

    case 'math':
      return (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Tilted notebook + geometric prism & Pi emblem */}
          <G transform="rotate(-6 55 48)">
            <Rect
              x={22}
              y={16}
              width={66}
              height={62}
              rx={14}
              fill="#FFFFFF"
              stroke="#1D4ED8"
              strokeWidth={2.5}
            />
            {/* Grid lines */}
            <Line x1={34} y1={28} x2={76} y2={28} stroke="#DBEAFE" strokeWidth={1.6} />
            <Line x1={34} y1={44} x2={76} y2={44} stroke="#DBEAFE" strokeWidth={1.6} />
            <Line x1={34} y1={60} x2={76} y2={60} stroke="#DBEAFE" strokeWidth={1.6} />
            <Line x1={46} y1={22} x2={46} y2={70} stroke="#DBEAFE" strokeWidth={1.6} />
            <Line x1={64} y1={22} x2={64} y2={70} stroke="#DBEAFE" strokeWidth={1.6} />
          </G>
          {/* Floating blue badge with Pi / wave curve */}
          <Circle cx={55} cy={47} r={21} fill="#3B82F6" stroke="#1E3A8A" strokeWidth={2.4} />
          <Path
            d="M44,41 L66,41 M49,41 L47,57 M60,41 L60,54 C60,56.5 62.5,57 64.5,56"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polygon points="84,18 93,31 75,31" fill="#93C5FD" stroke="#1D4ED8" strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      );

    case 'informatika':
      return (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Code terminal & microchip */}
          <Rect
            x={16}
            y={18}
            width={78}
            height={56}
            rx={14}
            fill="#1E293B"
            stroke="#92400E"
            strokeWidth={2.5}
          />
          {/* Window dots */}
          <Circle cx={28} cy={29} r={3} fill="#FB7185" />
          <Circle cx={38} cy={29} r={3} fill="#FBBF24" />
          <Circle cx={48} cy={29} r={3} fill="#34D399" />
          {/* Code brackets </> */}
          <Path
            d="M42,44 L32,53 L42,62"
            fill="none"
            stroke="#FDE68A"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M68,44 L78,53 L68,62"
            fill="none"
            stroke="#FDE68A"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line x1={59} y1={42} x2={51} y2={64} stroke="#38BDF8" strokeWidth={3.0} strokeLinecap="round" />
          {/* Glowing amber corner chip */}
          <Circle cx={88} cy={20} r={7} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={2} />
        </Svg>
      );

    case 'bahasa':
      return (
        <Svg width={size} height={size * 0.84} viewBox="0 0 110 92">
          {/* Pocket language book with A / 文 card */}
          <Rect
            x={20}
            y={16}
            width={48}
            height={58}
            rx={12}
            fill="#FFFFFF"
            stroke="#047857"
            strokeWidth={2.4}
          />
          <Rect
            x={46}
            y={26}
            width={46}
            height={50}
            rx={12}
            fill="#34D399"
            stroke="#065F46"
            strokeWidth={2.4}
          />
          {/* Bold letter A on front card */}
          <Path
            d="M36,56 L44,34 L52,56 M39,49 L49,49"
            fill="none"
            stroke="#047857"
            strokeWidth={3.0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Dialogue waveform on green card */}
          <Line x1={58} y1={45} x2={80} y2={45} stroke="#FFFFFF" strokeWidth={3.0} strokeLinecap="round" />
          <Line x1={58} y1={54} x2={74} y2={54} stroke="#ECFDF5" strokeWidth={2.8} strokeLinecap="round" />
          <Line x1={58} y1={63} x2={68} y2={63} stroke="#D1FAE5" strokeWidth={2.8} strokeLinecap="round" />
        </Svg>
      );
  }
};

