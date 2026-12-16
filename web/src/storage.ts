import type { BookmarkItem, HistoryItem } from './types';

const BOOKMARKS_KEY = 'asura_bookmarks_v1';
const HISTORY_KEY = 'asura_history_v1';
const READ_CHAPTERS_KEY = 'asura_read_chapters_v1';

export function getBookmarks(): BookmarkItem[] {
  try {
    return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function isBookmarked(id: string): boolean {
  return getBookmarks().some((b) => b.id === id);
}

export function toggleBookmark(item: Omit<BookmarkItem, 'addedAt'>): boolean {
  const list = getBookmarks();
  const exists = list.some((b) => b.id === item.id);
  const next = exists
    ? list.filter((b) => b.id !== item.id)
    : [{ ...item, addedAt: Date.now() }, ...list];
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  return !exists;
}

export function getHistory(): HistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveHistory(entry: Omit<HistoryItem, 'updatedAt'>): void {
  const list = getHistory().filter((h) => h.seriesId !== entry.seriesId);
  const next = [{ ...entry, updatedAt: Date.now() }, ...list].slice(0, 30);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));

  const read = getReadChapters(entry.seriesId);
  if (!read.includes(entry.chapterId)) {
    const all = getAllReadMap();
    all[entry.seriesId] = [...read, entry.chapterId];
    localStorage.setItem(READ_CHAPTERS_KEY, JSON.stringify(all));
  }
}

function getAllReadMap(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(READ_CHAPTERS_KEY) || '{}');
  } catch {
    return {};
  }
}

export function getReadChapters(seriesId: string): string[] {
  return getAllReadMap()[seriesId] || [];
}
