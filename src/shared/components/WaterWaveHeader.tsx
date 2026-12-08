import React, { useId, useState } from 'react';
import { LayoutChangeEvent, View, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle } from 'react-native-svg';
import { useScreenLayoutMetrics } from '../utils/layoutMetrics';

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
 *
 * Uses an unpadded outer container + explicit `onLayout` pixel dimensions on the SVG
 * background so Android Fabric (`react-native-svg`) never shrinks or clips the gradient
 * inside the padded content box.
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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `dewWaveGrad_${uid}`;
  const layout = useScreenLayoutMetrics();
  const { s } = layout;
  const waveHeight = s(26);
  const rippleSize = s(196);
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setBoxSize((prev) =>
        Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
          ? prev
          : { width, height }
      );
    }
  };

  const hasMeasured = boxSize.width > 0 && boxSize.height > 0;
  const svgW = hasMeasured ? Math.ceil(boxSize.width) + 2 : 0;
  const svgH = hasMeasured ? Math.ceil(boxSize.height) + 2 : 0;

  return (
    <View
      onLayout={handleLayout}
      style={[styles.root, { backgroundColor: waveStart }]}
    >
      {/* Full-bleed vertical azure water gradient (unpadded layer + pixel sizing for Android parity) */}
      {hasMeasured ? (
        <View style={styles.bgLayer} pointerEvents="none">
          <Svg
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={waveStart} />
                <Stop offset="100%" stopColor={waveEnd} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={svgW} height={svgH} fill={`url(#${gradId})`} />
          </Svg>
        </View>
      ) : null}

      {/* Subtle concentric water ripples behind Aiko */}
      {showRipples ? (
        <View
          pointerEvents="none"
          style={[
            styles.ripplesWrap,
            { top: Math.max(0, paddingTop - s(16)) },
            rippleAlign === 'right' ? { right: -s(24) } : styles.ripplesCenter,
          ]}
        >
          <Svg width={rippleSize} height={rippleSize} viewBox="0 0 180 180">
            <Circle cx={90} cy={78} r={42} fill="none" stroke="rgba(186,230,253,0.22)" strokeWidth={1.1} />
            <Circle cx={90} cy={78} r={66} fill="none" stroke="rgba(186,230,253,0.16)" strokeWidth={0.9} />
            <Circle cx={90} cy={78} r={86} fill="none" stroke="rgba(186,230,253,0.10)" strokeWidth={0.8} />
          </Svg>
        </View>
      ) : null}

      {/* Padded foreground content container (preserves horizontal bleed for CalendarWeekStrip) */}
      <View
        style={[
          styles.contentPad,
          { paddingTop, paddingBottom, paddingHorizontal: layout.horizontalPadding },
        ]}
      >
        <View style={[styles.content, { maxWidth: layout.contentFrameStyle.maxWidth }]}>
          {children}
        </View>
      </View>

      {/* Organic curved bottom water wave transitioning into screen canvas (extra 2px bleed removes Android fractional-DPI seam) */}
      <View style={[styles.waveBottom, { height: waveHeight }]} pointerEvents="none">
        <Svg
          width={hasMeasured ? svgW : '100%'}
          height={waveHeight}
          viewBox="0 0 300 26"
          preserveAspectRatio="none"
        >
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
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  contentPad: {
    paddingHorizontal: 20,
    zIndex: 2,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  ripplesWrap: {
    position: 'absolute',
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
