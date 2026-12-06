import { describe, it, expect } from 'bun:test';
import { MOCK_MICRO_BOOKS } from '../data/mockBooks';
import {
  BookProgressMap,
  countBooksByStatus,
  filterBooksByStatus,
  getBookLastChapterIdx,
  getBookReadingStatus,
  recordBookCompleted,
  recordChapterProgress,
} from '../services/bookProgress';

describe('Book Reading Status Progress', () => {
  it('defaults books to unread, tracks reading chapters, and preserves completed status', () => {
    const book = MOCK_MICRO_BOOKS[0];
    let map: BookProgressMap = {};

    expect(getBookReadingStatus(map, book.id)).toBe('unread');
    expect(getBookLastChapterIdx(map, book.id, book.chapters.length)).toBe(0);

    // Opening chapter 0 -> transitions to reading
    map = recordChapterProgress(map, book.id, 0);
    expect(getBookReadingStatus(map, book.id)).toBe('reading');

    // Advancing to chapter 2
    map = recordChapterProgress(map, book.id, 2);
    expect(getBookLastChapterIdx(map, book.id, book.chapters.length)).toBe(2);

    // Finishing the book -> completed
    map = recordBookCompleted(map, book.id, book.chapters.length);
    expect(getBookReadingStatus(map, book.id)).toBe('completed');

    // Re-reading chapter 0 does not downgrade completed back to reading
    map = recordChapterProgress(map, book.id, 0);
    expect(getBookReadingStatus(map, book.id)).toBe('completed');
  });

  it('counts and filters books accurately across unread, reading, and completed', () => {
    let map: BookProgressMap = {};
    map = recordChapterProgress(map, MOCK_MICRO_BOOKS[0].id, 1);
    map = recordBookCompleted(map, MOCK_MICRO_BOOKS[1].id, MOCK_MICRO_BOOKS[1].chapters.length);

    const counts = countBooksByStatus(MOCK_MICRO_BOOKS, map);
    expect(counts.reading).toBe(1);
    expect(counts.completed).toBe(1);
    expect(counts.unread).toBe(MOCK_MICRO_BOOKS.length - 2);

    expect(filterBooksByStatus(MOCK_MICRO_BOOKS, map, 'reading').map((b) => b.id)).toEqual([
      MOCK_MICRO_BOOKS[0].id,
    ]);
    expect(filterBooksByStatus(MOCK_MICRO_BOOKS, map, 'completed').map((b) => b.id)).toEqual([
      MOCK_MICRO_BOOKS[1].id,
    ]);
  });
});

