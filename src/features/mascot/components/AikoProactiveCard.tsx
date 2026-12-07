import React, { useState, useEffect, useRef, useId } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  LayoutChangeEvent,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle } from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';
import { AikoProactiveBrief, AikoAction } from '../services/aikoBrain';
import { AikoRiveAvatar } from './AikoRiveAvatar';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';

interface AikoProactiveCardProps {
  briefs: AikoProactiveBrief[];
  onExecuteAction: (action: AikoAction) => void;
}

/**
 * ONE BRIGHT MOMENT — Clear-Water Azure Hero Card (Aiko Dewdrop Edition):
 * - Calm water gradient with subtle concentric SVG ripples behind translucent 60fps Aiko
 * - Clean 4-row left hierarchy: dot + tag/badge, crisp white headline, soft sky meta, quiet white CTA button
 * - Normalizes ambiguous "Review 25m" / "Review" labels to crisp "Riview"
 */
export const AikoProactiveCard: React.FC<AikoProactiveCardProps> = ({
  briefs,
  onExecuteAction,
}) => {
  const theme = useAppTheme();
  const { s, fs } = useScreenLayoutMetrics();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `heroDewGrad_${uid}`;
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });
  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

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

  useEffect(() => {
    setActiveIndex(0);
  }, [briefs[0]?.id]);

  const activeBrief = briefs[activeIndex % Math.max(1, briefs.length)];
  if (!activeBrief) return null;

  const handleCycleBrief = () => {
    if (briefs.length <= 1) return;
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0.45, duration: 90, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 170, useNativeDriver: true }),
    ]).start();
    setActiveIndex((prev) => (prev + 1) % briefs.length);
  };

  const rawActionLabel = activeBrief.primaryAction?.label || '';
  const displayActionLabel =
    rawActionLabel.toLowerCase().includes('review') ||
    rawActionLabel.toLowerCase().includes('mulai belajar')
      ? 'Riview'
      : rawActionLabel;

  const hasMeasured = boxSize.width > 0 && boxSize.height > 0;
  const svgW = hasMeasured ? Math.ceil(boxSize.width) + 2 : 0;
  const svgH = hasMeasured ? Math.ceil(boxSize.height) + 2 : 0;

  return (
    <TouchableOpacity
      onLayout={handleLayout}
      style={[
        styles.heroCard,
        {
          backgroundColor: theme.waveStart,
          borderRadius: s(20),
          minHeight: s(132),
        },
      ]}
      onPress={() => {
        if (activeBrief.cardPressAction) {
          triggerHaptic('light');
          onExecuteAction(activeBrief.cardPressAction);
        } else if (briefs.length > 1) {
          handleCycleBrief();
        }
      }}
      activeOpacity={0.93}
    >
      {/* Full-bleed clear-water azure diagonal gradient background (pixel-sized for Android Fabric parity) */}
      {hasMeasured ? (
        <View style={styles.bgLayer} pointerEvents="none">
          <Svg
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id={gradId} x1="0%" y1="0%" x2="85%" y2="100%">
                <Stop offset="0%" stopColor={theme.waveStart} />
                <Stop offset="100%" stopColor={theme.waveEnd} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={svgW} height={svgH} fill={`url(#${gradId})`} />
          </Svg>
        </View>
      ) : null}

      {/* Signature concentric water ripples behind Aiko */}
      <View
        style={[
          styles.ripplesLayer,
          { right: -s(18), bottom: -s(26) },
        ]}
        pointerEvents="none"
      >
        <Svg width={s(170)} height={s(170)} viewBox="0 0 160 160">
          <Circle cx={84} cy={84} r={36} fill="none" stroke="rgba(186,230,253,0.24)" strokeWidth={1.2} />
          <Circle cx={84} cy={84} r={56} fill="none" stroke="rgba(186,230,253,0.18)" strokeWidth={1.0} />
          <Circle cx={84} cy={84} r={74} fill="none" stroke="rgba(186,230,253,0.12)" strokeWidth={0.8} />
        </Svg>
      </View>

      <View
        style={[
          styles.heroInner,
          {
            paddingHorizontal: s(18),
            paddingVertical: s(16),
            minHeight: s(132),
          },
        ]}
      >
        {/* Left: Crisp typographic hierarchy */}
        <Animated.View style={[styles.heroLeft, { paddingRight: s(8), opacity: fadeAnim }]}>
          <Text
            style={[
              styles.headline,
              { fontSize: fs(19), lineHeight: s(24) },
            ]}
            numberOfLines={2}
          >
            {activeBrief.headline}
          </Text>

          {activeBrief.metaText || activeBrief.message ? (
            <Text
              style={[
                styles.subMeta,
                { marginTop: s(3), fontSize: fs(12.5), lineHeight: s(17) },
              ]}
              numberOfLines={2}
            >
              {activeBrief.metaText || activeBrief.message}
            </Text>
          ) : null}

          {activeBrief.primaryAction ? (
            <TouchableOpacity
              style={[
                styles.ctaBtn,
                {
                  marginTop: s(12),
                  paddingHorizontal: s(14),
                  paddingVertical: s(8),
                  borderRadius: s(10),
                  gap: s(6),
                },
              ]}
              onPress={() => {
                triggerHaptic('medium');
                onExecuteAction(activeBrief.primaryAction!);
              }}
              activeOpacity={0.85}
            >
              <Text style={[styles.ctaBtnText, { fontSize: fs(12.5) }]}>
                {displayActionLabel}
              </Text>
              <ArrowRight size={s(14)} color="#0E1B33" strokeWidth={2.1} />
            </TouchableOpacity>
          ) : null}
        </Animated.View>

        {/* Right: 60fps Translucent Water-Droplet Aiko with 4-Layer Liquid Splash */}
        <View style={[styles.rightCol, { marginRight: -s(4) }]}>
          <AikoRiveAvatar
            size={s(92)}
            onDark
            pose={activeBrief.pose}
            mood={activeBrief.mood}
            annoyanceLevel={activeBrief.annoyanceLevel}
            onPress={handleCycleBrief}
            accessibilityLabel="Ketuk Aiko untuk info berikutnya"
          />
          {briefs.length > 1 ? (
            <View style={[styles.dotsRow, { gap: s(4), marginTop: s(2) }]}>
              {briefs.slice(0, 4).map((b, idx) => {
                const isCurrent = idx === activeIndex % briefs.length;
                return (
                  <View
                    key={b.id}
                    style={[
                      styles.dot,
                      {
                        height: fs(4.5),
                        borderRadius: fs(2.5),
                        backgroundColor: isCurrent ? '#FFFFFF' : 'rgba(255, 255, 255, 0.34)',
                        width: isCurrent ? s(14) : s(5),
                      },
                    ]}
                  />
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 20,
    overflow: 'hidden',
    minHeight: 132,
    position: 'relative',
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  heroInner: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 132,
    zIndex: 2,
  },
  ripplesLayer: {
    position: 'absolute',
    right: -18,
    bottom: -26,
    zIndex: 1,
  },
  heroLeft: {
    flex: 1,
    paddingRight: 8,
    zIndex: 2,
  },
  headline: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 24,
    color: '#FFFFFF',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  subMeta: {
    marginTop: 3,
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 17,
    color: '#D6ECFF',
    includeFontPadding: false,
  },
  ctaBtn: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  ctaBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0E1B33',
    includeFontPadding: false,
  },
  rightCol: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -4,
    zIndex: 2,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dot: {
    height: 4.5,
    borderRadius: 2.5,
  },
});
