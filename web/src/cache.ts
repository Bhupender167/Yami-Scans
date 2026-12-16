interface CacheEntry<T> {
  data: T;
  ts: number;
  ttl: number;
}

const CACHE_PREFIX = 'asura_cache_v2:';

// L1: In-memory RAM cache for 0ms reads during active session
const ramCache = new Map<string, CacheEntry<unknown>>();

export const CACHE_TTL = {
  HOME: 5 * 60 * 1000,       // 5 min
  SEARCH: 10 * 60 * 1000,    // 10 min
  SERIES: 15 * 60 * 1000,    // 15 min
  CHAPTER: 60 * 60 * 1000,   // 60 min
};

export function getCached<T>(key: string): { data: T; isStale: boolean } | null {
  const fullKey = CACHE_PREFIX + key;
  const now = Date.now();

  // 1. Check L1 RAM
  const mem = ramCache.get(fullKey) as CacheEntry<T> | undefined;
  if (mem) {
    return { data: mem.data, isStale: now - mem.ts > mem.ttl };
  }

  // 2. Check L2 localStorage
  try {
    const raw = localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.ts !== 'number') return null;

    // Promote back into L1 RAM
    ramCache.set(fullKey, parsed);
    return { data: parsed.data, isStale: now - parsed.ts > parsed.ttl };
  } catch {
    return null;
  }
}

export function setCached<T>(key: string, data: T, ttl: number): void {
  const fullKey = CACHE_PREFIX + key;
  const entry: CacheEntry<T> = { data, ts: Date.now(), ttl };

  // Write to L1 RAM
  ramCache.set(fullKey, entry);

  // Write to L2 localStorage with LRU-style eviction on quota error
  const serialized = JSON.stringify(entry);
  try {
    localStorage.setItem(fullKey, serialized);
  } catch {
    evictOldestCacheEntries(5);
    try {
      localStorage.setItem(fullKey, serialized);
    } catch {
      // Ignore if still full; L1 RAM still holds the entry
    }
  }
}

function evictOldestCacheEntries(count: number): void {
  const entries: { key: string; ts: number }[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(CACHE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(k) || '{}');
      entries.push({ key: k, ts: parsed.ts || 0 });
    } catch {
      entries.push({ key: k, ts: 0 });
    }
  }
  entries.sort((a, b) => a.ts - b.ts);
  for (const item of entries.slice(0, count)) {
    localStorage.removeItem(item.key);
    ramCache.delete(item.key);
  }
}

export function getCacheStats(): { entries: number; sizeKb: number } {
  let entries = 0;
  let bytes = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(CACHE_PREFIX)) continue;
    entries++;
    bytes += (localStorage.getItem(k)?.length || 0) * 2;
  }
  return { entries, sizeKb: Math.round((bytes / 1024) * 10) / 10 };
}

export function clearApiCache(): void {
  ramCache.clear();
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}
