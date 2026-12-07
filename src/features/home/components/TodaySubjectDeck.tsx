import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { ArrowRight } from 'lucide-react-native';
import { ScheduleWithSubject } from '../../schedule/scheduleSlice';
import { AppTheme } from '../../../shared/theme/themeTokens';
import { useReducedMotion } from '../../mascot/moments/useReducedMotion';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';

interface TodaySubjectDeckProps {
  schedules: ScheduleWithSubject[];
  currentMinutes: number;
  theme: AppTheme;
  onSelectSchedule: (schedule: ScheduleWithSubject) => void;
  /** When false (e.g. Jadwal tab), cards always keep their bright surface without darkening completed classes. */
  dimCompleted?: boolean;
  /** Whether the displayed schedule list is for today (controls "Sedang berlangsung" & completion check). */
  isToday?: boolean;
}

interface DeckTone {
  id: string;
  bgLight: string;
  doneBgLight: string;
  bgDark: string;
  doneBgDark: string;
  titleLight: string;
  titleDark: string;
  subLight: string;
  subDark: string;
  accentLight: string;
  accentDark: string;
}

const DECK_TONES: DeckTone[] = [
  {
    // MKK / Informatika — Soft Ice Blue
    id: 'ice_blue',
    bgLight: '#DBEAFE',
    doneBgLight: '#C5DCFB',
    bgDark: '#1A2E4D',
    doneBgDark: '#122038',
    titleLight: '#1E3A8A',
    titleDark: '#E8F1FF',
    subLight: '#1D4ED8',
    subDark: '#93C5FD',
    accentLight: '#1D4ED8',
    accentDark: '#60A5FA',
  },
  {
    // Matematika — Crisp Sky Blue
    id: 'sky_blue',
    bgLight: '#BFDBFE',
    doneBgLight: '#A2C7FA',
    bgDark: '#172A4A',
    doneBgDark: '#0F1C33',
    titleLight: '#1E3A8A',
    titleDark: '#E0EEFF',
    subLight: '#1D4ED8',
    subDark: '#7FB7FF',
    accentLight: '#1D4ED8',
    accentDark: '#60A5FA',
  },
  {
    // Sejarah — Cool Periwinkle Indigo
    id: 'indigo_mist',
    bgLight: '#E0E7FF',
    doneBgLight: '#C9D3FC',
    bgDark: '#21224A',
    doneBgDark: '#171836',
    titleLight: '#312E81',
    titleDark: '#ECEEFF',
    subLight: '#4338CA',
    subDark: '#A5B4FC',
    accentLight: '#4338CA',
    accentDark: '#818CF8',
  },
  {
    // IPA / Sains — Soft Glacier Cyan
    id: 'glacier_cyan',
    bgLight: '#E0F2FE',
    doneBgLight: '#C2E3FA',
    bgDark: '#143045',
    doneBgDark: '#0D2130',
    titleLight: '#0C4A6E',
    titleDark: '#E0F4FF',
    subLight: '#0369A1',
    subDark: '#7DD3FC',
    accentLight: '#0284C7',
    accentDark: '#38BDF8',
  },
  {
    // Bahasa / Umum — Pale Cobalt Tint
    id: 'cobalt_tint',
    bgLight: '#D6E4FF',
    doneBgLight: '#B9D0FA',
    bgDark: '#1C2947',
    doneBgDark: '#131C33',
    titleLight: '#1E3A8A',
    titleDark: '#E6EEFF',
    subLight: '#2563EB',
    subDark: '#93B4FD',
    accentLight: '#2563EB',
    accentDark: '#60A5FA',
  },
];

type SubjectMotif =
  | 'math'
  | 'code'
  | 'history'
  | 'science'
  | 'language'
  | 'sport'
  | 'general';

function resolveSubjectMotif(subjectName?: string): SubjectMotif {
  const n = (subjectName || '').toLowerCase();
  if (/(mate|mtk|fisi|kalkulus|aljabar|geometri|statis|hitung)/.test(n)) return 'math';
  if (/(mkk|info|tik|komp|rpl|tkj|dkv|koding|cod|progr|web|jaringan|ai)/.test(n)) return 'code';
  if (/(sej|geo|ips|ppkn|pkn|sosio|eko|akunt)/.test(n)) return 'history';
  if (/(bio|kimi|ipa|sains|alam)/.test(n)) return 'science';
  if (/(indo|ingg|english|baha|arab|jepang|sastra|seni|budaya)/.test(n)) return 'language';
  if (/(pjok|or|olahraga|penjas|sport)/.test(n)) return 'sport';
  return 'general';
}

function resolveToneIndex(subjectName: string | undefined, idx: number, prevToneIdx: number): number {
  const motif = resolveSubjectMotif(subjectName);
  const preferredByMotif: Record<SubjectMotif, number> = {
    code: 0, // MKK -> #DBEAFE / #1E3A8A / #1D4ED8
    math: 1, // Matematika -> #BFDBFE / #1E3A8A / #1D4ED8
    history: 2, // Sejarah -> #E0E7FF / #312E81 / #4338CA
    science: 3, // Sains -> #E0F2FE
    language: 4, // Bahasa -> #D6E4FF
    sport: 3, // PJOK -> #E0F2FE
    general: idx % DECK_TONES.length,
  };
  let pick = preferredByMotif[motif];
  if (pick === prevToneIdx) {
    pick = (pick + 1 + (idx % 2)) % DECK_TONES.length;
  }
  return pick;
}

const parseMins = (hhmm?: string): number => {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};

const SubjectMotifArtwork: React.FC<{
  motif: SubjectMotif;
  accent: string;
  dark: boolean;
  width: number;
  height: number;
}> = ({ motif, accent, dark, width, height }) => {
  const stroke = dark ? 'rgba(255,255,255,0.28)' : 'rgba(15, 27, 51, 0.22)';
  const paper = dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.88)';
  const softAccent = dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.52)';

  switch (motif) {
    case 'math':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={62} cy={56} r={34} fill={softAccent} />
          <Polygon
            points="22,82 88,82 88,24"
            fill={paper}
            stroke={accent}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <Polygon points="54,72 78,72 78,48" fill={accent} opacity={0.22} />
          <Circle cx={34} cy={36} r={16} fill={accent} opacity={0.9} />
          <Line x1={28} y1={36} x2={40} y2={36} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={34} y1={30} x2={34} y2={42} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={68} y1={82} x2={68} y2={76} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Line x1={54} y1={82} x2={54} y2={76} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Line x1={40} y1={82} x2={40} y2={76} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );

    case 'code':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={62} cy={52} r={34} fill={softAccent} />
          <Rect
            x={16}
            y={22}
            width={76}
            height={56}
            rx={13}
            fill={paper}
            stroke={accent}
            strokeWidth={2.4}
          />
          <Rect x={16} y={22} width={76} height={15} rx={11} fill={accent} opacity={0.22} />
          <Circle cx={27} cy={29.5} r={2.6} fill={accent} />
          <Circle cx={35} cy={29.5} r={2.6} fill={accent} opacity={0.55} />
          <Circle cx={43} cy={29.5} r={2.6} fill={accent} opacity={0.32} />
          <Path
            d="M39,49 L31,56 L39,63"
            fill="none"
            stroke={accent}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M65,49 L73,56 L65,63"
            fill="none"
            stroke={accent}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line x1={55} y1={46} x2={49} y2={66} stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
      );

    case 'history':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={58} cy={54} r={35} fill={softAccent} />
          <Circle cx={58} cy={54} r={28} fill={paper} stroke={accent} strokeWidth={2.4} />
          <Path
            d="M42,36 C48,40 46,49 53,51 C59,53 56,64 47,66 C39,62 35,51 39,41 Z"
            fill={accent}
            opacity={0.78}
          />
          <Path
            d="M66,34 C74,38 79,48 76,58 C72,56 67,53 68,46 C64,43 63,37 66,34 Z"
            fill={accent}
            opacity={0.45}
          />
          <Path
            d="M32,54 C46,48 70,48 84,54"
            fill="none"
            stroke={stroke}
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <Circle cx={28} cy={30} r={6} fill={accent} opacity={0.85} />
        </Svg>
      );

    case 'science':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={60} cy={56} r={34} fill={softAccent} />
          <Path
            d="M46,20 L66,20 L66,34 L82,68 C84,73 80,79 74,79 L38,79 C32,79 28,73 30,68 L46,34 Z"
            fill={paper}
            stroke={accent}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <Path
            d="M36,60 C46,56 62,64 76,58 L81,69 C83,73 79,78 74,78 L38,78 C33,78 29,73 31,69 Z"
            fill={accent}
            opacity={0.72}
          />
          <Circle cx={50} cy={67} r={3.5} fill="#FFFFFF" opacity={0.85} />
          <Circle cx={62} cy={71} r={2.5} fill="#FFFFFF" opacity={0.75} />
          <Circle cx={60} cy={46} r={3} fill={accent} opacity={0.5} />
          <Line x1={42} y1={20} x2={70} y2={20} stroke={accent} strokeWidth={3.2} strokeLinecap="round" />
        </Svg>
      );

    case 'language':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={58} cy={54} r={34} fill={softAccent} />
          <Rect x={20} y={24} width={48} height={34} rx={13} fill={paper} stroke={accent} strokeWidth={2.4} />
          <Path d="M32,58 L27,67 L41,58" fill={paper} stroke={accent} strokeWidth={2.2} strokeLinejoin="round" />
          <Rect x={42} y={42} width={46} height={32} rx={12} fill={accent} opacity={0.88} />
          <Line x1={30} y1={37} x2={56} y2={37} stroke={stroke} strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={30} y1={45} x2={48} y2={45} stroke={stroke} strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={52} y1={54} x2={76} y2={54} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          <Line x1={52} y1={62} x2={69} y2={62} stroke="rgba(255,255,255,0.75)" strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      );

    case 'sport':
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={60} cy={56} r={33} fill={accent} opacity={0.86} />
          <Circle cx={60} cy={56} r={33} fill="none" stroke={paper} strokeWidth={2.6} />
          <Path d="M30,44 C48,54 72,54 90,44" fill="none" stroke={paper} strokeWidth={2.4} />
          <Path d="M30,68 C48,58 72,58 90,68" fill="none" stroke={paper} strokeWidth={2.4} />
          <Line x1={60} y1={23} x2={60} y2={89} stroke={paper} strokeWidth={2.4} />
        </Svg>
      );

    default:
      return (
        <Svg width={width} height={height} viewBox="0 0 104 96">
          <Circle cx={60} cy={54} r={34} fill={softAccent} />
          <G transform="rotate(-6 56 54)">
            <Rect x={24} y={22} width={60} height={58} rx={12} fill={paper} stroke={accent} strokeWidth={2.4} />
            <Rect x={24} y={22} width={13} height={58} rx={6} fill={accent} opacity={0.82} />
            <Line x1={46} y1={38} x2={72} y2={38} stroke={accent} strokeWidth={2.6} strokeLinecap="round" />
            <Line x1={46} y1={48} x2={68} y2={48} stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
            <Line x1={46} y1={58} x2={64} y2={58} stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
          </G>
        </Svg>
      );
  }
};

interface SubjectDeckCardProps {
  schedule: ScheduleWithSubject;
  idx: number;
  isLast: boolean;
  isDone: boolean;
  isNow: boolean;
  tone: DeckTone;
  motif: SubjectMotif;
  theme: AppTheme;
  reducedMotion: boolean;
  s: (v: number) => number;
  fs: (v: number) => number;
  uiScale: number;
  onSelect: (schedule: ScheduleWithSubject) => void;
}

const SubjectDeckCard: React.FC<SubjectDeckCardProps> = ({
  schedule,
  idx,
  isLast,
  isDone,
  isNow,
  tone,
  motif,
  theme,
  reducedMotion,
  s,
  fs,
  uiScale,
  onSelect,
}) => {
  const liftAnim = useRef(new Animated.Value(0)).current;
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const isLifted = isHovered || isPressed;
  // Lift less than the -18 overlap so the card peeks smoothly upward without detaching from the card below it
  const liftDistance = isLast ? -s(8) : -s(10);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const toValue = isLifted ? 1 : 0;
    if (reducedMotion) {
      liftAnim.setValue(toValue);
      return;
    }
    Animated.spring(liftAnim, {
      toValue,
      stiffness: 340,
      damping: 22,
      mass: 0.72,
      useNativeDriver: true,
    }).start();
  }, [isLifted, reducedMotion, liftAnim]);

  const subjectName = schedule.subject?.name || 'Mata Pelajaran';
  const cardBg = theme.dark
    ? isDone
      ? tone.doneBgDark
      : tone.bgDark
    : isDone
      ? tone.doneBgLight
      : tone.bgLight;
  const titleColor = theme.dark ? tone.titleDark : tone.titleLight;
  const subColor = theme.dark ? tone.subDark : tone.subLight;
  const accentColor = theme.dark ? tone.accentDark : tone.accentLight;

  const timeRange = `${schedule.startTime}–${schedule.endTime || '09:00'}`;
  const subtitleParts = [timeRange];
  if (schedule.subject?.room) {
    subtitleParts.push(schedule.subject.room);
  } else if (isNow) {
    subtitleParts.push('Sedang berlangsung');
  }
  const subtitleLine = subtitleParts.join(' · ');

  const translateY = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, liftDistance],
  });
  const scale = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.01],
  });

  // Mouse-only pointer hover on the stationary wrapper so touch taps / DevTools mobile mode
  // never leave a card stuck in lifted hover state.
  const webHoverProps =
    Platform.OS === 'web'
      ? ({
          onPointerEnter: (e: any) => {
            const pType = e?.pointerType ?? e?.nativeEvent?.pointerType;
            if (pType && pType !== 'mouse') return;
            setIsHovered(true);
          },
          onPointerLeave: () => setIsHovered(false),
          onPointerCancel: () => setIsHovered(false),
        } as any)
      : {};

  const webMotionStyle =
    Platform.OS === 'web'
      ? ({
          transitionProperty: 'transform',
          transitionDuration: reducedMotion ? '0ms' : '240ms',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          transform: [
            { translateY: isLifted ? liftDistance : 0 },
            { scale: isLifted ? 1.01 : 1 },
          ],
          willChange: 'transform',
        } as any)
      : {
          transform: [{ translateY }, { scale }],
        };

  const MotionContainer = Platform.OS === 'web' ? View : Animated.View;

  return (
    <View
      {...webHoverProps}
      style={[
        styles.cardMotionWrap,
        {
          marginTop: idx === 0 ? 0 : -s(18),
          zIndex: idx + 1,
        },
      ]}
    >
      <MotionContainer style={[styles.cardLiftInner, webMotionStyle]}>
        <Pressable
          onPress={() => {
            setIsHovered(false);
            setIsPressed(false);
            triggerHaptic('light');
            onSelect(schedule);
          }}
          onPressIn={() => setIsPressed(true)}
          onPressOut={() => setIsPressed(false)}
          accessibilityRole="button"
          accessibilityLabel={`Detail jadwal ${subjectName} pukul ${timeRange}${isDone ? ', sudah selesai' : ''}`}
          style={[
            styles.deckCard,
            {
              backgroundColor: cardBg,
              borderColor: theme.canvas,
              borderRadius: s(22),
              borderWidth: uiScale === 1 ? 2.5 : Math.max(2.5, Math.round(2.5 * uiScale)),
              paddingHorizontal: s(18),
              paddingTop: s(18),
              paddingBottom: isLast ? s(18) : s(30),
              shadowColor: theme.shadowColor,
              shadowOpacity: isLifted ? 0.14 : 0.06,
              shadowRadius: isLifted ? s(14) : s(10),
              elevation: idx + 3,
            },
            Platform.OS === 'web'
              ? ({
                  cursor: 'pointer',
                  transitionProperty: 'box-shadow',
                  transitionDuration: '240ms',
                  boxShadow: isLifted
                    ? '0px 14px 26px rgba(15, 27, 51, 0.16)'
                    : '0px 4px 10px rgba(15, 27, 51, 0.06)',
                } as any)
              : null,
          ]}
        >
          {/* Subtle dark tint veil when subject is finished */}
          {isDone ? (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: theme.dark
                    ? 'rgba(2, 6, 23, 0.24)'
                    : 'rgba(15, 27, 51, 0.07)',
                },
              ]}
            />
          ) : null}

          {/* Cropped thematic vector artwork peeking on the right edge */}
          <View
            pointerEvents="none"
            style={[
              styles.artworkAnchor,
              { right: -s(6), bottom: -s(8) },
              isDone && styles.artworkAnchorDone,
            ]}
          >
            <SubjectMotifArtwork
              motif={motif}
              accent={accentColor}
              dark={theme.dark}
              width={s(104)}
              height={s(96)}
            />
          </View>

          {/* Left Editorial Content */}
          <View style={[styles.contentCol, { paddingRight: s(96), gap: s(5) }]}>
            <Text
              style={[
                styles.subjectTitle,
                {
                  color: titleColor,
                  opacity: isDone ? 0.8 : 1,
                  fontSize: fs(18.5),
                  lineHeight: s(23),
                },
              ]}
              numberOfLines={1}
            >
              {subjectName}
            </Text>
            <Text
              style={[
                styles.subjectSubtitle,
                {
                  color: subColor,
                  opacity: isDone ? 0.78 : 1,
                  fontSize: fs(13),
                  lineHeight: s(18),
                },
              ]}
              numberOfLines={2}
            >
              {subtitleLine}
            </Text>

            {isLast ? (
              <View
                style={[
                  styles.frontCtaPill,
                  {
                    backgroundColor: theme.ctaBg,
                    marginTop: s(11),
                    gap: s(6),
                    paddingHorizontal: s(15),
                    paddingVertical: uiScale === 1 ? 8.5 : s(8.5),
                  },
                ]}
              >
                <Text
                  style={[
                    styles.frontCtaText,
                    { color: theme.ctaText, fontSize: fs(12.5) },
                  ]}
                >
                  {isNow ? 'Lihat kelas aktif' : 'Lihat detail'}
                </Text>
                <ArrowRight size={s(13)} color={theme.ctaText} strokeWidth={2.3} />
              </View>
            ) : null}
          </View>
        </Pressable>
      </MotionContainer>
    </View>
  );
};

/**
 * Tactile overlapping pastel deck for Beranda's "Hari ini" subject schedule.
 * Completed classes use a noticeably deeper shaded tone; hovering or pressing
 * smoothly lifts the card upward out of the stack.
 */
export const TodaySubjectDeck: React.FC<TodaySubjectDeckProps> = ({
  schedules,
  currentMinutes,
  theme,
  onSelectSchedule,
  dimCompleted = true,
  isToday = true,
}) => {
  const reducedMotion = useReducedMotion();
  const { s, fs, uiScale } = useScreenLayoutMetrics();
  let prevToneIdx = -1;

  return (
    <View style={[styles.deckWrap, { paddingTop: s(14) }]}>
      {schedules.map((sch, idx) => {
        const isLast = idx === schedules.length - 1;
        const startM = parseMins(sch.startTime);
        const endM = parseMins(sch.endTime || '09:00');
        const isDone = dimCompleted && isToday && currentMinutes >= endM;
        const isNow = isToday && currentMinutes >= startM && currentMinutes < endM;

        const subjectName = sch.subject?.name || 'Mata Pelajaran';
        const motif = resolveSubjectMotif(subjectName);
        const toneIdx = resolveToneIndex(subjectName, idx, prevToneIdx);
        prevToneIdx = toneIdx;
        const tone = DECK_TONES[toneIdx];

        return (
          <SubjectDeckCard
            key={sch.id}
            schedule={sch}
            idx={idx}
            isLast={isLast}
            isDone={isDone}
            isNow={isNow}
            tone={tone}
            motif={motif}
            theme={theme}
            reducedMotion={reducedMotion}
            s={s}
            fs={fs}
            uiScale={uiScale}
            onSelect={onSelectSchedule}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  deckWrap: {
    width: '100%',
    paddingTop: 14,
  },
  cardMotionWrap: {
    width: '100%',
  },
  cardLiftInner: {
    width: '100%',
  },
  deckCard: {
    borderRadius: 22,
    borderWidth: 2.5,
    paddingHorizontal: 18,
    paddingTop: 18,
    overflow: 'hidden',
    position: 'relative',
    shadowOffset: { width: 0, height: 4 },
  },
  artworkAnchor: {
    position: 'absolute',
    right: -6,
    bottom: -8,
    opacity: 0.94,
  },
  artworkAnchorDone: {
    opacity: 0.62,
  },
  contentCol: {
    paddingRight: 96,
    gap: 5,
  },
  subjectTitle: {
    fontSize: 18.5,
    fontWeight: '800',
    letterSpacing: -0.35,
    lineHeight: 23,
  },
  subjectSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  frontCtaPill: {
    marginTop: 11,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 8.5,
    borderRadius: 999,
  },
  frontCtaText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
