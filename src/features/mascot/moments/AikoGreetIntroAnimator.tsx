import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

const AIKO_RAINDROP_ASSET = require('../../../../assets/aiko-raindrop.png');

export interface AikoGreetIntroAnimatorProps {
  size: number;
  height: number;
  active: boolean;
  children: React.ReactNode;
}

const SPLASH_DROP_VECTORS = [
  { dx: -48, peakY: -38, endY: 6, size: 7 },
  { dx: -30, peakY: -48, endY: 4, size: 6 },
  { dx: -58, peakY: -24, endY: 8, size: 5.5 },
  { dx: 48, peakY: -40, endY: 6, size: 7 },
  { dx: 32, peakY: -46, endY: 4, size: 6 },
  { dx: 56, peakY: -26, endY: 8, size: 5.5 },
];

/**
 * Pure native-driver (zero-SVG, zero-rAF) 2.00s Greet Intro choreographer for Web & Expo Go,
 * mirroring the exact Rive `intro` timeline (TetesPolos -> Splash -> Aiko):
 * - 0.00-0.22s: Sculpted concave-neck liquid raindrop (`aiko-raindrop.png`) fades & scales in at top (0 -> 100%, ease-out)
 * - 0.22-0.70s: Gravity fall (ease-in, Y115->125 / X88->82, tilt +-3deg)
 * - 0.70-0.85s: Hard squash X128/Y72 + 2 concentric ripples + 6 gravity splash drops (arc up -> fall down)
 * - 0.80-0.87s: Seamless impact-squash crossfade from raindrop -> Aiko in place
 * - 0.85-1.30s: In-place elastic rebound & morph settle (0.45s, 2x damped wobble)
 * - 1.30-2.00s: Greeting waveHello 2x (+8deg / -6deg) -> idle
 */
export const AikoGreetIntroAnimator: React.FC<AikoGreetIntroAnimatorProps> = ({
  size,
  height,
  active,
  children,
}) => {
  const [introLayersVisible, setIntroLayersVisible] = useState(active);

  // Layer 1: Sculpted concave-neck liquid raindrop (`TetesPolos`)
  const dropOpacity = useRef(new Animated.Value(0)).current;
  const dropY = useRef(new Animated.Value(active ? -Math.round(height * 0.78) : 0)).current;
  const dropScaleX = useRef(new Animated.Value(0)).current;
  const dropScaleY = useRef(new Animated.Value(0)).current;
  const dropTilt = useRef(new Animated.Value(0)).current;

  // Layer 2: Impact Splash (`Splash`)
  const splashProgress = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(0)).current;

  // Layer 3: Aiko emerging from impact squash (`Aiko`)
  const aikoOpacity = useRef(new Animated.Value(active ? 0 : 1)).current;
  const aikoY = useRef(new Animated.Value(active ? 6 : 0)).current;
  const aikoScaleX = useRef(new Animated.Value(active ? 1.25 : 1)).current;
  const aikoScaleY = useRef(new Animated.Value(active ? 0.72 : 1)).current;
  const aikoTilt = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      setIntroLayersVisible(false);
      dropOpacity.setValue(0);
      aikoOpacity.setValue(1);
      aikoY.setValue(0);
      aikoScaleX.setValue(1);
      aikoScaleY.setValue(1);
      aikoTilt.setValue(0);
      return;
    }

    setIntroLayersVisible(true);
    const startY = -Math.round(height * 0.78);

    dropOpacity.setValue(0);
    dropY.setValue(startY);
    dropScaleX.setValue(0);
    dropScaleY.setValue(0);
    dropTilt.setValue(0);

    splashProgress.setValue(0);
    splashOpacity.setValue(0);

    aikoOpacity.setValue(0);
    aikoY.setValue(6);
    aikoScaleX.setValue(1.25);
    aikoScaleY.setValue(0.72);
    aikoTilt.setValue(0);

    const anim = Animated.parallel([
      // 1. Sculpted liquid raindrop: fade-in -> gravity fall -> hard impact squash -> crossfade out
      Animated.sequence([
        // 0.00-0.22s: immediate fade-in & scale-in at top
        Animated.parallel([
          Animated.timing(dropOpacity, {
            toValue: 1,
            duration: 200,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(dropScaleX, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(dropScaleY, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        // 0.22-0.70s: accelerating gravity fall (ease-in) with organic capillary stretch & S-sway tilt
        Animated.parallel([
          Animated.timing(dropY, {
            toValue: 6,
            duration: 480,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(dropScaleX, { toValue: 0.9, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropScaleX, { toValue: 0.78, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropScaleX, { toValue: 0.85, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(dropScaleY, { toValue: 1.12, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropScaleY, { toValue: 1.3, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropScaleY, { toValue: 1.22, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(dropTilt, { toValue: 3.8, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropTilt, { toValue: -3.2, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(dropTilt, { toValue: 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
        ]),
        // 0.70-0.83s: hard impact squash X128/Y72
        Animated.parallel([
          Animated.timing(dropY, {
            toValue: 10,
            duration: 130,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(dropScaleX, {
            toValue: 1.28,
            duration: 130,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(dropScaleY, {
            toValue: 0.72,
            duration: 130,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        // 0.83-0.89s: dissolve raindrop cleanly into Aiko's emerging splash rebound
        Animated.timing(dropOpacity, {
          toValue: 0,
          duration: 60,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),

      // 2. Splash FX at 0.70s (0.56s): concentric ripples + 6 droplets flying up then falling with gravity
      Animated.sequence([
        Animated.delay(700),
        Animated.parallel([
          Animated.timing(splashProgress, {
            toValue: 1,
            duration: 560,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(splashOpacity, { toValue: 1, duration: 50, useNativeDriver: true }),
            Animated.delay(340),
            Animated.timing(splashOpacity, { toValue: 0, duration: 170, useNativeDriver: true }),
          ]),
        ]),
      ]),

      // 3. Aiko emerges at impact squash (0.80s) -> 0.45s in-place elastic rebound -> 2x waveHello
      Animated.sequence([
        Animated.delay(800),
        // 0.80-0.86s: crossfade in at exact squashed impact pose (X125/Y72)
        Animated.timing(aikoOpacity, {
          toValue: 1,
          duration: 60,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        // 0.86-1.31s (0.45s): in-place elastic morph rebound + 2x damped wobble
        Animated.parallel([
          Animated.sequence([
            Animated.timing(aikoScaleY, {
              toValue: 1.13,
              duration: 150,
              easing: Easing.out(Easing.back(1.4)),
              useNativeDriver: true,
            }),
            Animated.timing(aikoScaleY, { toValue: 0.92, duration: 110, useNativeDriver: true }),
            Animated.timing(aikoScaleY, { toValue: 1.04, duration: 100, useNativeDriver: true }),
            Animated.timing(aikoScaleY, { toValue: 1, duration: 90, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(aikoScaleX, {
              toValue: 0.89,
              duration: 150,
              easing: Easing.out(Easing.back(1.4)),
              useNativeDriver: true,
            }),
            Animated.timing(aikoScaleX, { toValue: 1.07, duration: 110, useNativeDriver: true }),
            Animated.timing(aikoScaleX, { toValue: 0.96, duration: 100, useNativeDriver: true }),
            Animated.timing(aikoScaleX, { toValue: 1, duration: 90, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(aikoY, { toValue: -5, duration: 150, useNativeDriver: true }),
            Animated.timing(aikoY, { toValue: 0, duration: 300, useNativeDriver: true }),
          ]),
        ]),
        // 1.31-2.00s: greeting waveHello 2x (+8deg / -6deg / +8deg / -5deg / 0)
        Animated.sequence([
          Animated.timing(aikoTilt, { toValue: 8, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(aikoTilt, { toValue: -6, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(aikoTilt, { toValue: 8, duration: 150, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(aikoTilt, { toValue: -5, duration: 120, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(aikoTilt, { toValue: 0, duration: 120, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      ]),
    ]);

    anim.start(({ finished }) => {
      if (finished) setIntroLayersVisible(false);
    });
    return () => anim.stop();
  }, [
    active,
    height,
    dropOpacity,
    dropY,
    dropScaleX,
    dropScaleY,
    dropTilt,
    aikoOpacity,
    aikoY,
    aikoScaleX,
    aikoScaleY,
    aikoTilt,
    splashProgress,
    splashOpacity,
  ]);

  const dropRotate = dropTilt.interpolate({
    inputRange: [-10, 10],
    outputRange: ['-10deg', '10deg'],
  });
  const aikoRotate = aikoTilt.interpolate({
    inputRange: [-10, 10],
    outputRange: ['-10deg', '10deg'],
  });
  const rippleScale1 = splashProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1.4],
  });
  const rippleScale2 = splashProgress.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0.25, 0.25, 1.2],
  });

  const raindropWidth = Math.round(size * 0.56);
  const raindropHeight = Math.round(size * 0.7);

  return (
    <View style={{ width: size, height, alignItems: 'center', justifyContent: 'center' }}>
      {/* Layer 2: Impact Ripples + 6 Gravity Splash Droplets */}
      {introLayersVisible ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.splashLayer,
            {
              bottom: Math.round(height * 0.08),
              opacity: splashOpacity,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.rippleRing,
              {
                width: Math.round(size * 0.8),
                height: Math.round(size * 0.16),
                transform: [{ scale: rippleScale1 }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.rippleRingInner,
              {
                width: Math.round(size * 0.64),
                height: Math.round(size * 0.12),
                transform: [{ scale: rippleScale2 }],
              },
            ]}
          />
          {SPLASH_DROP_VECTORS.map((d, idx) => {
            const tx = splashProgress.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0, d.dx * 0.68, d.dx],
            });
            // Parabolic gravity arc: launch fast up -> slow at apex -> accelerate back down to floor
            const ty = splashProgress.interpolate({
              inputRange: [0, 0.2, 0.42, 0.72, 1],
              outputRange: [0, d.peakY * 0.75, d.peakY, d.peakY * 0.42, d.endY],
            });
            return (
              <Animated.View
                key={idx}
                style={[
                  styles.splashDrop,
                  {
                    width: d.size,
                    height: Math.round(d.size * 1.35),
                    borderRadius: d.size,
                    transform: [{ translateX: tx }, { translateY: ty }],
                  },
                ]}
              />
            );
          })}
        </Animated.View>
      ) : null}

      {/* Layer 1: Sculpted concave-neck liquid raindrop (`aiko-raindrop.png`) */}
      {introLayersVisible ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dropLayer,
            {
              opacity: dropOpacity,
              transform: [
                { translateY: dropY },
                { rotate: dropRotate },
                { scaleX: dropScaleX },
                { scaleY: dropScaleY },
              ],
            },
          ]}
        >
          <Image
            source={AIKO_RAINDROP_ASSET}
            resizeMode="contain"
            style={{ width: raindropWidth, height: raindropHeight }}
          />
        </Animated.View>
      ) : null}

      {/* Layer 3: Aiko emerging from impact squash -> elastic rebound -> waveHello */}
      <Animated.View
        style={{
          opacity: aikoOpacity,
          transform: [
            { translateY: aikoY },
            { rotate: aikoRotate },
            { scaleX: aikoScaleX },
            { scaleY: aikoScaleY },
          ],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  dropLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2.4,
    borderColor: '#38BDF8',
  },
  rippleRingInner: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: '#BAE6FD',
  },
  splashDrop: {
    position: 'absolute',
    backgroundColor: '#7DD3FC',
  },
});
