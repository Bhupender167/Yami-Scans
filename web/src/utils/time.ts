export function formatRelativeTime(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  // Already relative (e.g., "5 days ago", "3 hours ago")
  if (/\bago\b|just now/i.test(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'yesterday') return '1 day ago';
  if (lower === 'last week') return '7 days ago';
  if (lower === 'last month') return '30 days ago';

  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return trimmed;

  const diffMs = Date.now() - parsed;
  if (diffMs < 0) return trimmed;

  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;

  const days = Math.floor(hours / 24);
  if (days < 365) return `${days} ${days === 1 ? 'day' : 'days'} ago`;

  const years = Math.floor(days / 365);
  return `${years} ${years === 1 ? 'year' : 'years'} ago`;
}

/**
 * Converts a relative or absolute update timestamp into age in milliseconds
 * (smaller = more recently updated).
 */
export function parseUpdateAgeMs(value?: string): number {
  if (!value) return Number.POSITIVE_INFINITY;
  const s = value.trim().toLowerCase();
  if (!s) return Number.POSITIVE_INFINITY;
  if (s === 'just now') return 0;
  if (s === 'yesterday') return 86_400_000;
  if (s === 'last week') return 7 * 86_400_000;
  if (s === 'last month') return 30 * 86_400_000;

  const match = s.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
  if (match) {
    const n = parseInt(match[1], 10);
    const unitMs: Record<string, number> = {
      second: 1000,
      minute: 60_000,
      hour: 3_600_000,
      day: 86_400_000,
      week: 7 * 86_400_000,
      month: 30 * 86_400_000,
      year: 365 * 86_400_000,
    };
    return n * (unitMs[match[2]] || 86_400_000);
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : Math.max(0, Date.now() - parsed);
}

export function sortByLatestUpdate<T>(
  items: T[],
  getReleaseDate: (item: T) => string | undefined,
  newestFirst = true
): T[] {
  return [...items].sort((a, b) => {
    const ageA = parseUpdateAgeMs(getReleaseDate(a));
    const ageB = parseUpdateAgeMs(getReleaseDate(b));
    return newestFirst ? ageA - ageB : ageB - ageA;
  });
}
