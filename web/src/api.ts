import { CACHE_TTL, getCached, setCached } from './cache';
import type { IComicDetail, IComicsResponse, IMangaChapterPage, IMangaInfo, ISearchResponse } from './types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

const inflight = new Map<string, Promise<unknown>>();

async function cachedFetch<T>(key: string, url: string, ttl: number): Promise<T> {
  const hit = getCached<T>(key);
  if (hit) {
    // Stale-while-revalidate: return cached immediately and refresh in background
    if (hit.isStale && !inflight.has(key)) {
      const bg = fetchJson<T>(url)
        .then((fresh) => {
          setCached(key, fresh, ttl);
          return fresh;
        })
        .catch(() => hit.data)
        .finally(() => inflight.delete(key));
      inflight.set(key, bg);
    }
    return hit.data;
  }

  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const req = fetchJson<T>(url)
    .then((data) => {
      setCached(key, data, ttl);
      return data;
    })
    .finally(() => inflight.delete(key));

  inflight.set(key, req);
  return req;
}

export function proxyImage(url?: string): string {
  if (!url) return '';
  if (url.startsWith('/api/')) return `${API_BASE}${url}`;
  return `${API_BASE}/api/image?url=${encodeURIComponent(url)}`;
}

export const api = {
  getLatest: (page = 1) =>
    cachedFetch<ISearchResponse>(`latest:${page}`, `/api/latest?page=${page}`, CACHE_TTL.HOME),
  getPopular: () =>
    cachedFetch<ISearchResponse>('popular', '/api/popular', CACHE_TTL.HOME),
  getSeries: (page = 1) =>
    cachedFetch<ISearchResponse>(`series:${page}`, `/api/series?page=${page}`, CACHE_TTL.SEARCH),
  search: (query: string, page = 1) =>
    cachedFetch<ISearchResponse>(
      `search:${query.trim().toLowerCase()}:${page}`,
      `/api/search?query=${encodeURIComponent(query)}&page=${page}`,
      CACHE_TTL.SEARCH
    ),
  getMangaInfo: (id: string) =>
    cachedFetch<IMangaInfo>(`manga:${id}`, `/api/manga/${encodeURIComponent(id)}`, CACHE_TTL.SERIES),
  getChapterPages: (chapterId: string) =>
    cachedFetch<IMangaChapterPage[]>(`chapter:${chapterId}`, `/api/chapter/${chapterId}`, CACHE_TTL.CHAPTER),
  getComics: (category = 'latest', page = 1, query = '') =>
    cachedFetch<IComicsResponse>(
      `comics:${category}:${page}:${query.trim().toLowerCase()}`,
      `/api/comics?category=${encodeURIComponent(category)}&page=${page}${
        query.trim() ? `&query=${encodeURIComponent(query.trim())}` : ''
      }`,
      CACHE_TTL.SEARCH
    ),
  getComicDetail: (url: string) =>
    cachedFetch<IComicDetail>(
      `comic_detail:${url}`,
      `/api/comics/detail?url=${encodeURIComponent(url)}`,
      CACHE_TTL.SERIES
    ),
};
