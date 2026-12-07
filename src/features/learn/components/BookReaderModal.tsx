import React, { useEffect, useId, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Layers,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react-native';
import { useAppDispatch } from '../../../store/store';
import { addExp, recordDailyActivity } from '../../user/userSlice';
import { LocalDataRepository } from '../../../db/repository';
import { useAppTheme } from '../../../shared/theme/appTheme';
import { useScreenLayoutMetrics } from '../../../shared/utils/layoutMetrics';
import { triggerHaptic } from '../../../shared/utils/haptics';
import { CATEGORY_MAP, MicroBook } from '../data/mockBooks';
import { TopicBookIllustration } from './TopicBookIllustration';
import { BookCompletionOverlay } from './BookCompletionOverlay';

type ReaderMode = 'baca' | 'flashcard' | 'kuis';
type ReaderPaperTheme = 'dark' | 'paper' | 'sepia';

interface ReaderPalette {
  bg: string;
  surface: string;
  ink: string;
  inkSub: string;
  inkMuted: string;
  hairline: string;
  controlBorder: string;
  controlBg: string;
  beadFill: string;
  railInactive: string;
  railActive: string;
}

const READER_PALETTES: Record<ReaderPaperTheme, ReaderPalette> = {
  dark: {
    bg: '#060709',
    surface: '#11141B',
    ink: '#F3F4F6',
    inkSub: '#D1D5DB',
    inkMuted: '#8B92A0',
    hairline: 'rgba(255, 255, 255, 0.14)',
    controlBorder: 'rgba(255, 255, 255, 0.24)',
    controlBg: 'rgba(12, 14, 18, 0.88)',
    beadFill: '#D1D5DB',
    railInactive: 'rgba(255, 255, 255, 0.18)',
    railActive: 'rgba(255, 255, 255, 0.72)',
  },
  paper: {
    bg: '#FAF8F4',
    surface: '#F2EFE8',
    ink: '#14181F',
    inkSub: '#2E3542',
    inkMuted: '#6B7280',
    hairline: 'rgba(20, 24, 31, 0.12)',
    controlBorder: 'rgba(20, 24, 31, 0.2)',
    controlBg: 'rgba(250, 248, 244, 0.92)',
    beadFill: '#4B5563',
    railInactive: 'rgba(20, 24, 31, 0.14)',
    railActive: 'rgba(20, 24, 31, 0.65)',
  },
  sepia: {
    bg: '#F4ECDC',
    surface: '#EAE0CB',
    ink: '#2A2118',
    inkSub: '#433528',
    inkMuted: '#7C6A58',
    hairline: 'rgba(42, 33, 24, 0.14)',
    controlBorder: 'rgba(42, 33, 24, 0.22)',
    controlBg: 'rgba(244, 236, 220, 0.92)',
    beadFill: '#6D5B49',
    railInactive: 'rgba(42, 33, 24, 0.15)',
    railActive: 'rgba(42, 33, 24, 0.65)',
  },
};

const SERIF_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  web: 'Georgia, "Times New Roman", serif',
  default: 'serif',
});

interface BookReaderModalProps {
  book: MicroBook | null;
  initialChapterIdx?: number;
  /** Optional live Focus timer badge (`MM:SS`) shown discreetly while a focus session is active */
  focusClockBadge?: string;
  onChapterRead?: (bookId: string, chapterIdx: number) => void;
  onBookCompleted?: (bookId: string, totalChapters: number) => void;
  onClose: () => void;
}

/**
 * Full-screen immersive editorial micro-book reader modeled on clean long-form
 * reading ergonomics: centered serif chapter header, 4-bead hairline ornament,
 * generous book prose, subtle right-edge chapter rail, soft bottom fade, and
 * minimalist 3-control floating bottom bar with seamless Flashcard & Quiz modes.
 */
export const BookReaderModal: React.FC<BookReaderModalProps> = ({
  book,
  initialChapterIdx = 0,
  focusClockBadge,
  onChapterRead,
  onBookCompleted,
  onClose,
}) => {
  const dispatch = useAppDispatch();
  const appTheme = useAppTheme();
  const layout = useScreenLayoutMetrics();
  const fadeGradId = `readerFade_${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [fadeWidth, setFadeWidth] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [mode, setMode] = useState<ReaderMode>('baca');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [paperTheme, setPaperTheme] = useState<ReaderPaperTheme>(
    appTheme.dark ? 'dark' : 'paper'
  );
  const [fontSize, setFontSize] = useState(16.5);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showTocDrawer, setShowTocDrawer] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);

  // Flashcard state
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    setPaperTheme(appTheme.dark ? 'dark' : 'paper');
  }, [appTheme.dark]);

  useEffect(() => {
    if (!book) return;
    const startIdx = Math.max(0, Math.min(book.chapters.length - 1, initialChapterIdx));
    setMode('baca');
    setChapterIdx(startIdx);
    setShowOptionsMenu(false);
    setShowTocDrawer(false);
    setShowCompletion(false);
    setCardIdx(0);
    setIsFlipped(false);
    setMasteredIds([]);
    setQuizIdx(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
    onChapterRead?.(book.id, startIdx);
  }, [book?.id]);

  if (!book) return null;

  const cat = CATEGORY_MAP[book.category];
  const pal = READER_PALETTES[paperTheme];
  const currentChapter = book.chapters[chapterIdx] ?? book.chapters[0];
  const currentCard = book.flashcards[cardIdx] ?? book.flashcards[0];
  const currentQuestion = book.quiz[quizIdx] ?? book.quiz[0];

  const jumpToChapter = (nextIdx: number) => {
    triggerHaptic('selection');
    setChapterIdx(nextIdx);
    setMode('baca');
    setShowTocDrawer(false);
    setShowOptionsMenu(false);
    onChapterRead?.(book.id, nextIdx);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleSelectOption = (optionIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQuestion.correctIndex;
    triggerHaptic(isCorrect ? 'success' : 'warning');
    if (isCorrect) setQuizScore((s) => s + 1);
  };

  const handleNextQuestion = () => {
    triggerHaptic('light');
    if (quizIdx + 1 < book.quiz.length) {
      setQuizIdx((i) => i + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
    }
  };

  const handleRestartQuiz = () => {
    triggerHaptic('light');
    setQuizIdx(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const handleMarkFlashcard = (known: boolean) => {
    triggerHaptic(known ? 'success' : 'light');
    if (known && currentCard && !masteredIds.includes(currentCard.id)) {
      setMasteredIds((prev) => [...prev, currentCard.id]);
    }
    setIsFlipped(false);
    setCardIdx((i) => (i + 1 < book.flashcards.length ? i + 1 : 0));
  };

  const centerPillLabel =
    mode === 'baca'
      ? `${chapterIdx + 1} / ${book.chapters.length}`
      : mode === 'flashcard'
        ? `Kartu ${cardIdx + 1}/${book.flashcards.length}`
        : `Kuis ${Math.min(quizIdx + 1, book.quiz.length)}/${book.quiz.length}`;

  const topPad = layout.getTopPadding(10);
  const bottomPad = Math.max(layout.safeBottom + 14, 22);

  return (
    <Modal
      visible={Boolean(book)}
      animationType="slide"
      presentationStyle="fullScreen"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={[styles.screenRoot, { backgroundColor: pal.bg }]}>
        <View style={[styles.readerColumn, layout.contentFrameStyle, { paddingTop: topPad }]}>
        {/* Minimalist Top Bar: Circular Close (left) & Circular Options (right) */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => {
              triggerHaptic('light');
              onClose();
            }}
            style={[
              styles.circleBtn,
              { borderColor: pal.controlBorder, backgroundColor: pal.controlBg },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tutup pembaca buku"
          >
            <ChevronDown size={19} color={pal.ink} strokeWidth={2} />
          </TouchableOpacity>

          {mode !== 'baca' ? (
            <View
              style={[
                styles.modeTopBadge,
                { borderColor: pal.hairline, backgroundColor: pal.surface },
              ]}
            >
              <Text style={[styles.modeTopBadgeText, { color: pal.inkSub }]}>
                {mode === 'flashcard' ? 'Mode Flashcard' : 'Kuis Singkat'}
              </Text>
            </View>
          ) : focusClockBadge ? (
            <View
              style={[
                styles.focusLiveTopPill,
                { borderColor: pal.hairline, backgroundColor: pal.surface },
              ]}
            >
              <View style={styles.focusLiveDot} />
              <Text style={[styles.focusLiveText, { color: pal.inkSub }]}>
                Fokus · {focusClockBadge}
              </Text>
            </View>
          ) : (
            <View />
          )}

          <TouchableOpacity
            onPress={() => {
              triggerHaptic('selection');
              setShowTocDrawer(false);
              setShowOptionsMenu((v) => !v);
            }}
            style={[
              styles.circleBtn,
              {
                borderColor: showOptionsMenu ? cat.accent : pal.controlBorder,
                backgroundColor: pal.controlBg,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Pengaturan baca & mode latihan"
          >
            <MoreHorizontal size={19} color={pal.ink} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* Subtle Top-Right Popover Menu (Theme, Font Size, Quick Switch to Flashcard/Kuis) */}
        {showOptionsMenu ? (
          <View style={[styles.optionsOverlayWrap, layout.contentFrameStyle]}>
            <View
              style={[
                styles.optionsPopover,
                { backgroundColor: pal.surface, borderColor: pal.controlBorder },
              ]}
            >
              <Text style={[styles.optSectionLabel, { color: pal.inkMuted }]}>
                TEMA BACA
              </Text>
              <View style={styles.optRow}>
                {(
                  [
                    { id: 'dark', label: 'Gelap' },
                    { id: 'paper', label: 'Kertas' },
                    { id: 'sepia', label: 'Sepia' },
                  ] as const
                ).map((t) => {
                  const on = paperTheme === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => {
                        triggerHaptic('selection');
                        setPaperTheme(t.id);
                      }}
                      style={[
                        styles.optChip,
                        {
                          borderColor: on ? cat.accent : pal.hairline,
                          backgroundColor: on ? `${cat.accent}22` : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optChipText,
                          { color: on ? pal.ink : pal.inkMuted },
                        ]}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.optSectionLabel, { color: pal.inkMuted, marginTop: 10 }]}>
                UKURAN HURUF
              </Text>
              <View style={styles.optRow}>
                <TouchableOpacity
                  onPress={() => setFontSize((s) => Math.max(14, s - 1.5))}
                  style={[styles.optChip, { borderColor: pal.hairline }]}
                >
                  <Text style={[styles.optChipText, { color: pal.ink }]}>A−</Text>
                </TouchableOpacity>
                <Text style={[styles.optFontVal, { color: pal.inkSub }]}>
                  {Math.round(fontSize)}pt
                </Text>
                <TouchableOpacity
                  onPress={() => setFontSize((s) => Math.min(21, s + 1.5))}
                  style={[styles.optChip, { borderColor: pal.hairline }]}
                >
                  <Text style={[styles.optChipText, { color: pal.ink }]}>A+</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.optSectionLabel, { color: pal.inkMuted, marginTop: 10 }]}>
                MODE BELAJAR
              </Text>
              <View style={styles.optRow}>
                {(
                  [
                    { id: 'baca', label: 'Baca' },
                    { id: 'flashcard', label: 'Flashcard' },
                    { id: 'kuis', label: 'Kuis' },
                  ] as const
                ).map((m) => {
                  const on = mode === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => {
                        triggerHaptic('selection');
                        setMode(m.id);
                        setShowOptionsMenu(false);
                      }}
                      style={[
                        styles.optChip,
                        {
                          borderColor: on ? cat.accent : pal.hairline,
                          backgroundColor: on ? cat.accent : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optChipText,
                          { color: on ? '#FFFFFF' : pal.inkSub },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

        {/* Subtle Right-Edge Chapter Progress Rail (matching reference screenshot) */}
        {mode === 'baca' ? (
          <View style={styles.rightRail} pointerEvents="none">
            {book.chapters.map((ch, idx) => (
              <View
                key={ch.title}
                style={[
                  styles.railSegment,
                  {
                    backgroundColor:
                      idx === chapterIdx ? pal.railActive : pal.railInactive,
                    height: idx === chapterIdx ? 34 : 22,
                  },
                ]}
              />
            ))}
          </View>
        ) : null}

        {/* Main Full-Screen Reading / Flashcard / Quiz Canvas */}
        <ScrollView
          ref={scrollRef}
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollInner,
            layout.contentFrameStyle,
            { paddingBottom: bottomPad + 92 },
          ]}
          showsVerticalScrollIndicator={false}
          onTouchStart={() => {
            if (showOptionsMenu) setShowOptionsMenu(false);
          }}
        >
          {/* Compact Book Identity Strip (Thumbnail + Serif Title + Meta + Hairline) */}
          <View style={[styles.bookIdentityRow, { borderBottomColor: pal.hairline }]}>
            <View
              style={[
                styles.miniCover,
                {
                  backgroundColor: paperTheme === 'dark' ? cat.cardBgDark : cat.cardBgLight,
                  borderColor: pal.hairline,
                },
              ]}
            >
              <TopicBookIllustration
                category={book.category}
                variant={book.illustrationVariant}
                size={42}
              />
            </View>

            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={[styles.bookTitleSerif, { color: pal.ink, fontFamily: SERIF_FONT }]}
                numberOfLines={2}
              >
                {book.title}
              </Text>
              <Text style={[styles.bookMetaLine, { color: pal.inkMuted }]}>
                {cat.label} · {book.chapters.length} bab · {book.readMinutes} menit baca
              </Text>
            </View>
          </View>

          {mode === 'baca' && currentChapter ? (
            <View style={styles.editorialPage}>
              {/* Centered Serif Chapter Numeral + Chapter Title + 4-Bead Ornament */}
              <View style={styles.chapterHero}>
                <Text
                  style={[styles.chapterNumber, { color: pal.ink, fontFamily: SERIF_FONT }]}
                >
                  {chapterIdx + 1}
                </Text>
                <Text
                  style={[
                    styles.chapterTitleSerif,
                    { color: pal.ink, fontFamily: SERIF_FONT },
                  ]}
                >
                  {currentChapter.title}
                </Text>

                {/* Signature 4-bead hairline divider from reference */}
                <View style={styles.ornamentRow}>
                  <View style={[styles.ornamentLine, { backgroundColor: pal.hairline }]} />
                  <View style={styles.ornamentBeads}>
                    {[0, 1, 2, 3].map((b) => (
                      <View
                        key={b}
                        style={[
                          styles.ornamentBead,
                          {
                            backgroundColor: pal.beadFill,
                            opacity: b === 0 || b === 3 ? 0.65 : 0.95,
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <View style={[styles.ornamentLine, { backgroundColor: pal.hairline }]} />
                </View>
              </View>

              {/* Pure Long-Form Editorial Prose */}
              <Text
                style={[
                  styles.proseSubheading,
                  {
                    color: pal.ink,
                    fontFamily: SERIF_FONT,
                    fontSize: fontSize + 1.5,
                    lineHeight: (fontSize + 1.5) * 1.48,
                  },
                ]}
              >
                {currentChapter.subheading}
              </Text>

              {currentChapter.paragraphs.map((para, pIdx) => (
                <Text
                  key={pIdx}
                  style={[
                    styles.proseParagraph,
                    {
                      color: pal.inkSub,
                      fontFamily: SERIF_FONT,
                      fontSize,
                      lineHeight: fontSize * 1.72,
                    },
                  ]}
                >
                  {para}
                </Text>
              ))}

              {/* Clean Editorial Blockquote with Explicit Source Attribution */}
              {currentChapter.citation ? (
                <View
                  style={[
                    styles.editorialCitation,
                    { borderLeftColor: cat.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.citationQuote,
                      { color: pal.ink, fontFamily: SERIF_FONT },
                    ]}
                  >
                    &ldquo;{currentChapter.citation.quote}&rdquo;
                  </Text>
                  <View style={styles.citationSourceRow}>
                    <Text style={[styles.citationSourceText, { color: pal.inkMuted }]}>
                      — Sumber: {currentChapter.citation.source}
                    </Text>
                    {currentChapter.citation.url ? (
                      <TouchableOpacity
                        onPress={() => {
                          triggerHaptic('light');
                          if (currentChapter.citation?.url) {
                            Linking.openURL(currentChapter.citation.url).catch(() => {});
                          }
                        }}
                        style={styles.citationLinkBtn}
                        activeOpacity={0.75}
                        accessibilityRole="link"
                        accessibilityLabel={`Buka sumber ${currentChapter.citation.source}`}
                      >
                        <Text style={[styles.citationLinkText, { color: cat.accent }]}>
                          Buka Sumber
                        </Text>
                        <ExternalLink size={11.5} color={cat.accent} strokeWidth={2.2} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Subtle Editorial Takeaway Quote (left rule, with source attribution) */}
              <View style={[styles.editorialQuote, { borderLeftColor: pal.hairline }]}>
                <Text style={[styles.quoteLabel, { color: pal.inkMuted }]}>RINGKASAN BAB</Text>
                <Text
                  style={[
                    styles.quoteText,
                    { color: pal.ink, fontFamily: SERIF_FONT },
                  ]}
                >
                  {currentChapter.takeaway}
                </Text>
                {currentChapter.citation ? (
                  <Text style={[styles.quoteSourceNote, { color: pal.inkMuted }]}>
                    Sumber rujukan: {currentChapter.citation.source}
                  </Text>
                ) : null}
              </View>

              {/* Verified Open Educational Sources on the final chapter */}
              {chapterIdx + 1 === book.chapters.length && book.sources && book.sources.length > 0 ? (
                <View style={[styles.sourcesBlock, { borderTopColor: pal.hairline }]}>
                  <Text style={[styles.sourcesLabel, { color: pal.inkMuted }]}>
                    REFERENSI MATERI
                  </Text>
                  <Text style={[styles.sourcesText, { color: pal.inkMuted }]}>
                    {book.sources.join(' · ')}
                  </Text>
                </View>
              ) : null}

              {/* Clean End-of-Chapter Action: Next Chapter OR Finish Book (last chapter) */}
              <View style={[styles.chapterFooterActions, { borderTopColor: pal.hairline }]}>
                {chapterIdx + 1 < book.chapters.length ? (
                  <TouchableOpacity
                    onPress={() => jumpToChapter(chapterIdx + 1)}
                    style={[
                      styles.nextChapterBtn,
                      { borderColor: pal.controlBorder, backgroundColor: pal.surface },
                    ]}
                    activeOpacity={0.85}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.nextKicker, { color: pal.inkMuted }]}>
                        BAB BERIKUTNYA ({chapterIdx + 2}/{book.chapters.length})
                      </Text>
                      <Text
                        style={[
                          styles.nextTitle,
                          { color: pal.ink, fontFamily: SERIF_FONT },
                        ]}
                      >
                        {book.chapters[chapterIdx + 1].title}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={pal.inkSub} />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic('success');
                      setShowOptionsMenu(false);
                      setShowTocDrawer(false);
                      setShowCompletion(true);
                    }}
                    style={[
                      styles.finishBookBtn,
                      { backgroundColor: appTheme.ctaBg },
                    ]}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel="Selesai membaca buku"
                  >
                    <CheckCircle2 size={18} color={appTheme.ctaText} strokeWidth={2.2} />
                    <Text style={[styles.finishBookBtnText, { color: appTheme.ctaText }]}>
                      Selesai
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null}

          {mode === 'flashcard' && currentCard ? (
            <View style={styles.practiceStage}>
              <View style={styles.practiceHeaderRow}>
                <Text style={[styles.practiceCounter, { color: pal.inkMuted }]}>
                  Kartu {cardIdx + 1} dari {book.flashcards.length}
                </Text>
                <Text style={[styles.practiceMastery, { color: cat.accent }]}>
                  Paham {masteredIds.length}/{book.flashcards.length}
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setIsFlipped((f) => !f);
                }}
                style={[
                  styles.editorialFlashcard,
                  {
                    backgroundColor: pal.surface,
                    borderColor: isFlipped ? cat.accent : pal.controlBorder,
                  },
                ]}
              >
                <Text style={[styles.fcSideTag, { color: isFlipped ? cat.accent : pal.inkMuted }]}>
                  {isFlipped ? 'JAWABAN' : 'PERTANYAAN'}
                </Text>

                <Text
                  style={[
                    styles.fcSerifText,
                    { color: pal.ink, fontFamily: SERIF_FONT },
                  ]}
                >
                  {isFlipped ? currentCard.back : currentCard.front}
                </Text>

                {isFlipped && currentCard.example ? (
                  <View style={[styles.fcExampleRule, { borderLeftColor: cat.accent }]}>
                    <Text style={[styles.fcExampleText, { color: pal.inkSub }]}>
                      Contoh: {currentCard.example}
                    </Text>
                  </View>
                ) : null}

                <Text style={[styles.fcHint, { color: pal.inkMuted }]}>
                  Ketuk kartu untuk membalik
                </Text>
              </Pressable>

              <View style={styles.practiceRow}>
                <TouchableOpacity
                  onPress={() => handleMarkFlashcard(false)}
                  style={[
                    styles.practicePill,
                    { borderColor: pal.controlBorder, backgroundColor: pal.surface },
                  ]}
                >
                  <RotateCcw size={14} color={pal.inkSub} />
                  <Text style={[styles.practicePillText, { color: pal.ink }]}>Ulangi</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleMarkFlashcard(true)}
                  style={[
                    styles.practicePill,
                    { borderColor: cat.accent, backgroundColor: cat.accent },
                  ]}
                >
                  <CheckCircle2 size={14} color="#FFFFFF" />
                  <Text style={[styles.practicePillText, { color: '#FFFFFF' }]}>
                    Sudah Paham
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {mode === 'kuis' ? (
            quizFinished ? (
              <View style={[styles.practiceStage, { alignItems: 'center', paddingTop: 28 }]}>
                <Text
                  style={[styles.scoreHeroNum, { color: cat.accent, fontFamily: SERIF_FONT }]}
                >
                  {quizScore} / {book.quiz.length}
                </Text>
                <Text
                  style={[
                    styles.chapterTitleSerif,
                    { color: pal.ink, fontFamily: SERIF_FONT },
                  ]}
                >
                  {quizScore === book.quiz.length ? 'Pemahaman Sempurna' : 'Kuis Selesai'}
                </Text>
                <Text style={[styles.bookMetaLine, { color: pal.inkMuted, textAlign: 'center' }]}>
                  Berdasarkan buku &ldquo;{book.title}&rdquo;
                </Text>
                <View style={[styles.practiceRow, { width: '100%', marginTop: 18 }]}>
                  <TouchableOpacity
                    onPress={handleRestartQuiz}
                    style={[
                      styles.practicePill,
                      { borderColor: pal.controlBorder, backgroundColor: pal.surface },
                    ]}
                  >
                    <RotateCcw size={14} color={pal.inkSub} />
                    <Text style={[styles.practicePillText, { color: pal.ink }]}>Ulangi</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setMode('baca')}
                    style={[
                      styles.practicePill,
                      { borderColor: cat.accent, backgroundColor: cat.accent },
                    ]}
                  >
                    <BookOpen size={14} color="#FFFFFF" />
                    <Text style={[styles.practicePillText, { color: '#FFFFFF' }]}>
                      Kembali Baca
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : currentQuestion ? (
              <View style={styles.practiceStage}>
                <View style={styles.practiceHeaderRow}>
                  <Text style={[styles.practiceCounter, { color: pal.inkMuted }]}>
                    Soal {quizIdx + 1} dari {book.quiz.length}
                  </Text>
                  <Text style={[styles.practiceMastery, { color: cat.accent }]}>
                    Skor {quizScore}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.quizHeadingSerif,
                    { color: pal.ink, fontFamily: SERIF_FONT },
                  ]}
                >
                  {currentQuestion.question}
                </Text>

                <View style={{ gap: 10 }}>
                  {currentQuestion.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isRight = idx === currentQuestion.correctIndex;
                    const showFeedback = selectedOption !== null;

                    let border = pal.controlBorder;
                    let bg = pal.surface;
                    if (showFeedback && isRight) {
                      border = '#22C55E';
                      bg = paperTheme === 'dark' ? 'rgba(34,197,94,0.16)' : '#ECFDF5';
                    } else if (showFeedback && isPicked && !isRight) {
                      border = '#EF4444';
                      bg = paperTheme === 'dark' ? 'rgba(239,68,68,0.16)' : '#FEF2F2';
                    }

                    return (
                      <TouchableOpacity
                        key={opt}
                        disabled={showFeedback}
                        onPress={() => handleSelectOption(idx)}
                        style={[
                          styles.quizOptionRow,
                          { borderColor: border, backgroundColor: bg },
                        ]}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.quizOptionText, { color: pal.ink }]}>{opt}</Text>
                        {showFeedback && isRight ? (
                          <CheckCircle2 size={17} color="#22C55E" />
                        ) : showFeedback && isPicked && !isRight ? (
                          <XCircle size={17} color="#EF4444" />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedOption !== null ? (
                  <>
                    <View style={[styles.editorialQuote, { borderLeftColor: cat.accent }]}>
                      <Text style={[styles.quoteLabel, { color: cat.accent }]}>PENJELASAN</Text>
                      <Text style={[styles.fcExampleText, { color: pal.inkSub }]}>
                        {currentQuestion.explanation}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={handleNextQuestion}
                      style={[
                        styles.practicePill,
                        {
                          borderColor: cat.accent,
                          backgroundColor: cat.accent,
                          marginTop: 4,
                        },
                      ]}
                    >
                      <Text style={[styles.practicePillText, { color: '#FFFFFF' }]}>
                        {quizIdx + 1 < book.quiz.length ? 'Soal Berikutnya' : 'Lihat Skor'}
                      </Text>
                      <ChevronRight size={15} color="#FFFFFF" />
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            ) : null
          ) : null}
        </ScrollView>

        {/* Sleek Inline Daftar Bab & Mode Latihan Drawer (triggered from bottom-right icon or center pill) */}
        {showTocDrawer ? (
          <View
            style={[
              styles.tocDrawerWrap,
              layout.contentFrameStyle,
              { bottom: bottomPad + 60 },
            ]}
          >
            <View
              style={[
                styles.tocDrawer,
                { backgroundColor: pal.surface, borderColor: pal.controlBorder },
              ]}
            >
              <Text style={[styles.optSectionLabel, { color: pal.inkMuted }]}>
                DAFTAR BAB
              </Text>
              {book.chapters.map((ch, idx) => {
                const isCurrent = mode === 'baca' && idx === chapterIdx;
                return (
                  <TouchableOpacity
                    key={ch.title}
                    onPress={() => jumpToChapter(idx)}
                    style={[
                      styles.tocItem,
                      { borderBottomColor: pal.hairline },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tocNum,
                        { color: isCurrent ? cat.accent : pal.inkMuted, fontFamily: SERIF_FONT },
                      ]}
                    >
                      {idx + 1}.
                    </Text>
                    <Text
                      style={[
                        styles.tocTitle,
                        {
                          color: isCurrent ? cat.accent : pal.ink,
                          fontWeight: isCurrent ? '700' : '500',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {ch.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <View style={[styles.practiceRow, { marginTop: 12 }]}>
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic('selection');
                    setMode('flashcard');
                    setShowTocDrawer(false);
                  }}
                  style={[
                    styles.practicePill,
                    {
                      borderColor: mode === 'flashcard' ? cat.accent : pal.hairline,
                      backgroundColor: mode === 'flashcard' ? `${cat.accent}22` : 'transparent',
                    },
                  ]}
                >
                  <Layers size={14} color={cat.accent} />
                  <Text style={[styles.practicePillText, { color: pal.ink }]}>Flashcard</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic('selection');
                    setMode('kuis');
                    setShowTocDrawer(false);
                  }}
                  style={[
                    styles.practicePill,
                    {
                      borderColor: mode === 'kuis' ? cat.accent : pal.hairline,
                      backgroundColor: mode === 'kuis' ? `${cat.accent}22` : 'transparent',
                    },
                  ]}
                >
                  <Sparkles size={14} color={cat.accent} />
                  <Text style={[styles.practicePillText, { color: pal.ink }]}>Kuis</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {/* Soft Bottom Fade Veil Behind Floating Reading Controls */}
        <View
          style={styles.bottomFadeWrap}
          pointerEvents="none"
          onLayout={(e: LayoutChangeEvent) => {
            const w = Math.ceil(e.nativeEvent.layout.width);
            if (w > 0 && w !== fadeWidth) setFadeWidth(w);
          }}
        >
          {fadeWidth > 0 ? (
            <Svg width={fadeWidth} height={98} viewBox={`0 0 ${fadeWidth} 98`}>
              <Defs>
                <LinearGradient id={fadeGradId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={pal.bg} stopOpacity={0} />
                  <Stop offset="58%" stopColor={pal.bg} stopOpacity={0.9} />
                  <Stop offset="100%" stopColor={pal.bg} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={fadeWidth} height={98} fill={`url(#${fadeGradId})`} />
            </Svg>
          ) : null}
        </View>

        {/* Minimalist Floating Center Page Indicator Pill */}
        <View
          style={[
            styles.bottomBar,
            layout.contentFrameStyle,
            { paddingBottom: bottomPad },
          ]}
          pointerEvents="box-none"
        >
          <TouchableOpacity
            onPress={() => {
              triggerHaptic('selection');
              setShowOptionsMenu(false);
              setShowTocDrawer((v) => !v);
            }}
            style={[
              styles.pagePill,
              {
                borderColor: showTocDrawer ? cat.accent : pal.controlBorder,
                backgroundColor: pal.controlBg,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buka daftar bab"
          >
            <Text style={[styles.pagePillText, { color: pal.inkSub }]}>
              {centerPillLabel}
            </Text>
          </TouchableOpacity>
        </View>
        </View>

        {/* Full-Screen Aiko Celebration Overlay when finishing the last chapter */}
        <BookCompletionOverlay
          visible={showCompletion}
          book={book}
          expReward={Math.max(10, book.chapters.length * 5)}
          onClaimComplete={() => {
            const rewardExp = Math.max(10, book.chapters.length * 5);
            dispatch(addExp(rewardExp));
            dispatch(recordDailyActivity());
            LocalDataRepository.recordExpAndActivity(rewardExp);
            onBookCompleted?.(book.id, book.chapters.length);
            setShowCompletion(false);
            onClose();
          }}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  readerColumn: {
    flex: 1,
    position: 'relative',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 10,
    zIndex: 20,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTopBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  focusLiveTopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  focusLiveDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#22C55E',
  },
  focusLiveText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  modeTopBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  optionsOverlayWrap: {
    position: 'absolute',
    top: 64,
    left: 0,
    right: 0,
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    zIndex: 40,
  },
  optionsPopover: {
    width: 244,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  optSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 7,
  },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  optChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  optFontVal: {
    fontSize: 12,
    fontWeight: '700',
    minWidth: 38,
    textAlign: 'center',
  },
  rightRail: {
    position: 'absolute',
    right: 6,
    top: '38%',
    gap: 8,
    zIndex: 10,
  },
  railSegment: {
    width: 3,
    borderRadius: 99,
  },
  scrollArea: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 26,
    paddingTop: 8,
  },
  bookIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    marginBottom: 26,
  },
  miniCover: {
    width: 54,
    height: 68,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bookTitleSerif: {
    fontSize: 16.5,
    fontWeight: '700',
    lineHeight: 22,
  },
  bookMetaLine: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  editorialPage: {
    gap: 18,
  },
  chapterHero: {
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  chapterNumber: {
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 34,
  },
  chapterTitleSerif: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 29,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  ornamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    width: 124,
  },
  ornamentLine: {
    flex: 1,
    height: 1,
  },
  ornamentBeads: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ornamentBead: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  proseSubheading: {
    fontWeight: '600',
    marginBottom: 2,
  },
  proseParagraph: {
    fontWeight: '400',
  },
  editorialQuote: {
    borderLeftWidth: 2.5,
    paddingLeft: 14,
    paddingVertical: 4,
    marginTop: 8,
    gap: 4,
  },
  quoteLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  quoteText: {
    fontSize: 15,
    lineHeight: 23,
    fontStyle: 'italic',
  },
  quoteSourceNote: {
    fontSize: 11.5,
    marginTop: 4,
    lineHeight: 16,
  },
  editorialCitation: {
    borderLeftWidth: 2.5,
    paddingLeft: 14,
    paddingVertical: 4,
    marginTop: 6,
    gap: 6,
  },
  citationQuote: {
    fontSize: 15,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  citationSourceRow: {
    gap: 4,
    marginTop: 2,
  },
  citationSourceText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
  },
  citationLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4.5,
    paddingVertical: 2,
  },
  citationLinkText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  sourcesBlock: {
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 4,
  },
  sourcesLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sourcesText: {
    fontSize: 12,
    lineHeight: 18,
  },
  chapterFooterActions: {
    borderTopWidth: 1,
    paddingTop: 20,
    marginTop: 12,
    gap: 12,
  },
  nextChapterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  nextKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  nextTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  finishBookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 16,
  },
  finishBookBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  practiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  practicePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  practicePillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  practiceStage: {
    gap: 16,
  },
  practiceHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  practiceCounter: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  practiceMastery: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  editorialFlashcard: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 26,
    minHeight: 250,
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  fcSideTag: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  fcSerifText: {
    fontSize: 18.5,
    lineHeight: 28,
    textAlign: 'center',
    fontWeight: '600',
  },
  fcExampleRule: {
    borderLeftWidth: 2,
    paddingLeft: 12,
    alignSelf: 'stretch',
  },
  fcExampleText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  fcHint: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  quizHeadingSerif: {
    fontSize: 18.5,
    lineHeight: 27,
    fontWeight: '700',
    marginBottom: 4,
  },
  quizOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  quizOptionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  scoreHeroNum: {
    fontSize: 42,
    fontWeight: '700',
  },
  tocDrawerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    zIndex: 35,
  },
  tocDrawer: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 14,
  },
  tocItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  tocNum: {
    fontSize: 14,
    fontWeight: '700',
    width: 20,
  },
  tocTitle: {
    flex: 1,
    fontSize: 13.5,
  },
  bottomFadeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 98,
    zIndex: 15,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    zIndex: 25,
  },
  pagePill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  pagePillText: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
