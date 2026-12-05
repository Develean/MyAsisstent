import React, { useRef, useState, useEffect, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  PanResponder,
  GestureResponderEvent,
} from 'react-native';
import { Heart, Star } from 'lucide-react-native';
import { useAppSelector, RootState } from '../../../store/store';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { AikoMood, buildAikoProactiveBriefs } from '../../mascot/services/aikoBrain';
import { AikoRiveAvatar } from '../../mascot/components/AikoRiveAvatar';

export type MascotMood = AikoMood;

// Puppet stage geometry (matches 240x260 AikoVectorRig aspect ratio)
const PUPPET_SIZE = 220;
const PUPPET_W = PUPPET_SIZE;
const PUPPET_H = Math.round(PUPPET_SIZE * (260 / 240));
const STAGE_H = PUPPET_H + 8;
const HEAD_ZONE_RATIO = 0.52; // taps above this are "head pats", below are "belly tickles"
const EYE_CENTER_Y = PUPPET_H * 0.39;
const MAX_TILT_DEG = 8;

// Interaction tuning
const LONG_PRESS_MS = 550;
const TAP_SLOP = 10;
const COMBO_WINDOW_MS = 1600;
const COMBO_DIZZY_TAPS = 6;
const PET_REVERSALS = 4;
const PET_REVERSAL_DIST = 14;
const SLEEP_AFTER_MS = 25000;

const GIGGLE_QUOTES = [
  'Hihihi geli! Jangan di perut dong~',
  'Ahaha ampun ampun! Aku nyerah, ayo belajar aja!',
  'Hihi... perutku isinya semangat belajar tahu!',
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type ParticleKind = 'heart' | 'star';
interface Particle {
  id: number;
  x: number;
  y: number;
  kind: ParticleKind;
  drift: number;
  size: number;
  delay: number;
}

interface MascotPuppetViewProps {
  onExpReward?: (exp: number) => void;
}

export const MascotPuppetView: React.FC<MascotPuppetViewProps> = ({ onExpReward }) => {
  const theme = useAppTheme();
  const user = useAppSelector((state: RootState) => state.user);
  const schedules = useAppSelector((state: RootState) => state.schedule.schedules);
  const exams = useAppSelector((state: RootState) => state.schedule.exams);
  const tasks = useAppSelector((state: RootState) => state.tasks.tasks);

  const liveBriefs = useMemo(
    () =>
      buildAikoProactiveBriefs({
        userName: user.name,
        streakDays: user.streakDays,
        currentLevel: user.currentLevel,
        currentExp: user.currentExp,
        maxExp: user.maxExp,
        schedules,
        tasks,
        exams,
      }),
    [user.name, user.streakDays, user.currentLevel, user.currentExp, user.maxExp, schedules, tasks, exams]
  );

  const dynamicQuotes = useMemo(() => {
    const liveMessages = liveBriefs.map((b) => b.message);
    liveMessages.push(
      'Hihi aku Aiko! Tahan tombol mikrofon di bawah kapan aja kalau mau aku bantu atur jadwalmu ya~'
    );
    liveMessages.push('Jangan lupa minum air & peregangan bentar biar belajarnya tetep santai!');
    return liveMessages;
  }, [liveBriefs]);

  const [currentMood, setCurrentMood] = useState<MascotMood>('normal');
  const [speechText, setSpeechText] = useState(dynamicQuotes[0]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [externalGaze, setExternalGaze] = useState<{ x: number; y: number } | null>(null);
  const [externalTilt, setExternalTilt] = useState(0);
  const [externalSquish, setExternalSquish] = useState(0);
  const [impulseNonce, setImpulseNonce] = useState(0);
  const [particles, setParticles] = useState<Particle[]>([]);

  // Mutable interaction state (read inside the long-lived PanResponder)
  const moodRef = useRef<MascotMood>('normal');
  const tapCountRef = useRef(0);
  const tapTimesRef = useRef<number[]>([]);
  const lastInteractionRef = useRef(Date.now());
  const isTouchingRef = useRef(false);
  const particleIdRef = useRef(0);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const talkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    moved: false,
    longPressed: false,
    petting: false,
    lastDir: 0,
    lastTurnX: 0,
    reversals: 0,
    longPressTimer: null as ReturnType<typeof setTimeout> | null,
  });

  useEffect(() => {
    moodRef.current = currentMood;
  }, [currentMood]);

  // Sync quote when contextual data changes
  useEffect(() => {
    setSpeechText(dynamicQuotes[tapCountRef.current % dynamicQuotes.length]);
  }, [dynamicQuotes]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      if (talkTimerRef.current) clearTimeout(talkTimerRef.current);
      if (gestureRef.current.longPressTimer) clearTimeout(gestureRef.current.longPressTimer);
    };
  }, []);

  // ---------- Particles ----------

  const spawnParticles = (x: number, y: number, kind: ParticleKind, count: number) => {
    const fresh: Particle[] = Array.from({ length: count }, (_, i) => ({
      id: ++particleIdRef.current,
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 16,
      kind,
      drift: (Math.random() - 0.5) * 60,
      size: 14 + Math.random() * 10,
      delay: i * 70,
    }));
    setParticles((prev) => [...prev, ...fresh].slice(-18));
  };

  const removeParticle = useCallback((id: number) => {
    setParticles((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // ---------- Speech & mood ----------

  const say = (text: string) => {
    setSpeechText(text);
    setIsSpeaking(true);
    if (talkTimerRef.current) clearTimeout(talkTimerRef.current);
    const speakDurationMs = clamp(text.length * 36, 900, 2500);
    talkTimerRef.current = setTimeout(() => {
      talkTimerRef.current = null;
      setIsSpeaking(false);
    }, speakDurationMs);
  };

  const showReaction = (mood: MascotMood, holdMs: number) => {
    setCurrentMood(mood);
    moodRef.current = mood;
    if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = setTimeout(() => {
      reactionTimerRef.current = null;
      setCurrentMood('normal');
      moodRef.current = 'normal';
    }, holdMs);
  };

  const triggerBounce = () => {
    setImpulseNonce((n) => n + 1);
  };

  const registerTapReward = () => {
    tapCountRef.current += 1;
    // Gamification reward: +5 EXP every 3 taps
    if (tapCountRef.current % 3 === 0 && onExpReward) {
      onExpReward(5);
    }
  };

  // ---------- Gesture reactions ----------

  const wakeUp = () => {
    triggerHaptic('medium');
    showReaction('surprised', 1500);
    triggerBounce();
    say('Eh! Aku nggak tidur kok... cuma merem bentar. Yuk lanjut belajar!');
  };

  const handleTap = (x: number, y: number) => {
    if (moodRef.current === 'sleep') {
      wakeUp();
      return;
    }

    // Combo detection: too many quick taps make Aiko dizzy
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < COMBO_WINDOW_MS), now];
    if (tapTimesRef.current.length >= COMBO_DIZZY_TAPS) {
      tapTimesRef.current = [];
      triggerHaptic('warning');
      showReaction('dizzy', 2400);
      say('Waduh, pusing~ Pelan-pelan dong nyentuhnya!');
      registerTapReward();
      return;
    }

    const isHead = y < PUPPET_H * HEAD_ZONE_RATIO;
    registerTapReward();

    if (isHead) {
      // Head pat: joyful hop + hearts/stars + contextual quote
      triggerHaptic('light');
      showReaction(Math.random() > 0.45 ? 'happy' : 'sparkle', 2100);
      triggerBounce();
      spawnParticles(x, y, Math.random() > 0.5 ? 'heart' : 'star', 2);
      say(dynamicQuotes[tapCountRef.current % dynamicQuotes.length]);
    } else {
      // Belly tickle: lively giggle shimmy
      triggerHaptic('selection');
      showReaction('giggle', 1900);
      spawnParticles(x, y, 'star', 2);
      say(GIGGLE_QUOTES[Math.floor(Math.random() * GIGGLE_QUOTES.length)]);
    }
  };

  const handleLongPress = (x: number, y: number) => {
    triggerHaptic('success');
    showReaction('love', 2600);
    setExternalSquish(0.11);
    later(() => {
      if (!isTouchingRef.current) setExternalSquish(0);
    }, 450);
    spawnParticles(x, y - 20, 'heart', 5);
    say('Peluk hangat! Makasih udah nemenin aku belajar hari ini.');
  };

  const handlePet = (x: number, y: number, firstTime: boolean) => {
    if (firstTime) {
      triggerHaptic('light');
      showReaction('love', 2400);
      say('Hehe enak dielus... aku jadi makin semangat!');
    } else {
      showReaction('love', 1600);
    }
    spawnParticles(x, y - 10, 'heart', 1);
  };

  const handleTouchMove = (x: number, y: number) => {
    // Eyes follow the finger, head leans smoothly toward it
    const dx = x - PUPPET_W / 2;
    const dy = y - EYE_CENTER_Y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const reach = Math.min(1, dist / 65);
    setExternalGaze({
      x: clamp((dx / dist) * reach, -1, 1),
      y: clamp((dy / dist) * reach, -1, 1),
    });
    setExternalTilt(clamp(dx / (PUPPET_W / 2), -1, 1) * MAX_TILT_DEG);
  };

  const releaseTouch = () => {
    isTouchingRef.current = false;
    setExternalGaze(null);
    setExternalTilt(0);
    setExternalSquish(0);
  };

  // Keep the latest handlers reachable from the PanResponder created once
  const handlersRef = useRef({ handleTap, handleLongPress, handlePet, handleTouchMove, releaseTouch });
  handlersRef.current = { handleTap, handleLongPress, handlePet, handleTouchMove, releaseTouch };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        const { locationX, locationY } = e.nativeEvent;
        const g = gestureRef.current;
        g.startX = locationX;
        g.startY = locationY;
        g.moved = false;
        g.longPressed = false;
        g.petting = false;
        g.lastDir = 0;
        g.lastTurnX = locationX;
        g.reversals = 0;
        isTouchingRef.current = true;
        lastInteractionRef.current = Date.now();

        setExternalSquish(0.08);
        handlersRef.current.handleTouchMove(locationX, locationY);

        if (g.longPressTimer) clearTimeout(g.longPressTimer);
        g.longPressTimer = setTimeout(() => {
          g.longPressTimer = null;
          if (!g.moved && moodRef.current !== 'sleep') {
            g.longPressed = true;
            handlersRef.current.handleLongPress(g.startX, g.startY);
          }
        }, LONG_PRESS_MS);
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        const { locationX, locationY } = e.nativeEvent;
        const g = gestureRef.current;
        lastInteractionRef.current = Date.now();
        handlersRef.current.handleTouchMove(locationX, locationY);

        if (!g.moved && Math.hypot(locationX - g.startX, locationY - g.startY) > TAP_SLOP) {
          g.moved = true;
          if (g.longPressTimer) {
            clearTimeout(g.longPressTimer);
            g.longPressTimer = null;
          }
        }

        // Petting detection: count left/right direction reversals while rubbing
        const delta = locationX - g.lastTurnX;
        const dir = Math.sign(delta);
        if (dir !== 0 && Math.abs(delta) > PET_REVERSAL_DIST) {
          if (g.lastDir !== 0 && dir !== g.lastDir) {
            g.reversals += 1;
            if (g.reversals >= PET_REVERSALS && g.reversals % 2 === 0) {
              const firstTime = !g.petting;
              g.petting = true;
              handlersRef.current.handlePet(locationX, locationY, firstTime);
            }
          }
          g.lastDir = dir;
          g.lastTurnX = locationX;
        }
      },
      onPanResponderRelease: (e: GestureResponderEvent) => {
        const g = gestureRef.current;
        if (g.longPressTimer) {
          clearTimeout(g.longPressTimer);
          g.longPressTimer = null;
        }
        handlersRef.current.releaseTouch();
        if (!g.moved && !g.longPressed && !g.petting) {
          handlersRef.current.handleTap(e.nativeEvent.locationX, e.nativeEvent.locationY);
        }
      },
      onPanResponderTerminate: () => {
        const g = gestureRef.current;
        if (g.longPressTimer) {
          clearTimeout(g.longPressTimer);
          g.longPressTimer = null;
        }
        handlersRef.current.releaseTouch();
      },
    })
  ).current;

  // Idle sleep check when ignored for 25s
  useEffect(() => {
    const idleInterval = setInterval(() => {
      const idleFor = Date.now() - lastInteractionRef.current;
      const busy = isTouchingRef.current || reactionTimerRef.current !== null;
      if (!busy && moodRef.current === 'normal' && idleFor > SLEEP_AFTER_MS) {
        setCurrentMood('sleep');
        moodRef.current = 'sleep';
        setSpeechText('Zzz... (ketuk aku buat bangunin ya)');
      }
    }, 3000);
    return () => clearInterval(idleInterval);
  }, []);

  // When idle ('normal'), mirror the live context pose from Aiko's brain;
  // when reacting to a touch gesture, let the gesture mood take full control!
  const idlePose = currentMood === 'normal' ? liveBriefs[0]?.pose : undefined;

  return (
    <View style={styles.container}>
      {/* 1. Speech Bubble Dialogue */}
      <SpeechBubble text={speechText} />

      {/* 2. Interactive 60fps Articulated Pure-Vector Aiko Stage */}
      <View
        style={styles.stage}
        {...panResponder.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Aiko, maskot AI interaktif"
        accessibilityHint="Ketuk kepala untuk menyapa, ketuk perut untuk menggelitik, tahan untuk memeluk, atau usap untuk mengelus"
        onAccessibilityTap={() => handleTap(PUPPET_W / 2, PUPPET_H * 0.25)}
      >
        <View pointerEvents="none" style={styles.puppetWrapper}>
          <AikoRiveAvatar
            size={PUPPET_SIZE}
            onDark={theme.dark}
            pose={idlePose}
            mood={currentMood}
            isSpeaking={isSpeaking}
            externalGaze={externalGaze}
            externalTilt={externalTilt}
            externalSquish={externalSquish}
            impulseNonce={impulseNonce}
          />
        </View>

        {/* Floating hearts / stars on touch gestures */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {particles.map((p) => (
            <FloatingParticle key={p.id} particle={p} onDone={removeParticle} />
          ))}
        </View>
      </View>
    </View>
  );
};

// ---------- Sub-components ----------

// Speech bubble with pop-in and typewriter reveal (isolated so typing doesn't re-render the puppet)
const SpeechBubble = memo(({ text }: { text: string }) => {
  const [visibleChars, setVisibleChars] = useState(text.length);
  const pop = useRef(new Animated.Value(1)).current;
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    pop.setValue(0.9);
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();

    setVisibleChars(0);
    const step = Math.max(1, Math.ceil(text.length / 40));
    const interval = setInterval(() => {
      setVisibleChars((c) => {
        const next = c + step;
        if (next >= text.length) clearInterval(interval);
        return Math.min(next, text.length);
      });
    }, 22);
    return () => clearInterval(interval);
  }, [text, pop]);

  return (
    <Animated.View style={[styles.speechBubble, { transform: [{ scale: pop }] }]}>
      <Text style={styles.speechBubbleText} accessibilityLiveRegion="polite" accessibilityLabel={text}>
        "{text.slice(0, visibleChars)}
        {/* Hidden remainder keeps the bubble height stable while typing */}
        <Text style={styles.hiddenText}>{text.slice(visibleChars)}</Text>"
      </Text>
      <View style={styles.speechBubbleTail} />
    </Animated.View>
  );
});

const FloatingParticle = memo(
  ({ particle, onDone }: { particle: Particle; onDone: (id: number) => void }) => {
    const progress = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      const anim = Animated.sequence([
        Animated.delay(particle.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]);
      anim.start(() => onDone(particle.id));
      return () => anim.stop();
    }, [particle, progress, onDone]);

    const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -90] });
    const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, particle.drift] });
    const opacity = progress.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] });
    const scale = progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.3, 1.2, 0.85] });

    const half = particle.size / 2;
    return (
      <Animated.View
        style={[
          styles.particle,
          {
            left: particle.x - half,
            top: particle.y - half,
            opacity,
            transform: [{ translateX }, { translateY }, { scale }],
          },
        ]}
      >
        {particle.kind === 'heart' ? (
          <Heart size={particle.size} color="#FF6B8B" fill="#FF8FA6" strokeWidth={1.5} />
        ) : (
          <Star size={particle.size} color="#F5B83D" fill="#FFD36B" strokeWidth={1.5} />
        )}
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
    paddingVertical: 4,
  },
  speechBubble: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
    width: '92%',
    alignSelf: 'center',
    position: 'relative',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  speechBubbleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
    textAlign: 'center',
    lineHeight: 19,
    flexWrap: 'wrap',
  },
  hiddenText: {
    color: 'transparent',
  },
  speechBubbleTail: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    marginLeft: -6,
    width: 12,
    height: 12,
    backgroundColor: '#EFF6FF',
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: '#BFDBFE',
    transform: [{ rotate: '45deg' }],
  },
  stage: {
    width: PUPPET_W,
    height: STAGE_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puppetWrapper: {
    width: PUPPET_W,
    height: PUPPET_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particle: {
    position: 'absolute',
  },
});
