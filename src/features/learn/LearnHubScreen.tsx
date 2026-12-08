import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  FlatList,
  ListRenderItem,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BookOpen,
  ChevronDown,
  Clock,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { useAppTheme } from '../../shared/theme/appTheme';
import { useScreenLayoutMetrics } from '../../shared/utils/layoutMetrics';
import { useReducedMotion } from '../mascot/moments/useReducedMotion';
import { triggerHaptic } from '../../shared/utils/haptics';
import { FocusScreen, FocusSyncedBook } from '../focus/FocusScreen';
import { syncFromBackground, tick } from '../focus/focusSlice';
import {
  filterMicroBooks,
  LEARN_CATEGORIES,
  LearnCategoryId,
  MicroBook,
  MOCK_MICRO_BOOKS,
} from './data/mockBooks';
import {
  BookProgressMap,
  BookReadingStatus,
  countBooksByStatus,
  filterBooksByStatus,
  getBookLastChapterIdx,
  getBookReadingStatus,
  loadBookProgressMap,
  recordBookCompleted,
  recordChapterProgress,
  saveBookProgressMap,
} from './services/bookProgress';
import { BookDiscoveryCard } from './components/BookDiscoveryCard';
import { BookReaderModal } from './components/BookReaderModal';

export type LearnHubSection = 'pustaka' | 'fokus';

interface LearnHubScreenProps {
  route?: {
    params?: {
      section?: LearnHubSection;
      searchQuery?: string;
      category?: LearnCategoryId | 'all';
      bookId?: string;
      nonce?: number;
    };
  };
}

/**
 * Combined "Belajar" tab replacing the standalone Fokus slot on the bottom bar:
 * - Default view: Tactile pastel editorial 2-column micro-book discovery shelf
 *   covering Basic Knowledge, Life Skill, Math, Informatika, and Bahasa (with interactive
 *   reader, flashcard deck, and mini-quiz sheet).
 * - Integrated top switch: one-tap access to the full FocusScreen timer (plus auto-switch
 *   whenever a Focus shortcut or voice command navigates here with `section: 'fokus'`).
 */
export const LearnHubScreen: React.FC<LearnHubScreenProps> = ({ route }) => {
  const dispatch = useAppDispatch();
  const theme = useAppTheme();
  const layout = useScreenLayoutMetrics();
  const reducedMotion = useReducedMotion();
  const focus = useAppSelector((state) => state.focus);

  const [section, setSection] = useState<LearnHubSection>(
    route?.params?.section === 'fokus' ? 'fokus' : 'pustaka'
  );
  const [selectedCategory, setSelectedCategory] = useState<LearnCategoryId | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<BookReadingStatus | 'all'>('all');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [isFilterMounted, setIsFilterMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBook, setActiveBook] = useState<MicroBook | null>(null);
  const [progressMap, setProgressMap] = useState<BookProgressMap>({});

  const filterAnim = useRef(new Animated.Value(0)).current;
  const isFilterMountedRef = useRef(false);

  useEffect(() => {
    filterAnim.stopAnimation();
    if (showFilterPanel) {
      isFilterMountedRef.current = true;
      setIsFilterMounted(true);
      if (reducedMotion) {
        filterAnim.setValue(1);
        return;
      }
      Animated.spring(filterAnim, {
        toValue: 1,
        stiffness: 290,
        damping: 24,
        mass: 0.85,
        useNativeDriver: true,
      }).start();
    } else if (isFilterMountedRef.current) {
      if (reducedMotion) {
        filterAnim.setValue(0);
        isFilterMountedRef.current = false;
        setIsFilterMounted(false);
        return;
      }
      Animated.timing(filterAnim, {
        toValue: 0,
        duration: 165,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          isFilterMountedRef.current = false;
          setIsFilterMounted(false);
        }
      });
    }
  }, [showFilterPanel, reducedMotion, filterAnim]);

  useEffect(() => {
    let mounted = true;
    loadBookProgressMap().then((loaded) => {
      if (mounted) setProgressMap(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const params = route?.params;
    if (!params) return;
    if (params.section) {
      setSection(params.section);
    }
    if (params.category !== undefined) {
      setSelectedCategory(params.category);
      setSelectedStatus('all');
    }
    if (params.searchQuery !== undefined) {
      setSearchQuery(params.searchQuery);
    }
    if (params.bookId) {
      const targetBook = MOCK_MICRO_BOOKS.find((b) => b.id === params.bookId) || null;
      if (targetBook) {
        setSection('pustaka');
        setActiveBook(targetBook);
      }
    }
  }, [
    route?.params?.section,
    route?.params?.category,
    route?.params?.searchQuery,
    route?.params?.bookId,
    route?.params?.nonce,
  ]);

  // Keep the Focus wall-clock timer ticking live even while browsing Pustaka or reading a micro-book
  useEffect(() => {
    if (section === 'fokus' || !focus.isRunning) return;
    const interval = setInterval(() => {
      dispatch(tick());
    }, 1000);
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        dispatch(syncFromBackground());
      }
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [section, focus.isRunning, dispatch]);

  const handleChapterRead = (bookId: string, chapterIdx: number) => {
    setProgressMap((prev) => {
      const next = recordChapterProgress(prev, bookId, chapterIdx);
      saveBookProgressMap(next);
      return next;
    });
  };

  const handleBookCompleted = (bookId: string, totalChapters: number) => {
    setProgressMap((prev) => {
      const next = recordBookCompleted(prev, bookId, totalChapters);
      saveBookProgressMap(next);
      return next;
    });
  };

  const categoryFilteredBooks = useMemo(
    () => filterMicroBooks(MOCK_MICRO_BOOKS, selectedCategory, searchQuery),
    [selectedCategory, searchQuery]
  );

  const statusCounts = useMemo(
    () => countBooksByStatus(categoryFilteredBooks, progressMap),
    [categoryFilteredBooks, progressMap]
  );

  const filteredBooks = useMemo(
    () => filterBooksByStatus(categoryFilteredBooks, progressMap, selectedStatus),
    [categoryFilteredBooks, progressMap, selectedStatus]
  );

  const keyExtractor = useCallback((book: MicroBook) => book.id, []);

  const renderBookItem = useCallback<ListRenderItem<MicroBook>>(
    ({ item, index }) => {
      const status = getBookReadingStatus(progressMap, item.id);
      const readCount =
        status === 'reading'
          ? (progressMap[item.id]?.lastChapterIdx ?? 0) + 1
          : status === 'completed'
            ? item.chapters.length
            : 0;

      return (
        <View
          style={[
            styles.gridItemCell,
            index % 2 === 0 ? styles.gridItemLeft : styles.gridItemRight,
          ]}
        >
          <BookDiscoveryCard
            book={item}
            index={index}
            readingStatus={status}
            readChaptersCount={readCount}
            onPress={setActiveBook}
          />
        </View>
      );
    },
    [progressMap]
  );

  const focusMinutes = Math.floor(focus.remainingSeconds / 60);
  const focusSeconds = focus.remainingSeconds % 60;
  const focusClockBadge = `${focusMinutes.toString().padStart(2, '0')}:${focusSeconds
    .toString()
    .padStart(2, '0')}`;

  const allReadingCounts = useMemo(
    () => countBooksByStatus(MOCK_MICRO_BOOKS, progressMap),
    [progressMap]
  );

  // Pick the most relevant micro-book to surface inside Fokus (most recently read -> first unread -> first book)
  const companionBook = useMemo<FocusSyncedBook | null>(() => {
    const readingEntries = MOCK_MICRO_BOOKS.map((book) => ({
      book,
      status: getBookReadingStatus(progressMap, book.id),
      updatedAtMs: Date.parse(progressMap[book.id]?.updatedAt ?? '') || 0,
      lastChapterIdx: progressMap[book.id]?.lastChapterIdx ?? 0,
    }));

    const inProgress = readingEntries
      .filter((item) => item.status === 'reading')
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];

    const chosen =
      inProgress ??
      readingEntries.find((item) => item.status === 'unread') ??
      readingEntries[0];

    if (!chosen) return null;
    const readChaptersCount =
      chosen.status === 'reading'
        ? chosen.lastChapterIdx + 1
        : chosen.status === 'completed'
          ? chosen.book.chapters.length
          : 0;
    return {
      book: chosen.book,
      status: chosen.status,
      readChaptersCount,
    };
  }, [progressMap]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) + (selectedStatus !== 'all' ? 1 : 0);

  const filterChevronRotate = filterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const filterPanelTranslateY = filterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 0],
  });
  const filterPanelScale = filterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });

  const { s, fs } = layout;
  const topPadding = layout.getHeaderTopPadding(10);

  const renderSectionSwitcher = () => (
    <View
      style={[
        styles.modeTrack,
        {
          backgroundColor: theme.surfaceSoft,
          borderRadius: s(13),
          padding: fs(3.5),
          gap: s(3),
        },
      ]}
    >
      <TouchableOpacity
        onPress={() => {
          triggerHaptic('selection');
          setSection('pustaka');
        }}
        style={[
          styles.modeBtn,
          {
            gap: s(5),
            paddingHorizontal: s(11),
            paddingVertical: s(7),
            borderRadius: s(10),
          },
          section === 'pustaka' && { backgroundColor: theme.surface },
        ]}
        activeOpacity={0.85}
        accessibilityRole="tab"
        accessibilityState={{ selected: section === 'pustaka' }}
      >
        <BookOpen
          size={fs(13.5)}
          color={section === 'pustaka' ? theme.accent : theme.textSub}
          strokeWidth={2.2}
        />
        <Text
          style={[
            styles.modeBtnText,
            {
              color: section === 'pustaka' ? theme.text : theme.textSub,
              fontSize: fs(12),
            },
          ]}
        >
          Pustaka
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          triggerHaptic('selection');
          setSection('fokus');
        }}
        style={[
          styles.modeBtn,
          {
            gap: s(5),
            paddingHorizontal: s(11),
            paddingVertical: s(7),
            borderRadius: s(10),
          },
          section === 'fokus' && { backgroundColor: theme.surface },
        ]}
        activeOpacity={0.85}
        accessibilityRole="tab"
        accessibilityState={{ selected: section === 'fokus' }}
      >
        {focus.isRunning ? (
          <View
            style={[
              styles.liveDot,
              { width: fs(7.5), height: fs(7.5), borderRadius: fs(4) },
            ]}
          />
        ) : (
          <Clock
            size={fs(13.5)}
            color={section === 'fokus' ? theme.accent : theme.textSub}
            strokeWidth={2.2}
          />
        )}
        <Text
          style={[
            styles.modeBtnText,
            {
              color: section === 'fokus' ? theme.text : theme.textSub,
              fontSize: fs(12),
            },
          ]}
        >
          {focus.isRunning ? focusClockBadge : 'Fokus'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderMasthead = () => (
    <View style={[styles.mastheadRow, { gap: s(12) }]}>
      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.mastheadTitle,
            { color: theme.text, fontSize: fs(28), lineHeight: s(33) },
          ]}
        >
          Belajar
        </Text>
        <Text
          style={[
            styles.mastheadSub,
            { color: theme.textSub, fontSize: fs(13), marginTop: s(2) },
          ]}
        >
          {section === 'fokus'
            ? 'Timer fokus, tugas & bacaan aktif'
            : 'Buku singkat, kuis & flashcard'}
        </Text>
      </View>
      {renderSectionSwitcher()}
    </View>
  );

  const pustakaHeader = (
    <View style={[styles.listHeader, { gap: s(16), marginBottom: s(18) }]}>
      {/* 1. Editorial Masthead + Pustaka/Fokus Integrated Switcher */}
      {renderMasthead()}

      {/* 2. Soft Rounded Search Input (Discover Reference Style) */}
      <View
        style={[
          styles.searchBar,
          {
            gap: s(10),
            paddingHorizontal: s(14),
            height: s(46),
            borderRadius: s(14),
            backgroundColor: theme.dark ? theme.surface : '#EEF2F7',
            borderColor: theme.dark ? theme.border : 'rgba(14,27,51,0.04)',
          },
        ]}
      >
        <Search size={s(18)} color={theme.textMuted} strokeWidth={2} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari buku, topik, atau materi..."
          placeholderTextColor={theme.textMuted}
          style={[styles.searchInput, { color: theme.text, fontSize: fs(14) }]}
          returnKeyType="search"
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Hapus pencarian"
          >
            <X size={s(16)} color={theme.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 3. Minimalist 2-Button Filter Row ("Filter" dropdown + "Semua") */}
      <View style={[styles.unifiedFilterBlock, { gap: s(10) }]}>
        <View style={[styles.minimalFilterRow, { gap: s(8) }]}>
          <TouchableOpacity
            onPress={() => {
              triggerHaptic('selection');
              setShowFilterPanel((v) => !v);
            }}
            style={[
              styles.filterChip,
              {
                gap: s(6),
                paddingHorizontal: s(13),
                paddingVertical: s(8),
                backgroundColor:
                  showFilterPanel || activeFilterCount > 0 ? theme.accent : theme.surface,
                borderColor:
                  showFilterPanel || activeFilterCount > 0 ? theme.accent : theme.borderStrong,
              },
            ]}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Buka menu filter kategori dan status baca"
            accessibilityState={{ expanded: showFilterPanel }}
          >
            <SlidersHorizontal
              size={s(13)}
              color={showFilterPanel || activeFilterCount > 0 ? '#FFFFFF' : theme.textSub}
              strokeWidth={2.2}
            />
            <Text
              style={[
                styles.filterChipText,
                {
                  fontSize: fs(12.5),
                  color: showFilterPanel || activeFilterCount > 0 ? '#FFFFFF' : theme.textSub,
                },
              ]}
            >
              {activeFilterCount > 0 ? `Filter (${activeFilterCount})` : 'Filter'}
            </Text>
            <Animated.View style={{ transform: [{ rotate: filterChevronRotate }] }}>
              <ChevronDown
                size={fs(13.5)}
                color={showFilterPanel || activeFilterCount > 0 ? '#FFFFFF' : theme.textSub}
                strokeWidth={2.3}
              />
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              triggerHaptic('selection');
              setSelectedCategory('all');
              setSelectedStatus('all');
              setShowFilterPanel(false);
            }}
            style={[
              styles.filterChip,
              {
                gap: s(6),
                paddingHorizontal: s(13),
                paddingVertical: s(8),
                backgroundColor:
                  activeFilterCount === 0 ? theme.text : theme.surface,
                borderColor:
                  activeFilterCount === 0 ? theme.text : theme.borderStrong,
              },
            ]}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.filterChipText,
                {
                  fontSize: fs(12.5),
                  color:
                    activeFilterCount === 0
                      ? theme.dark
                        ? '#0D1628'
                        : '#FFFFFF'
                      : theme.textSub,
                },
              ]}
            >
              Semua ({MOCK_MICRO_BOOKS.length})
            </Text>
          </TouchableOpacity>
        </View>

        {isFilterMounted ? (
          <Animated.View
            style={[
              styles.filterPanel,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
                opacity: filterAnim,
                transform: [
                  { translateY: filterPanelTranslateY },
                  { scale: filterPanelScale },
                ],
              },
            ]}
          >
            <View style={styles.filterPanelHeader}>
              <Text style={[styles.filterPanelTitle, { color: theme.text }]}>
                Filter Pustaka
              </Text>
              {activeFilterCount > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedCategory('all');
                    setSelectedStatus('all');
                  }}
                >
                  <Text style={[styles.filterResetLink, { color: theme.accent }]}>
                    Reset
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={[styles.filterGroupLabel, { color: theme.textMuted }]}>
              STATUS BACA
            </Text>
            <View style={styles.filterWrapRow}>
              {(
                [
                  { id: 'all', label: 'Semua', count: categoryFilteredBooks.length, dot: null },
                  { id: 'reading', label: 'Sedang dibaca', count: statusCounts.reading, dot: '#2563EB' },
                  { id: 'unread', label: 'Belum dibaca', count: statusCounts.unread, dot: '#94A3B8' },
                  { id: 'completed', label: 'Selesai', count: statusCounts.completed, dot: '#22C55E' },
                ] as const
              ).map((st) => {
                const active = selectedStatus === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedStatus(st.id);
                    }}
                    style={[
                      styles.panelChip,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.canvas,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}
                    activeOpacity={0.85}
                  >
                    {st.dot ? (
                      <View style={[styles.statusChipDot, { backgroundColor: st.dot }]} />
                    ) : null}
                    <Text
                      style={[
                        styles.panelChipText,
                        { color: active ? theme.accentSoftText : theme.textSub },
                      ]}
                    >
                      {st.label} ({st.count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.filterGroupLabel, { color: theme.textMuted, marginTop: 10 }]}>
              KATEGORI MATERI
            </Text>
            <View style={styles.filterWrapRow}>
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedCategory('all');
                }}
                style={[
                  styles.panelChip,
                  {
                    backgroundColor: selectedCategory === 'all' ? theme.text : theme.canvas,
                    borderColor: selectedCategory === 'all' ? theme.text : theme.border,
                  },
                ]}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.panelChipText,
                    {
                      color:
                        selectedCategory === 'all'
                          ? theme.dark
                            ? '#0D1628'
                            : '#FFFFFF'
                          : theme.textSub,
                    },
                  ]}
                >
                  Semua
                </Text>
              </TouchableOpacity>

              {LEARN_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedCategory(cat.id);
                    }}
                    style={[
                      styles.panelChip,
                      {
                        backgroundColor: active ? cat.accent : theme.canvas,
                        borderColor: active ? cat.accent : theme.border,
                      },
                    ]}
                    activeOpacity={0.85}
                  >
                    <View
                      style={[
                        styles.statusChipDot,
                        { backgroundColor: active ? '#FFFFFF' : cat.accent },
                      ]}
                    />
                    <Text
                      style={[
                        styles.panelChipText,
                        { color: active ? '#FFFFFF' : theme.textSub },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );

  const pustakaEmpty = (
    <View
      style={[
        styles.emptyState,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.emptyTitle, { color: theme.text }]}>
        Buku belum ditemukan
      </Text>
      <Text style={[styles.emptySub, { color: theme.textSub }]}>
        Coba kata kunci lain atau ubah filter kategori &amp; status baca.
      </Text>
      <TouchableOpacity
        onPress={() => {
          setSearchQuery('');
          setSelectedCategory('all');
          setSelectedStatus('all');
        }}
        style={[styles.resetBtn, { backgroundColor: theme.accent }]}
      >
        <Text style={styles.resetBtnText}>Tampilkan Semua</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]}>
      {section === 'fokus' ? (
        <FocusScreen
          embeddedHeader={renderMasthead()}
          companionBook={companionBook}
          readingStats={{
            completed: allReadingCounts.completed,
            total: MOCK_MICRO_BOOKS.length,
          }}
          onOpenBook={setActiveBook}
          onOpenPustaka={() => setSection('pustaka')}
        />
      ) : (
        <View style={[styles.root, { paddingTop: topPadding }]}>
          {/* Signature 2-Column Offset-Wireframe Pastel Micro-Book Grid (Virtualized FlatList) */}
          <FlatList
            data={filteredBooks}
            numColumns={2}
            keyExtractor={keyExtractor}
            renderItem={renderBookItem}
            extraData={progressMap}
            ListHeaderComponent={pustakaHeader}
            ListEmptyComponent={pustakaEmpty}
            columnWrapperStyle={[
              styles.gridRow,
              { paddingHorizontal: s(3), marginBottom: s(14) },
            ]}
            contentContainerStyle={[
              styles.scrollContent,
              layout.contentFrameStyle,
              {
                paddingTop: s(6),
                paddingHorizontal: layout.horizontalPadding,
                paddingBottom: layout.bottomScrollPadding,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        </View>
      )}

      {/* Interactive Micro-Book Reader + Flashcards + Mini-Quiz Sheet (shared across Pustaka & Fokus) */}
      <BookReaderModal
        book={activeBook}
        initialChapterIdx={
          activeBook
            ? getBookReadingStatus(progressMap, activeBook.id) === 'completed'
              ? 0
              : getBookLastChapterIdx(progressMap, activeBook.id, activeBook.chapters.length)
            : 0
        }
        focusClockBadge={focus.isRunning ? focusClockBadge : undefined}
        onChapterRead={handleChapterRead}
        onBookCompleted={handleBookCompleted}
        onClose={() => setActiveBook(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 6,
  },
  listHeader: {
    gap: 16,
    marginBottom: 18,
  },
  mastheadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  mastheadTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    lineHeight: 33,
    includeFontPadding: false,
  },
  mastheadSub: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
    includeFontPadding: false,
  },
  modeTrack: {
    flexDirection: 'row',
    borderRadius: 13,
    padding: 3.5,
    gap: 3,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    includeFontPadding: false,
  },
  liveDot: {
    width: 7.5,
    height: 7.5,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 0,
  },
  minimalFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  unifiedFilterBlock: {
    gap: 10,
  },
  filterPanel: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  filterPanelTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  filterResetLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  filterGroupLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 7,
  },
  filterWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  panelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5.5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  panelChipText: {
    fontSize: 12,
    fontWeight: '700',
    includeFontPadding: false,
  },
  statusChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  gridRow: {
    paddingHorizontal: 3,
    marginBottom: 14,
  },
  gridItemCell: {
    flex: 1,
    maxWidth: '50%',
  },
  gridItemLeft: {
    paddingRight: 9,
  },
  gridItemRight: {
    paddingLeft: 9,
  },
  emptyState: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  resetBtn: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  resetBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});

