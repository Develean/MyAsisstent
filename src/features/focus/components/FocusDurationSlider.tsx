import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, LayoutChangeEvent } from 'react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';

interface FocusDurationSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (minutes: number) => void;
}

/**
 * Direct-manipulation water slider with clearly visible lower, midpoint, and upper bounds
 * (10 mnt · 50 mnt · 90 mnt). Pure RN PanResponder so Android, iOS, and Web all scrub smoothly.
 */
export const FocusDurationSlider: React.FC<FocusDurationSliderProps> = ({
  value,
  min = 10,
  max = 90,
  step = 5,
  disabled = false,
  onChange,
}) => {
  const theme = useAppTheme();
  const [trackWidth, setTrackWidth] = useState(260);
  const trackWidthRef = useRef(260);
  const trackPageXRef = useRef(0);
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const lastValRef = useRef(value);
  lastValRef.current = value;

  const clampedVal = Math.max(min, Math.min(max, value));
  const ratio = max > min ? (clampedVal - min) / (max - min) : 0;
  const midVal = Math.round((min + max) / 2);

  const emitForLocationX = (localX: number) => {
    if (disabled || trackWidthRef.current <= 0) return;
    const pct = Math.max(0, Math.min(1, localX / trackWidthRef.current));
    const raw = min + pct * (max - min);
    const snapped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
    if (snapped !== lastValRef.current) {
      lastValRef.current = snapped;
      triggerHaptic('selection');
      onChange(snapped);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => !disabled,
      onPanResponderGrant: (evt) => {
        trackRef.current?.measureInWindow((x: number) => {
          trackPageXRef.current = x;
        });
        emitForLocationX(evt.nativeEvent.locationX);
      },
      onPanResponderMove: (evt) => {
        const localX =
          trackPageXRef.current > 0
            ? evt.nativeEvent.pageX - trackPageXRef.current
            : evt.nativeEvent.locationX;
        emitForLocationX(localX);
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setTrackWidth(w);
    }
  };

  const thumbLeft = Math.max(0, Math.min(trackWidth - 22, ratio * (trackWidth - 22)));

  return (
    <View style={styles.wrap}>
      <View
        ref={trackRef}
        onLayout={handleLayout}
        style={[styles.touchArea, disabled && { opacity: 0.5 }]}
        {...panResponder.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={`Slider durasi fokus ${value} menit, rentang ${min} sampai ${max} menit`}
      >
        <View style={[styles.trackBg, { backgroundColor: theme.rangeTrack }]}>
          <View
            style={[
              styles.trackFill,
              {
                width: `${Math.round(ratio * 100)}%`,
                backgroundColor: theme.accentSolid,
              },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbLeft,
              borderColor: theme.accentSolid,
              shadowColor: theme.shadowColor,
            },
          ]}
        />
      </View>

      {/* Visible min / midpoint / max bounds */}
      <View style={styles.boundsRow}>
        <Text style={[styles.boundLabel, { color: theme.textMuted }]}>{min} mnt</Text>
        <Text style={[styles.boundLabel, { color: theme.textMuted }]}>{midVal} mnt</Text>
        <Text style={[styles.boundLabel, { color: theme.textMuted }]}>{max} mnt</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  touchArea: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 99,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 4,
  },
  boundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  boundLabel: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
