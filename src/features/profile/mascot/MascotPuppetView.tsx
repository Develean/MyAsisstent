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
import Svg, {
  G,
  Path,
  Ellipse,
  Image as SvgImage,
  Defs,
  ClipPath,
} from 'react-native-svg';

export type MascotMood =
  | 'normal'
  | 'happy'
  | 'sparkle'
  | 'surprised'
  | 'sad'
  | 'sleep'
  | 'giggle'
  | 'love'
  | 'dizzy';

interface MascotStateConfig {
  eyes: 'open' | 'happy' | 'wide' | 'sleep' | 'squint' | 'spiral';
  mouth: 'smile' | 'open' | 'o' | 'sad' | 'tiny';
  brows: 'normal' | 'up' | 'sad' | 'down';
  fx: '' | 'blush' | 'sparkle';
}

const MOOD_CONFIGS: Record<MascotMood, MascotStateConfig> = {
  normal: { eyes: 'open', mouth: 'smile', brows: 'normal', fx: '' },
  happy: { eyes: 'happy', mouth: 'open', brows: 'normal', fx: 'blush' },
  sparkle: { eyes: 'open', mouth: 'open', brows: 'up', fx: 'sparkle' },
  surprised: { eyes: 'wide', mouth: 'o', brows: 'up', fx: '' },
  sad: { eyes: 'open', mouth: 'sad', brows: 'sad', fx: '' },
  sleep: { eyes: 'sleep', mouth: 'tiny', brows: 'down', fx: '' },
  giggle: { eyes: 'squint', mouth: 'open', brows: 'up', fx: 'blush' },
  love: { eyes: 'happy', mouth: 'smile', brows: 'normal', fx: 'blush' },
  dizzy: { eyes: 'spiral', mouth: 'o', brows: 'sad', fx: '' },
};

// Puppet geometry (SVG viewBox is the original artwork size)
const VB = '0 0 635 725';
const PUPPET_W = 230;
const PUPPET_H = 263;
const STAGE_H = PUPPET_H + 12;
const HEAD_ZONE_RATIO = 0.5; // taps above this are "head pats", below are "belly tickles"
const EYE_CENTER_Y = PUPPET_H * 0.27;
const MAX_GAZE_X = 4.5;
const MAX_GAZE_Y = 3;
const MAX_TILT_DEG = 7;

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

const MOUTH_CYCLE: ('open' | 'smile' | 'o')[] = ['open', 'smile', 'open', 'o', 'smile'];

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
  const user = useAppSelector((state: RootState) => state.user);
  const exams = useAppSelector((state: RootState) => state.schedule.exams);
  const tasks = useAppSelector((state: RootState) => state.tasks.tasks);

  const nearestExam = exams.length > 0 ? exams[0] : null;
  const pendingTasksCount = tasks.filter((t) => !t.isCompleted).length;
  const expToNextLevel = Math.max(0, user.maxExp - user.currentExp);

  const dynamicQuotes = useMemo(() => {
    const list: string[] = [];

    // Contextual exam quote
    if (nearestExam) {
      list.push(`Halo ${user.name || 'teman'}! ${nearestExam.daysLeft} hari lagi ada ujian "${nearestExam.title}" lho. Yuk cicil 1 sesi fokus!`);
    } else {
      list.push(`Halo ${user.name || 'teman'}! Semua jadwal ujianmu aman. Yuk pertahankan fokus belajar hari ini!`);
    }

    // Contextual streak quote
    if (user.streakDays && user.streakDays > 0) {
      list.push(`Streak ${user.streakDays} hari kamu keren banget! Jaga terus konsistensinya ya!`);
    } else {
      list.push('Yuk mulai streak belajarmu hari ini dengan menyelesaikan 1 sesi fokus!');
    }

    // Contextual EXP & Level quote
    list.push(`Tinggal ${expToNextLevel} EXP lagi nih buat naik ke Level ${user.currentLevel + 1}! Mau cicil tugas bareng aku?`);

    // Contextual task quote
    if (pendingTasksCount > 0) {
      list.push(`Ada ${pendingTasksCount} tugas yang masih menunggumu. Mau kita selesaikan satu per satu?`);
    } else {
      list.push('Hebat! Semua tugas aktif sudah tuntas. Saatnya istirahat atau pelajari materi baru.');
    }

    list.push('Wah geli tahu disentuh-sentuh! Hehehe... Makasih ya, aku makin semangat!');
    list.push('Semangat belajarnya hari ini! Jangan lupa minum air & istirahat ya.');

    return list;
  }, [user.name, user.streakDays, user.currentLevel, user.maxExp, expToNextLevel, nearestExam, pendingTasksCount]);

  const [currentMood, setCurrentMood] = useState<MascotMood>('normal');
  const [speechText, setSpeechText] = useState(dynamicQuotes[0]);
  const [isBlinking, setIsBlinking] = useState(false);
  const [talkingMouth, setTalkingMouth] = useState<'smile' | 'open' | 'o' | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);

  // Mutable interaction state (read inside the long-lived PanResponder)
  const moodRef = useRef<MascotMood>('normal');
  const tapCountRef = useRef(0);
  const tapTimesRef = useRef<number[]>([]);
  const lastInteractionRef = useRef(Date.now());
  const isTouchingRef = useRef(false);
  const particleIdRef = useRef(0);
  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const talkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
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

  // Animation values
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  const breath = useRef(new Animated.Value(0)).current;
  const eyeLookX = useRef(new Animated.Value(0)).current;
  const eyeLookY = useRef(new Animated.Value(0)).current;

  // Timer helper that is always cleaned up on unmount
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
      if (talkIntervalRef.current) clearInterval(talkIntervalRef.current);
      if (gestureRef.current.longPressTimer) clearTimeout(gestureRef.current.longPressTimer);
    };
  }, []);

  // Idle breathing loop (slower while sleeping)
  const isSleeping = currentMood === 'sleep';
  useEffect(() => {
    const duration = isSleeping ? 2600 : 1700;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [breath, isSleeping]);

  // Natural organic blinking loop
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout>;
    const inner = new Set<ReturnType<typeof setTimeout>>();
    const after = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        inner.delete(id);
        fn();
      }, ms);
      inner.add(id);
    };

    const scheduleNextBlink = () => {
      const delay = 2200 + Math.random() * 3000;
      blinkTimeout = setTimeout(() => {
        setIsBlinking(true);
        after(() => {
          setIsBlinking(false);
          // 25% double-blink chance like in Maskot Hidup
          if (Math.random() < 0.25) {
            after(() => {
              setIsBlinking(true);
              after(() => setIsBlinking(false), 120);
            }, 180);
          }
          scheduleNextBlink();
        }, 160);
      }, delay);
    };

    scheduleNextBlink();
    return () => {
      clearTimeout(blinkTimeout);
      inner.forEach(clearTimeout);
    };
  }, []);

  // ---------- Animation primitives ----------

  const springBack = (toValue: number, value: Animated.Value, friction = 4, tension = 70) =>
    Animated.spring(value, { toValue, friction, tension, useNativeDriver: true });

  const lookAt = (x: number, y: number, immediate = false) => {
    const tx = clamp(x, -MAX_GAZE_X, MAX_GAZE_X);
    const ty = clamp(y, -MAX_GAZE_Y, MAX_GAZE_Y);
    if (immediate) {
      eyeLookX.setValue(tx);
      eyeLookY.setValue(ty);
      return;
    }
    Animated.parallel([
      Animated.timing(eyeLookX, { toValue: tx, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(eyeLookY, { toValue: ty, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  };

  // Jump animation for happy/sparkle (matching Maskot Hidup keyframes)
  const triggerJumpAnim = (height = 22) => {
    Animated.sequence([
      Animated.timing(scaleY, { toValue: 0.92, duration: 100, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(translateY, { toValue: -height, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(scaleY, { toValue: 1.06, duration: 250, useNativeDriver: true }),
        Animated.timing(scaleX, { toValue: 0.94, duration: 250, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(translateY, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(scaleY, { toValue: 0.92, duration: 220, useNativeDriver: true }),
        Animated.timing(scaleX, { toValue: 1.08, duration: 220, useNativeDriver: true }),
      ]),
      Animated.parallel([
        springBack(0, translateY),
        springBack(1, scaleY),
        springBack(1, scaleX),
      ]),
    ]).start();
  };

  // Squish animation on tap
  const triggerSquishAnim = (amount = 0.12) => {
    scaleY.setValue(1 - amount);
    scaleX.setValue(1 + amount);
    Animated.parallel([springBack(1, scaleY, 4, 80), springBack(1, scaleX, 4, 80)]).start();
  };

  // Rapid side-to-side jiggle used for tickles
  const triggerWiggleAnim = () => {
    Animated.sequence([
      ...[1.08, 0.94, 1.06, 0.97].map((v) =>
        Animated.timing(scaleX, { toValue: v, duration: 70, useNativeDriver: true })
      ),
      springBack(1, scaleX, 3, 90),
    ]).start();
  };

  // Dizzy wobble (tilting left/right)
  const triggerWobbleAnim = () => {
    Animated.sequence([
      ...[9, -9, 7, -7, 4, -3].map((deg) =>
        Animated.timing(tilt, { toValue: deg, duration: 110, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ),
      springBack(0, tilt, 5, 60),
    ]).start();
  };

  // Slow warm squeeze for hugs
  const triggerHugAnim = () => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(scaleX, { toValue: 1.08, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(scaleY, { toValue: 0.93, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.delay(220),
      Animated.parallel([springBack(1, scaleX, 3, 50), springBack(1, scaleY, 3, 50)]),
    ]).start();
  };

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
    // Cap simultaneous particles to keep rendering cheap
    setParticles((prev) => [...prev, ...fresh].slice(-18));
  };

  const removeParticle = useCallback((id: number) => {
    setParticles((prev) => prev.filter((p) => p.id !== id));
  }, []);

  // ---------- Speech & mood ----------

  const say = (text: string) => {
    setSpeechText(text);
    if (talkIntervalRef.current) clearInterval(talkIntervalRef.current);
    // Lip-sync roughly follows the length of the sentence
    const steps = clamp(Math.round(text.length / 5), 6, 18);
    let step = 0;
    talkIntervalRef.current = setInterval(() => {
      step++;
      setTalkingMouth(MOUTH_CYCLE[step % MOUTH_CYCLE.length]);
      if (step > steps) {
        if (talkIntervalRef.current) clearInterval(talkIntervalRef.current);
        talkIntervalRef.current = null;
        setTalkingMouth(null);
      }
    }, 130);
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
    showReaction('surprised', 1400);
    triggerJumpAnim(26);
    say('Eh! Aku nggak tidur kok... cuma merem bentar. Yuk lanjut belajar!');
  };

  const handleTap = (x: number, y: number) => {
    if (moodRef.current === 'sleep') {
      wakeUp();
      return;
    }

    // Combo detection: too many quick taps make the mascot dizzy
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < COMBO_WINDOW_MS), now];
    if (tapTimesRef.current.length >= COMBO_DIZZY_TAPS) {
      tapTimesRef.current = [];
      triggerHaptic('warning');
      showReaction('dizzy', 2200);
      triggerWobbleAnim();
      say('Waduh, pusing~ Pelan-pelan dong nyentuhnya!');
      registerTapReward();
      return;
    }

    const isHead = y < PUPPET_H * HEAD_ZONE_RATIO;
    registerTapReward();

    if (isHead) {
      // Head pat: happy hop + hearts + contextual quote
      triggerHaptic('light');
      showReaction(Math.random() > 0.4 ? 'happy' : 'sparkle', 2000);
      triggerSquishAnim(0.1);
      later(() => triggerJumpAnim(16), 120);
      spawnParticles(x, y, Math.random() > 0.5 ? 'heart' : 'star', 2);
      say(dynamicQuotes[tapCountRef.current % dynamicQuotes.length]);
    } else {
      // Belly tickle: giggle + wiggle
      triggerHaptic('selection');
      showReaction('giggle', 1800);
      triggerWiggleAnim();
      spawnParticles(x, y, 'star', 2);
      say(GIGGLE_QUOTES[Math.floor(Math.random() * GIGGLE_QUOTES.length)]);
    }
  };

  const handleLongPress = (x: number, y: number) => {
    triggerHaptic('success');
    showReaction('love', 2600);
    triggerHugAnim();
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
    // Eyes follow the finger, body leans toward it
    const dx = x - PUPPET_W / 2;
    const dy = y - EYE_CENTER_Y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const reach = Math.min(1, dist / 60);
    lookAt((dx / dist) * MAX_GAZE_X * reach, (dy / dist) * MAX_GAZE_Y * reach, true);
    tilt.setValue(clamp(dx / (PUPPET_W / 2), -1, 1) * MAX_TILT_DEG);
  };

  const releaseTouch = () => {
    isTouchingRef.current = false;
    Animated.parallel([
      springBack(1, press, 4, 90),
      springBack(0, tilt, 5, 50),
      springBack(0, eyeLookX, 6, 40),
      springBack(0, eyeLookY, 6, 40),
    ]).start();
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

        Animated.timing(press, { toValue: 0.96, duration: 90, useNativeDriver: true }).start();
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

  // Idle life: random glances, occasional wiggle, and falling asleep when ignored
  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout>;
    const tick = () => {
      idleTimer = setTimeout(() => {
        const idleFor = Date.now() - lastInteractionRef.current;
        const mood = moodRef.current;
        const busy = isTouchingRef.current || reactionTimerRef.current !== null;

        if (!busy && mood === 'normal' && idleFor > SLEEP_AFTER_MS) {
          setCurrentMood('sleep');
          moodRef.current = 'sleep';
          setSpeechText('Zzz... (ketuk aku buat bangunin ya)');
        } else if (!busy && mood === 'normal') {
          const roll = Math.random();
          if (roll < 0.65) {
            // Glance around, then back to center
            lookAt((Math.random() - 0.5) * 2 * MAX_GAZE_X, (Math.random() - 0.5) * 2 * MAX_GAZE_Y);
            later(() => !isTouchingRef.current && lookAt(0, 0), 900 + Math.random() * 700);
          } else if (roll < 0.8) {
            // Curious head tilt
            const deg = (Math.random() > 0.5 ? 1 : -1) * 5;
            Animated.sequence([
              Animated.timing(tilt, { toValue: deg, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
              Animated.delay(700),
              springBack(0, tilt, 5, 50),
            ]).start();
          }
        }
        tick();
      }, 3200 + Math.random() * 3000);
    };
    tick();
    return () => clearTimeout(idleTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cfg = MOOD_CONFIGS[currentMood];
  const activeMouth = talkingMouth || cfg.mouth;

  // Eyebrow transform
  let browTransformL = 'translate(0, 0)';
  let browTransformR = 'translate(0, 0)';
  if (cfg.brows === 'up') {
    browTransformL = 'translate(0, -16)';
    browTransformR = 'translate(0, -16)';
  } else if (cfg.brows === 'down') {
    browTransformL = 'translate(0, 6)';
    browTransformR = 'translate(0, 6)';
  } else if (cfg.brows === 'sad') {
    browTransformL = 'rotate(-20, 218, 120) translate(0, 4)';
    browTransformR = 'rotate(20, 409, 120) translate(0, 4)';
  }

  // Eye open / blink / wide scale
  const eyeBlinkScaleY = isBlinking ? 0.05 : 1.0;
  const eyeWideScale = cfg.eyes === 'wide' ? 1.1 : 1.0;

  const breathScaleY = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] });
  const breathScaleX = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.992] });
  const tiltDeg = tilt.interpolate({ inputRange: [-30, 30], outputRange: ['-30deg', '30deg'] });
  const shadowScale = translateY.interpolate({ inputRange: [-30, 0], outputRange: [0.65, 1], extrapolate: 'clamp' });
  const shadowOpacity = translateY.interpolate({ inputRange: [-30, 0], outputRange: [0.45, 1], extrapolate: 'clamp' });

  return (
    <View style={styles.container}>
      {/* 1. Speech Bubble Dialogue */}
      <SpeechBubble text={speechText} />

      {/* 2. Interactive Maskot Hidup Puppet Stage */}
      <View
        style={styles.stage}
        {...panResponder.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Maskot belajar"
        accessibilityHint="Ketuk kepala untuk menyapa, ketuk perut untuk menggelitik, tahan untuk memeluk, atau usap untuk mengelus"
        onAccessibilityTap={() => handleTap(PUPPET_W / 2, PUPPET_H * 0.25)}
      >
        {/* Ground shadow reacts to jumps */}
        <Animated.View
          pointerEvents="none"
          style={[styles.groundShadow, { opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] }]}
        />

        <Animated.View
          pointerEvents="none"
          style={[
            styles.puppetWrapper,
            {
              transform: [
                { translateY },
                { rotate: tiltDeg },
                { scaleX },
                { scaleY },
                { scaleY: press },
                { scaleX: breathScaleX },
                { scaleY: breathScaleY },
              ],
            },
          ]}
        >
          {/* Layer 1: Body & Head Base (100% Clean) */}
          <Svg width={PUPPET_W} height={PUPPET_H} viewBox={VB} style={StyleSheet.absoluteFill}>
            <SvgImage
              x={0}
              y={0}
              width={635}
              height={725}
              href={require('../../../../assets/bagian_maskot/hidup/badan_bersih.png')}
            />
          </Svg>

          {/* Layer 2: Eyes — moved by native-driven gaze tracking */}
          <Animated.View
            style={[StyleSheet.absoluteFill, { transform: [{ translateX: eyeLookX }, { translateY: eyeLookY }] }]}
          >
            <MascotEyes eyes={cfg.eyes} blinkScaleY={eyeBlinkScaleY} wideScale={eyeWideScale} />
          </Animated.View>

          {/* Layer 3: Brows, FX, Nose & Mouth */}
          <Svg width={PUPPET_W} height={PUPPET_H} viewBox={VB} style={StyleSheet.absoluteFill}>
            <Defs>
              <ClipPath id="mclip">
                <Path d="M281,252 Q316,246 351,252 Q349,292 316,297 Q283,292 281,252Z" />
              </ClipPath>
            </Defs>

            {/* Eyebrows with Emotional Transforms */}
            <G id="brows">
              <G transform={browTransformL}>
                <SvgImage
                  x={193}
                  y={104}
                  width={51}
                  height={32}
                  href={require('../../../../assets/bagian_maskot/hidup/alis_kiri.png')}
                />
              </G>
              <G transform={browTransformR}>
                <SvgImage
                  x={384}
                  y={104}
                  width={50}
                  height={32}
                  href={require('../../../../assets/bagian_maskot/hidup/alis_kanan.png')}
                />
              </G>
            </G>

            {/* Sparkles FX (Golden 4-point stars) */}
            {cfg.fx === 'sparkle' && (
              <G id="fxSparkle" fill="#F5B83D">
                <G transform="translate(233, 204)">
                  <Path d="M0,-20 Q3,-4 20,0 Q3,4 0,20 Q-3,4 -20,0 Q-3,-4 0,-20Z" />
                </G>
                <G transform="translate(397, 204)">
                  <Path d="M0,-20 Q3,-4 20,0 Q3,4 0,20 Q-3,4 -20,0 Q-3,-4 0,-20Z" />
                </G>
                <G transform="translate(246, 222) scale(.4)">
                  <Path d="M0,-20 Q3,-4 20,0 Q3,4 0,20 Q-3,4 -20,0 Q-3,-4 0,-20Z" />
                </G>
                <G transform="translate(410, 222) scale(.4)">
                  <Path d="M0,-20 Q3,-4 20,0 Q3,4 0,20 Q-3,4 -20,0 Q-3,-4 0,-20Z" />
                </G>
              </G>
            )}

            {/* Blush Cheeks (Pink Swells) */}
            {cfg.fx === 'blush' && (
              <G id="blush" fill="#FF9FB0" opacity={0.75}>
                <Ellipse cx={168} cy={262} rx={26} ry={14} />
                <Ellipse cx={462} cy={262} rx={26} ry={14} />
              </G>
            )}

            {/* Nose */}
            <SvgImage
              x={292}
              y={213}
              width={51}
              height={39}
              href={require('../../../../assets/bagian_maskot/hidup/hidung.png')}
            />

            {/* Mouth States */}
            {activeMouth === 'open' ? (
              <G id="mOpen">
                <Path
                  d="M281,252 Q316,246 351,252 Q349,292 316,297 Q283,292 281,252Z"
                  fill="#4A2328"
                  stroke="#4A2328"
                  strokeWidth={8}
                  strokeLinejoin="round"
                />
                <Ellipse
                  cx={316}
                  cy={292}
                  rx={24}
                  ry={12}
                  fill="#FF9AA2"
                  clipPath="url(#mclip)"
                />
              </G>
            ) : activeMouth === 'o' ? (
              <G id="mO">
                <Ellipse cx={316} cy={268} rx={15} ry={19} fill="#4A2328" />
              </G>
            ) : activeMouth === 'sad' ? (
              <G id="mSad">
                <Path
                  d="M286,280 Q316,252 346,280"
                  fill="none"
                  stroke="#673A40"
                  strokeWidth={12}
                  strokeLinecap="round"
                />
              </G>
            ) : activeMouth === 'tiny' ? (
              <G id="mTiny">
                <Ellipse cx={316} cy={264} rx={9} ry={7} fill="#4A2328" />
              </G>
            ) : (
              <G id="mSmile">
                <SvgImage
                  x={258}
                  y={242}
                  width={112}
                  height={51}
                  href={require('../../../../assets/bagian_maskot/hidup/mulut_senyum.png')}
                />
              </G>
            )}
          </Svg>
        </Animated.View>

        {/* Floating Sleep Zzz's */}
        {currentMood === 'sleep' && <SleepZzz />}

        {/* Floating hearts / stars */}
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

interface MascotEyesProps {
  eyes: MascotStateConfig['eyes'];
  blinkScaleY: number;
  wideScale: number;
}

const ARC_STROKE = { stroke: '#673A40', strokeWidth: 13, strokeLinecap: 'round' as const, fill: 'none' };

const MascotEyes = memo(({ eyes, blinkScaleY, wideScale }: MascotEyesProps) => (
  <Svg width={PUPPET_W} height={PUPPET_H} viewBox={VB}>
    {eyes === 'happy' ? (
      <G id="arcHappy">
        <Path d="M191,209 Q223,171 255,209" {...ARC_STROKE} />
        <Path d="M372,208 Q404,170 436,208" {...ARC_STROKE} />
      </G>
    ) : eyes === 'sleep' ? (
      <G id="arcSleep">
        <Path d="M191,191 Q223,221 255,191" {...ARC_STROKE} />
        <Path d="M372,190 Q404,220 436,190" {...ARC_STROKE} />
      </G>
    ) : eyes === 'squint' ? (
      <G id="squint">
        <Path d="M200,176 L240,199 L200,222" {...ARC_STROKE} strokeLinejoin="round" />
        <Path d="M427,175 L387,198 L427,221" {...ARC_STROKE} strokeLinejoin="round" />
      </G>
    ) : eyes === 'spiral' ? (
      <G id="spiral">
        <Path d="M217,199 a6,6 0 1,1 12,0 a12,12 0 1,1 -24,0 a18,18 0 1,1 36,0 a24,24 0 1,1 -48,0" {...ARC_STROKE} strokeWidth={9} />
        <Path d="M398,198 a6,6 0 1,1 12,0 a12,12 0 1,1 -24,0 a18,18 0 1,1 36,0 a24,24 0 1,1 -48,0" {...ARC_STROKE} strokeWidth={9} />
      </G>
    ) : (
      <G id="eyes">
        {/* Left Eye */}
        <G transform={`translate(223, 199) scale(${wideScale}, ${wideScale * blinkScaleY}) translate(-223, -199)`}>
          <SvgImage
            x={182}
            y={152}
            width={82}
            height={94}
            href={require('../../../../assets/bagian_maskot/hidup/mata_kiri.png')}
          />
        </G>
        {/* Right Eye */}
        <G transform={`translate(404, 198) scale(${wideScale}, ${wideScale * blinkScaleY}) translate(-404, -198)`}>
          <SvgImage
            x={363}
            y={152}
            width={82}
            height={93}
            href={require('../../../../assets/bagian_maskot/hidup/mata_kanan.png')}
          />
        </G>
      </G>
    )}
  </Svg>
));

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

const SleepZzz = () => {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 600),
          Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [values]);

  return (
    <View pointerEvents="none" style={styles.zzzAnchor}>
      {values.map((v, i) => (
        <Animated.Text
          key={i}
          style={[
            styles.zzzText,
            {
              fontSize: 18 - i * 3,
              opacity: v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) },
                { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] }) },
              ],
            },
          ]}
        >
          z
        </Animated.Text>
      ))}
    </View>
  );
};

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
    marginBottom: 12,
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
  },
  groundShadow: {
    position: 'absolute',
    bottom: 2,
    left: PUPPET_W / 2 - 70,
    width: 140,
    height: 14,
    borderRadius: 70,
    backgroundColor: 'rgba(15, 27, 51, 0.08)',
  },
  puppetWrapper: {
    width: PUPPET_W,
    height: PUPPET_H,
    // Squash, stretch and tilt pivot around the feet
    transformOrigin: 'bottom',
  },
  particle: {
    position: 'absolute',
  },
  zzzAnchor: {
    position: 'absolute',
    left: PUPPET_W * 0.74,
    top: PUPPET_H * 0.16,
  },
  zzzText: {
    position: 'absolute',
    color: '#7FA9E8',
    fontWeight: '800',
  },
});
