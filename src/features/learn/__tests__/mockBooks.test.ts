import { describe, it, expect } from 'bun:test';
import {
  LEARN_CATEGORIES,
  MOCK_MICRO_BOOKS,
  filterMicroBooks,
} from '../data/mockBooks';

describe('Learn Micro-Book Catalog', () => {
  it('contains 25 curated micro-books (5 per category) with 4 chapters, 4 flashcards, 4 quizzes, and verified sources', () => {
    const expectedIds = ['basic_knowledge', 'life_skill', 'math', 'informatika', 'bahasa'];
    expect(LEARN_CATEGORIES.map((c) => c.id)).toEqual(expectedIds);
    expect(MOCK_MICRO_BOOKS.length).toBe(25);

    const seenBookIds = new Set<string>();
    const seenFlashcardIds = new Set<string>();
    const seenQuizIds = new Set<string>();

    for (const catId of expectedIds) {
      const catBooks = MOCK_MICRO_BOOKS.filter((b) => b.category === catId);
      expect(catBooks.length).toBe(5);

      for (const b of catBooks) {
        expect(seenBookIds.has(b.id)).toBe(false);
        seenBookIds.add(b.id);

        expect(b.sources && b.sources.length).toBeGreaterThanOrEqual(2);
        expect(b.chapters.length).toBe(4);
        for (const ch of b.chapters) {
          expect(ch.title.trim().length).toBeGreaterThan(2);
          expect(ch.subheading.trim().length).toBeGreaterThan(2);
          expect(ch.paragraphs.length).toBeGreaterThanOrEqual(6);
          const wordCount = ch.paragraphs.reduce(
            (acc, p) => acc + p.trim().split(/\s+/).length,
            0
          );
          expect(wordCount).toBeGreaterThanOrEqual(280);
          expect(ch.citation?.quote.trim().length).toBeGreaterThan(15);
          expect(ch.citation?.source.trim().length).toBeGreaterThan(5);
          expect(ch.citation?.url?.startsWith('https://')).toBe(true);
          expect(ch.takeaway.trim().length).toBeGreaterThan(5);
        }

        expect(b.flashcards.length).toBe(4);
        for (const fc of b.flashcards) {
          expect(seenFlashcardIds.has(fc.id)).toBe(false);
          seenFlashcardIds.add(fc.id);
          expect(fc.front.trim().length).toBeGreaterThan(2);
          expect(fc.back.trim().length).toBeGreaterThan(2);
        }

        expect(b.quiz.length).toBe(4);
        for (const q of b.quiz) {
          expect(seenQuizIds.has(q.id)).toBe(false);
          seenQuizIds.add(q.id);
          expect(q.options.length).toBe(4);
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(q.options.length);
          expect(q.explanation.trim().length).toBeGreaterThan(5);
        }
      }
    }
  });

  it('preserves core starter book IDs and filters accurately by category and search query', () => {
    const ids = new Set(MOCK_MICRO_BOOKS.map((b) => b.id));
    for (const coreId of [
      'bk-berpikir-kritis',
      'ls-manajemen-waktu',
      'ls-komunikasi-asertif',
      'mt-probabilitas-dasar',
      'if-algoritma-struktur',
      'bh-english-patterns',
    ]) {
      expect(ids.has(coreId)).toBe(true);
    }

    expect(filterMicroBooks(MOCK_MICRO_BOOKS, 'all', '').length).toBe(25);
    expect(filterMicroBooks(MOCK_MICRO_BOOKS, 'math', '').length).toBe(5);
    expect(filterMicroBooks(MOCK_MICRO_BOOKS, 'math', '').every((b) => b.category === 'math')).toBe(
      true
    );

    const algo = filterMicroBooks(MOCK_MICRO_BOOKS, 'all', 'algoritma');
    expect(algo.length).toBe(1);
    expect(algo[0].id).toBe('if-algoritma-struktur');
    expect(algo[0].category).toBe('informatika');

    const eyd = filterMicroBooks(MOCK_MICRO_BOOKS, 'bahasa', 'EYD');
    expect(eyd.length).toBe(1);
    expect(eyd[0].id).toBe('bh-eyd-tata-bahasa');
  });
});
