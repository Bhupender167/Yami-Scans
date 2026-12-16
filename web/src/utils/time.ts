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
