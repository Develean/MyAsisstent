import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle } from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';
import { AikoProactiveBrief, AikoAction } from '../services/aikoBrain';
import { AikoRiveAvatar } from './AikoRiveAvatar';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';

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
  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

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

  return (
    <TouchableOpacity
      style={[styles.heroCard, { backgroundColor: theme.waveStart }]}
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
      {/* Clear-water azure diagonal gradient background */}
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="heroDewGrad" x1="0%" y1="0%" x2="85%" y2="100%">
            <Stop offset="0%" stopColor={theme.waveStart} />
            <Stop offset="100%" stopColor={theme.waveEnd} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#heroDewGrad)" />
      </Svg>

      {/* Signature concentric water ripples behind Aiko */}
      <View style={styles.ripplesLayer} pointerEvents="none">
        <Svg width={170} height={170} viewBox="0 0 160 160">
          <Circle cx={84} cy={84} r={36} fill="none" stroke="rgba(186,230,253,0.24)" strokeWidth={1.2} />
          <Circle cx={84} cy={84} r={56} fill="none" stroke="rgba(186,230,253,0.18)" strokeWidth={1.0} />
          <Circle cx={84} cy={84} r={74} fill="none" stroke="rgba(186,230,253,0.12)" strokeWidth={0.8} />
        </Svg>
      </View>

      {/* Left: Crisp typographic hierarchy */}
      <Animated.View style={[styles.heroLeft, { opacity: fadeAnim }]}>
        <View style={styles.metaTagRow}>
          <View style={styles.metaDot} />
          <Text style={styles.metaTagText} numberOfLines={1}>
            {activeBrief.categoryTag}
          </Text>
          {activeBrief.badge ? (
            <View style={styles.metaBadgePill}>
              <Text style={styles.metaBadgeText} numberOfLines={1}>
                {activeBrief.badge}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.headline} numberOfLines={2}>
          {activeBrief.headline}
        </Text>

        {activeBrief.metaText || activeBrief.message ? (
          <Text style={styles.subMeta} numberOfLines={2}>
            {activeBrief.metaText || activeBrief.message}
          </Text>
        ) : null}

        {activeBrief.primaryAction ? (
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={() => {
              triggerHaptic('medium');
              onExecuteAction(activeBrief.primaryAction!);
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaBtnText}>{displayActionLabel}</Text>
            <ArrowRight size={14} color="#0E1B33" strokeWidth={2.1} />
          </TouchableOpacity>
        ) : null}
      </Animated.View>

      {/* Right: 60fps Translucent Water-Droplet Aiko with 4-Layer Liquid Splash */}
      <View style={styles.rightCol}>
        <AikoRiveAvatar
          size={92}
          onDark
          pose={activeBrief.pose}
          mood={activeBrief.mood}
          annoyanceLevel={activeBrief.annoyanceLevel}
          onPress={handleCycleBrief}
          accessibilityLabel="Ketuk Aiko untuk info berikutnya"
        />
        {briefs.length > 1 ? (
          <View style={styles.dotsRow}>
            {briefs.slice(0, 4).map((b, idx) => {
              const isCurrent = idx === activeIndex % briefs.length;
              return (
                <View
                  key={b.id}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: isCurrent ? '#FFFFFF' : 'rgba(255, 255, 255, 0.34)',
                      width: isCurrent ? 14 : 5,
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    minHeight: 132,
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
  metaTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#7DD3FC',
  },
  metaTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D6EEFF',
    letterSpacing: 0.3,
    flexShrink: 1,
    includeFontPadding: false,
  },
  metaBadgePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  metaBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
  headline: {
    marginTop: 6,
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
