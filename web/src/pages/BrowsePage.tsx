import { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { api } from '../api';
import { MangaCard } from '../components/MangaCard';
import type { IMangaResult } from '../types';

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [input, setInput] = useState(q);
  const [results, setResults] = useState<IMangaResult[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setInput(q);
    setLoading(true);
    setError('');
    const req = q ? api.search(q, page) : api.getSeries(page);
    req
      .then((res) => {
        setResults(res.results || []);
        setHasNext(Boolean(res.hasNextPage));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [q, page]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = { page: '1' };
    if (input.trim()) next.q = input.trim();
    setSearchParams(next);
  };

  const goPage = (p: number) => {
    const next: Record<string, string> = { page: String(p) };
    if (q) next.q = q;
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="container" style={{ paddingTop: 28, paddingBottom: 60 }}>
      <div className="section-header" style={{ flexWrap: 'wrap', gap: 14 }}>
        <h1 className="section-title">
          {q ? `Search Results for "${q}"` : 'Browse All Manhwa & Comics'}
        </h1>

        <form onSubmit={onSubmit} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', width: '100%', maxWidth: 400 }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 0 }}>
            <span className="nav-search-icon" aria-hidden="true">
              <Search size={15} strokeWidth={2.2} />
            </span>
            <input
              type="text"
              placeholder="Filter by title..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{ width: '100%', minWidth: 0 }}
              aria-label="Filter by title"
            />
            {input && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setInput('');
                  setSearchParams({ page: '1' });
                }}
                aria-label="Clear filter"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            <Search size={15} strokeWidth={2.2} /> Search
          </button>
        </form>
      </div>

      <div className="filter-chips">
        {['', 'Solo', 'Leveling', 'Murim', 'Return', 'Necromancer', 'Academy'].map((tag) => (
          <button
            key={tag || 'all'}
            type="button"
            className={`filter-chip ${q.toLowerCase() === tag.toLowerCase() ? 'active' : ''}`}
            onClick={() => {
              setSearchParams(tag ? { q: tag, page: '1' } : { page: '1' });
            }}
          >
            {tag || 'All Series'}
          </button>
        ))}
      </div>

      {error && (
        <p style={{ color: '#fca5a5', marginBottom: 16 }}>
          Error loading series: {error}
        </p>
      )}

      {loading ? (
        <div className="cards-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ aspectRatio: '3/4' }} />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
          No comics found matching your query.
        </div>
      ) : (
        <div className="cards-grid">
          {results.map((item) => (
            <MangaCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 14,
          marginTop: 34,
        }}
      >
        <button
          className="btn btn-secondary btn-sm"
          disabled={page <= 1}
          onClick={() => goPage(page - 1)}
          style={{ opacity: page <= 1 ? 0.4 : 1 }}
        >
          <ChevronLeft size={16} /> Previous
        </button>
        <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Page {page}</span>
        <button
          className="btn btn-secondary btn-sm"
          disabled={!hasNext}
          onClick={() => goPage(page + 1)}
          style={{ opacity: !hasNext ? 0.4 : 1 }}
        >
          Next <ChevronRight size={16} />
        </button>
      </div>
    </main>
  );
}
