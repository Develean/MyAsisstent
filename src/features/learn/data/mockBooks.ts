import { BASIC_KNOWLEDGE_BOOKS } from './books/basicKnowledgeBooks';
import { LIFE_SKILL_BOOKS } from './books/lifeSkillBooks';
import { MATH_BOOKS } from './books/mathBooks';
import { INFORMATIKA_BOOKS } from './books/informatikaBooks';
import { BAHASA_BOOKS } from './books/bahasaBooks';
import { BASIC_KNOWLEDGE_ENRICHMENT } from './enrichments/basicKnowledgeEnrichment';
import { LIFE_SKILL_ENRICHMENT } from './enrichments/lifeSkillEnrichment';
import { MATH_ENRICHMENT } from './enrichments/mathEnrichment';
import { INFORMATIKA_ENRICHMENT } from './enrichments/informatikaEnrichment';
import { BAHASA_ENRICHMENT } from './enrichments/bahasaEnrichment';
import type {
  BookChapter,
  BookFlashcard,
  BookQuizQuestion,
  ChapterCitation,
  ChapterEnrichment,
  LearnCategoryId,
  LearnCategoryMeta,
  MicroBook,
} from './types';

export type {
  BookChapter,
  BookFlashcard,
  BookQuizQuestion,
  ChapterCitation,
  ChapterEnrichment,
  LearnCategoryId,
  LearnCategoryMeta,
  MicroBook,
};

export const LEARN_CATEGORIES: LearnCategoryMeta[] = [
  {
    id: 'basic_knowledge',
    label: 'Basic Knowledge',
    shortLabel: 'Basic',
    cardBgLight: '#DDD3EC',
    cardBgDark: '#26203A',
    accent: '#7C3AED',
    accentSoftLight: '#F3EEFC',
    accentSoftDark: '#332852',
    inkOutlineLight: 'rgba(14, 27, 51, 0.52)',
    inkOutlineDark: 'rgba(216, 198, 255, 0.34)',
  },
  {
    id: 'life_skill',
    label: 'Life Skill',
    shortLabel: 'Life Skill',
    cardBgLight: '#F9D1CC',
    cardBgDark: '#382024',
    accent: '#E11D48',
    accentSoftLight: '#FFF0EE',
    accentSoftDark: '#4D272E',
    inkOutlineLight: 'rgba(14, 27, 51, 0.52)',
    inkOutlineDark: 'rgba(255, 198, 192, 0.34)',
  },
  {
    id: 'math',
    label: 'Math',
    shortLabel: 'Math',
    cardBgLight: '#D0DFF4',
    cardBgDark: '#1B2B44',
    accent: '#2563EB',
    accentSoftLight: '#EDF4FF',
    accentSoftDark: '#243C61',
    inkOutlineLight: 'rgba(14, 27, 51, 0.52)',
    inkOutlineDark: 'rgba(179, 212, 255, 0.34)',
  },
  {
    id: 'informatika',
    label: 'Informatika',
    shortLabel: 'Informatika',
    cardBgLight: '#F6E1A4',
    cardBgDark: '#342B16',
    accent: '#D97706',
    accentSoftLight: '#FEF8E6',
    accentSoftDark: '#4A3C1C',
    inkOutlineLight: 'rgba(14, 27, 51, 0.52)',
    inkOutlineDark: 'rgba(253, 224, 146, 0.34)',
  },
  {
    id: 'bahasa',
    label: 'Bahasa',
    shortLabel: 'Bahasa',
    cardBgLight: '#C5F0C8',
    cardBgDark: '#1A3222',
    accent: '#059669',
    accentSoftLight: '#ECFAEE',
    accentSoftDark: '#23472F',
    inkOutlineLight: 'rgba(14, 27, 51, 0.52)',
    inkOutlineDark: 'rgba(176, 244, 184, 0.34)',
  },
];

export const CATEGORY_MAP: Record<LearnCategoryId, LearnCategoryMeta> = LEARN_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LearnCategoryId, LearnCategoryMeta>
);

const CATEGORY_BUCKETS: MicroBook[][] = [
  BASIC_KNOWLEDGE_BOOKS,
  LIFE_SKILL_BOOKS,
  MATH_BOOKS,
  INFORMATIKA_BOOKS,
  BAHASA_BOOKS,
];

const ALL_CHAPTER_ENRICHMENTS: Record<string, ChapterEnrichment[]> = {
  ...BASIC_KNOWLEDGE_ENRICHMENT,
  ...LIFE_SKILL_ENRICHMENT,
  ...MATH_ENRICHMENT,
  ...INFORMATIKA_ENRICHMENT,
  ...BAHASA_ENRICHMENT,
};

function hydrateBookChapters(book: MicroBook): MicroBook {
  const enrichments = ALL_CHAPTER_ENRICHMENTS[book.id];
  if (!enrichments) return book;
  const chapters = book.chapters.map((chapter, idx) => {
    const extra = enrichments[idx];
    if (!extra) return chapter;
    return {
      ...chapter,
      paragraphs: [
        extra.introParagraph,
        ...chapter.paragraphs,
        ...extra.deepeningParagraphs,
      ],
      citation: chapter.citation ?? extra.citation,
    };
  });

  const totalWords = chapters.reduce(
    (sum, ch) =>
      sum +
      ch.paragraphs.reduce((pSum, p) => pSum + p.trim().split(/\s+/).length, 0),
    0
  );
  const estimatedMinutes = Math.max(book.readMinutes, Math.round(totalWords / 200));

  return {
    ...book,
    readMinutes: estimatedMinutes,
    chapters,
  };
}

function interleaveBookBuckets(buckets: MicroBook[][]): MicroBook[] {
  const maxLen = Math.max(...buckets.map((b) => b.length), 0);
  const combined: MicroBook[] = [];
  for (let i = 0; i < maxLen; i += 1) {
    for (const bucket of buckets) {
      if (bucket[i]) combined.push(hydrateBookChapters(bucket[i]));
    }
  }
  return combined;
}

/**
 * Full curated catalog of 25 micro-books (5 per category across Basic Knowledge,
 * Life Skill, Math, Informatika, and Bahasa), interleaved round-robin so the
 * default "Semua" pastel discovery grid alternates colors harmoniously.
 */
export const MOCK_MICRO_BOOKS: MicroBook[] = interleaveBookBuckets(CATEGORY_BUCKETS);

export function filterMicroBooks(
  books: MicroBook[],
  category: LearnCategoryId | 'all',
  query: string
): MicroBook[] {
  const q = query.trim().toLowerCase();
  return books.filter((book) => {
    if (category !== 'all' && book.category !== category) return false;
    if (!q) return true;
    const catMeta = CATEGORY_MAP[book.category];
    return (
      book.title.toLowerCase().includes(q) ||
      book.subtitle.toLowerCase().includes(q) ||
      catMeta.label.toLowerCase().includes(q) ||
      book.chapters.some((ch) => ch.title.toLowerCase().includes(q))
    );
  });
}
