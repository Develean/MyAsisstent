import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle } from 'react-native-svg';

interface WaterWaveHeaderProps {
  waveStart: string;
  waveEnd: string;
  canvasColor: string;
  paddingTop: number;
  paddingBottom?: number;
  showRipples?: boolean;
  rippleAlign?: 'center' | 'right';
  children: React.ReactNode;
}

/**
 * Reusable Clear-Water Wave Header matching the Aiko Dewdrop Edition design language:
 * Soft vertical azure gradient + optional subtle concentric water ripples + organic SVG bottom wave.
 */
export const WaterWaveHeader: React.FC<WaterWaveHeaderProps> = ({
  waveStart,
  waveEnd,
  canvasColor,
  paddingTop,
  paddingBottom = 34,
  showRipples = true,
  rippleAlign = 'center',
  children,
}) => {
  return (
    <View style={[styles.root, { backgroundColor: waveStart, paddingTop, paddingBottom }]}>
      {/* Background vertical azure water gradient */}
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="dewWaveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={waveStart} />
            <Stop offset="100%" stopColor={waveEnd} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#dewWaveGrad)" />
      </Svg>

      {/* Subtle concentric water ripples behind Aiko */}
      {showRipples ? (
        <View
          pointerEvents="none"
          style={[
            styles.ripplesWrap,
            rippleAlign === 'right' ? styles.ripplesRight : styles.ripplesCenter,
          ]}
        >
          <Svg width={196} height={196} viewBox="0 0 180 180">
            <Circle cx={90} cy={78} r={42} fill="none" stroke="rgba(186,230,253,0.22)" strokeWidth={1.1} />
            <Circle cx={90} cy={78} r={66} fill="none" stroke="rgba(186,230,253,0.16)" strokeWidth={0.9} />
            <Circle cx={90} cy={78} r={86} fill="none" stroke="rgba(186,230,253,0.10)" strokeWidth={0.8} />
          </Svg>
        </View>
      ) : null}

      <View style={styles.content}>{children}</View>

      {/* Organic curved bottom water wave transitioning into screen canvas (extra 2px bleed removes Android fractional-DPI seam) */}
      <View style={styles.waveBottom} pointerEvents="none">
        <Svg width="100%" height={26} viewBox="0 0 300 26" preserveAspectRatio="none">
          <Path d="M0,10 Q75,24 150,12 T300,10 L300,26 L0,26 Z" fill={canvasColor} />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: 20,
  },
  content: {
    zIndex: 2,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  ripplesWrap: {
    position: 'absolute',
    top: 12,
    zIndex: 1,
  },
  ripplesCenter: {
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  ripplesRight: {
    right: -24,
  },
  waveBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -2,
    height: 26,
    zIndex: 3,
  },
});

