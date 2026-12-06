import { SecureStorageAdapter } from '../../../shared/utils/secureStorage';
import { MicroBook } from '../data/mockBooks';

export type BookReadingStatus = 'unread' | 'reading' | 'completed';

export interface BookProgressEntry {
  status: BookReadingStatus;
  lastChapterIdx: number;
  updatedAt: string;
}

export type BookProgressMap = Record<string, BookProgressEntry>;

const BOOK_PROGRESS_STORAGE_KEY = 'myasisten_learn_book_progress_v1';

export function getBookReadingStatus(
  progressMap: BookProgressMap,
  bookId: string
): BookReadingStatus {
  return progressMap[bookId]?.status ?? 'unread';
}

export function getBookLastChapterIdx(
  progressMap: BookProgressMap,
  bookId: string,
  totalChapters: number
): number {
  const saved = progressMap[bookId]?.lastChapterIdx ?? 0;
  return Math.max(0, Math.min(Math.max(0, totalChapters - 1), saved));
}

export function recordChapterProgress(
  progressMap: BookProgressMap,
  bookId: string,
  chapterIdx: number
): BookProgressMap {
  const prev = progressMap[bookId];
  const nextStatus: BookReadingStatus =
    prev?.status === 'completed' ? 'completed' : 'reading';
  const highestChapter =
    prev?.status === 'reading'
      ? Math.max(prev.lastChapterIdx, chapterIdx)
      : chapterIdx;

  return {
    ...progressMap,
    [bookId]: {
      status: nextStatus,
      lastChapterIdx: Math.max(0, highestChapter),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function recordBookCompleted(
  progressMap: BookProgressMap,
  bookId: string,
  totalChapters: number
): BookProgressMap {
  return {
    ...progressMap,
    [bookId]: {
      status: 'completed',
      lastChapterIdx: Math.max(0, totalChapters - 1),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function filterBooksByStatus(
  books: MicroBook[],
  progressMap: BookProgressMap,
  statusFilter: BookReadingStatus | 'all'
): MicroBook[] {
  if (statusFilter === 'all') return books;
  return books.filter((b) => getBookReadingStatus(progressMap, b.id) === statusFilter);
}

export function countBooksByStatus(
  books: MicroBook[],
  progressMap: BookProgressMap
): Record<BookReadingStatus, number> {
  const counts: Record<BookReadingStatus, number> = {
    unread: 0,
    reading: 0,
    completed: 0,
  };
  for (const b of books) {
    const st = getBookReadingStatus(progressMap, b.id);
    counts[st] += 1;
  }
  return counts;
}

export async function loadBookProgressMap(): Promise<BookProgressMap> {
  try {
    const raw = await SecureStorageAdapter.getItem(BOOK_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as BookProgressMap;
    }
    return {};
  } catch {
    return {};
  }
}

export async function saveBookProgressMap(map: BookProgressMap): Promise<void> {
  try {
    await SecureStorageAdapter.setItem(BOOK_PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal persistence error
  }
}

