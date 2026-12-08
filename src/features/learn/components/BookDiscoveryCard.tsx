import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Star } from 'lucide-react-native';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';
import { CATEGORY_MAP, MicroBook } from '../data/mockBooks';
import { BookReadingStatus } from '../services/bookProgress';
import { TopicBookIllustration } from './TopicBookIllustration';

interface BookDiscoveryCardProps {
  book: MicroBook;
  index: number;
  readingStatus?: BookReadingStatus;
  readChaptersCount?: number;
  onPress: (book: MicroBook) => void;
}

/**
 * Editorial pastel micro-book card with signature offset ink-wireframe backing,
 * reading status pill (Selesai / Sedang dibaca / Belum dibaca), custom topic illustration,
 * rating stars, optional reading progress bar, and crisp white CTA pill.
 */
const BookDiscoveryCardInner: React.FC<BookDiscoveryCardProps> = ({
  book,
  index,
  readingStatus = 'unread',
  readChaptersCount = 0,
  onPress,
}) => {
  const theme = useAppTheme();
  const { s, fs } = useScreenLayoutMetrics();
  const cat = CATEGORY_MAP[book.category];
  const pressScale = useRef(new Animated.Value(1)).current;

  const cardBg = theme.dark ? cat.cardBgDark : cat.cardBgLight;
  const inkOutline = theme.dark ? cat.inkOutlineDark : cat.inkOutlineLight;
  const titleColor = theme.dark ? '#F1F5FF' : '#121D33';
  const metaColor = theme.dark ? '#CBD5E1' : '#334155';

  const frameTilt = index % 2 === 0 ? '-3.2deg' : '-3.8deg';
  const cardTilt = book.tiltDeg ? `${book.tiltDeg}deg` : '0deg';
  const filledStars = Math.round(book.rating);

  const statusMeta =
    readingStatus === 'completed'
      ? {
        label: 'Selesai',
        bg: theme.dark ? 'rgba(34, 197, 94, 0.24)' : 'rgba(220, 252, 231, 0.92)',
        text: theme.dark ? '#86EFAC' : '#15803D',
        dot: '#22C55E',
        cta: 'ULANG',
      }
      : readingStatus === 'reading'
        ? {
          label: 'Dibaca',
          bg: theme.dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(219, 234, 254, 0.92)',
          text: theme.dark ? '#7DD3FC' : '#1D4ED8',
          dot: '#2563EB',
          cta: 'LANJUT',
        }
        : {
          label: 'Belum',
          bg: theme.dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.54)',
          text: theme.dark ? '#94A3B8' : '#475569',
          dot: theme.dark ? '#64748B' : '#94A3B8',
          cta: 'BACA',
        };

  const progressRatio =
    readingStatus === 'completed'
      ? 1
      : readingStatus === 'reading' && book.chapters.length > 0
        ? Math.max(0.18, Math.min(0.95, readChaptersCount / book.chapters.length))
        : 0;

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.965,
      stiffness: 420,
      damping: 22,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      stiffness: 320,
      damping: 20,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.slotWrap,
        {
          marginTop: s(6),
          marginBottom: s(8),
          transform: [{ scale: pressScale }, { rotate: cardTilt }],
        },
      ]}
    >
      {/* Signature offset dark-ink wireframe outline behind pastel card */}
      <View
        pointerEvents="none"
        style={[
          styles.wireframeBack,
          {
            top: -s(4),
            left: -s(5),
            right: s(6),
            bottom: s(6),
            borderRadius: s(20),
            borderColor: inkOutline,
            transform: [{ rotate: frameTilt }],
          },
        ]}
      />

      <Pressable
        onPress={() => {
          triggerHaptic('light');
          onPress(book);
        }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={`Buka buku singkat ${book.title}, status ${statusMeta.label}`}
        style={[
          styles.cardSurface,
          {
            backgroundColor: cardBg,
            borderRadius: s(20),
            paddingHorizontal: s(12),
            paddingTop: s(11),
            paddingBottom: s(13),
            minHeight: s(214),
          },
        ]}
      >
        {/* Top Row: Category tag left + Reading Status pill right */}
        <View style={[styles.topTagRow, { gap: s(5) }]}>
          <View
            style={[
              styles.categoryTag,
              {
                gap: fs(4.5),
                paddingHorizontal: fs(7.5),
                paddingVertical: fs(3.5),
                backgroundColor: theme.dark
                  ? 'rgba(255,255,255,0.1)'
                  : 'rgba(255,255,255,0.68)',
              },
            ]}
          >
            <View
              style={[
                styles.categoryDot,
                {
                  width: fs(5.5),
                  height: fs(5.5),
                  borderRadius: fs(3),
                  backgroundColor: cat.accent,
                },
              ]}
            />
            <Text
              style={[
                styles.categoryTagText,
                {
                  fontSize: fs(9.5),
                  color: theme.dark ? '#E2E8F0' : '#1E293B',
                },
              ]}
              numberOfLines={1}
            >
              {cat.shortLabel}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                gap: fs(3.5),
                paddingHorizontal: s(7),
                paddingVertical: fs(3.5),
                backgroundColor: statusMeta.bg,
              },
            ]}
          >
            {readingStatus === 'completed' ? (
              <CheckCircle2 size={s(10)} color={statusMeta.text} strokeWidth={2.6} />
            ) : (
              <View
                style={[
                  styles.statusDot,
                  {
                    width: fs(5),
                    height: fs(5),
                    borderRadius: fs(2.5),
                    backgroundColor: statusMeta.dot,
                  },
                ]}
              />
            )}
            <Text
              style={[
                styles.statusBadgeText,
                { color: statusMeta.text, fontSize: fs(9.5) },
              ]}
              numberOfLines={1}
            >
              {statusMeta.label}
            </Text>
          </View>
        </View>

        {/* Centered editorial topic illustration */}
        <View style={[styles.illustrationStage, { marginVertical: s(7) }]}>
          <TopicBookIllustration
            category={book.category}
            variant={book.illustrationVariant}
            size={s(82)}
          />
        </View>

        {/* Book title + rating stars + slim progress bar when reading/completed */}
        <View style={[styles.infoBlock, { gap: s(5), marginBottom: s(10) }]}>
          <Text
            style={[
              styles.title,
              { color: titleColor, fontSize: fs(13.5), lineHeight: fs(17.5) },
            ]}
            numberOfLines={2}
          >
            {book.title}
          </Text>

          <View style={[styles.ratingRow, { gap: fs(2.5) }]}>
            {[1, 2, 3, 4, 5].map((starIdx) => (
              <Star
                key={starIdx}
                size={fs(10.5)}
                color="#F59E0B"
                fill={starIdx <= filledStars ? '#F59E0B' : 'transparent'}
                strokeWidth={2}
              />
            ))}
            <Text
              style={[
                styles.chapterMeta,
                { color: metaColor, fontSize: fs(10.5), marginLeft: s(4) },
              ]}
            >
              {readingStatus === 'reading'
                ? `Bab ${Math.max(1, readChaptersCount)}/${book.chapters.length}`
                : `${book.chapters.length} bab`}
            </Text>
          </View>

          {progressRatio > 0 ? (
            <View
              style={[
                styles.progressTrack,
                {
                  height: fs(3.5),
                  marginTop: s(2),
                  backgroundColor: theme.dark
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(14,27,51,0.1)',
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor:
                      readingStatus === 'completed' ? '#22C55E' : cat.accent,
                  },
                ]}
              />
            </View>
          ) : null}
        </View>

        {/* Bottom row: read time left + crisp white pill button right */}
        <View style={[styles.footerRow, { gap: s(6) }]}>
          <Text
            style={[styles.readTimeText, { color: titleColor, fontSize: fs(13) }]}
          >
            {book.readMinutes} mnt
          </Text>

          <View
            style={[
              styles.ctaPill,
              {
                paddingHorizontal: s(10),
                paddingVertical: s(5),
                borderRadius: s(9),
                backgroundColor: theme.dark ? '#0F1A2E' : '#FFFFFF',
                borderColor: theme.dark
                  ? 'rgba(255,255,255,0.14)'
                  : 'rgba(15,23,42,0.06)',
              },
            ]}
          >
            <Text
              style={[
                styles.ctaPillText,
                {
                  fontSize: fs(10),
                  color: theme.dark ? '#F1F5FF' : '#0E1B33',
                },
              ]}
            >
              {statusMeta.cta}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
};

export const BookDiscoveryCard = React.memo(BookDiscoveryCardInner);

const styles = StyleSheet.create({
  slotWrap: {
    flex: 1,
    position: 'relative',
    marginTop: 6,
    marginBottom: 8,
  },
  wireframeBack: {
    position: 'absolute',
    top: -4,
    left: -5,
    right: 6,
    bottom: 6,
    borderRadius: 20,
    borderWidth: 1.15,
    backgroundColor: 'transparent',
  },
  cardSurface: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 13,
    minHeight: 214,
    justifyContent: 'space-between',
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  topTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  categoryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 7.5,
    paddingVertical: 3.5,
    borderRadius: 99,
    flexShrink: 1,
  },
  categoryDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  categoryTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 99,
    flexShrink: 0,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    includeFontPadding: false,
  },
  illustrationStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 7,
  },
  infoBlock: {
    gap: 5,
    marginBottom: 10,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 17.5,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
  },
  chapterMeta: {
    fontSize: 10.5,
    fontWeight: '600',
    marginLeft: 4,
    includeFontPadding: false,
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 99,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  readTimeText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  ctaPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
    shadowColor: '#0E1B33',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  ctaPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
});
