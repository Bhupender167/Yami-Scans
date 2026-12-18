import { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, ExternalLink, Layers, Search, X } from 'lucide-react';
import { api, proxyImage } from '../api';
import type { IComicCard, IComicDetail } from '../types';

const CATEGORIES = [
  { id: 'latest', label: 'Latest' },
  { id: 'dc', label: 'DC Comics' },
  { id: 'marvel', label: 'Marvel' },
  { id: 'image', label: 'Image' },
  { id: 'dark-horse', label: 'Dark Horse' },
  { id: 'idw', label: 'IDW' },
  { id: 'boom', label: 'Boom! Studios' },
  { id: 'vertigo', label: 'Vertigo' },
  { id: '2000ad', label: '2000 AD' },
  { id: 'archie', label: 'Archie' },
  { id: 'valiant', label: 'Valiant' },
  { id: 'dynamite', label: 'Dynamite' },
  { id: 'europe', label: 'Europe Comics' },
];

export function ComicsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || 'latest';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [input, setInput] = useState(q);
  const [results, setResults] = useState<IComicCard[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState<IComicCard | null>(null);
  const [detail, setDetail] = useState<IComicDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    setInput(q);
    setLoading(true);
    setError('');
    api
      .getComics(category, page, q)
      .then((res) => {
        setResults((res.results || []).filter((item) => Boolean(item.coverPage)));
        setHasNext(Boolean(res.hasNextPage));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [category, page, q]);

  const openComic = (card: IComicCard) => {
    setSelected(card);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    api
      .getComicDetail(card.url)
      .then((res) => setDetail(res))
      .catch((e) => setDetailError(e.message))
      .finally(() => setDetailLoading(false));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = { category, page: '1' };
    if (input.trim()) next.q = input.trim();
    setSearchParams(next);
  };

  const goPage = (p: number) => {
    const next: Record<string, string> = { category, page: String(p) };
    if (q) next.q = q;
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="container" style={{ paddingTop: 28, paddingBottom: 60 }}>
      <div className="section-header" style={{ flexWrap: 'wrap', gap: 14 }}>
        <h1 className="section-title">
          <Layers size={20} color="#c084fc" />
          {q ? `Comics: "${q}"` : `Western Comics (${CATEGORIES.find((c) => c.id === category)?.label || 'Latest'})`}
        </h1>

        <form onSubmit={onSubmit} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', width: '100%', maxWidth: 400 }}>
          <div className="search-input-wrap" style={{ flex: 1, minWidth: 0 }}>
            <span className="nav-search-icon" aria-hidden="true">
              <Search size={15} strokeWidth={2.2} />
            </span>
            <input
              type="text"
              placeholder="Search Batman, Spider-Man, X-Men..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{ width: '100%', minWidth: 0 }}
              aria-label="Search western comics"
            />
            {input && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setInput('');
                  setSearchParams({ category, page: '1' });
                }}
                aria-label="Clear comic search"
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
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`filter-chip ${!q && category === cat.id ? 'active' : ''}`}
            onClick={() => setSearchParams({ category: cat.id, page: '1' })}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {error && (
        <p style={{ color: '#fca5a5', marginBottom: 16 }}>
          Error loading comics: {error}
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
          No comics found for this category or search.
        </div>
      ) : (
        <div className="cards-grid">
          {results.map((item) => (
            <button
              key={item.url}
              type="button"
              onClick={() => openComic(item)}
              className="manga-card"
              style={{ textAlign: 'left', cursor: 'pointer' }}
            >
              <div className="manga-cover-wrap">
                {item.coverPage ? (
                  <img src={proxyImage(item.coverPage)} alt={item.title} loading="lazy" />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--text-muted)',
                      background: 'linear-gradient(135deg, rgba(139,92,246,0.16), rgba(236,72,153,0.08))',
                    }}
                  >
                    <Layers size={34} />
                  </div>
                )}
                {item.category && <span className="badge-status">{item.category}</span>}
                {item.size && <span className="badge-rating">{item.size}</span>}
              </div>
              <div className="manga-card-body">
                <div className="manga-card-title">{item.title}</div>
                {item.year && <div className="manga-card-sub">Year: {item.year}</div>}
              </div>
            </button>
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

      {/* Comic Detail & Download Modal */}
      {selected && (
        <div
          className="comic-modal-backdrop"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="comic-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="comic-modal-close"
              onClick={() => setSelected(null)}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            <div className="comic-modal-grid">
              {(selected.coverPage || detail?.coverPage) ? (
                <img
                  src={proxyImage(selected.coverPage || detail?.coverPage)}
                  alt={selected.title}
                  className="comic-modal-poster"
                />
              ) : (
                <div
                  className="comic-modal-poster"
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--text-muted)',
                    background: 'rgba(139,92,246,0.12)',
                  }}
                >
                  <Layers size={40} />
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  {selected.category && <span className="genre-tag">{selected.category}</span>}
                  {Object.entries(detail?.information || {}).map(([k, v]) => (
                    <span key={k} className="genre-tag">
                      {k}: {v}
                    </span>
                  ))}
                </div>

                <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.35rem', marginBottom: 12 }}>
                  {detail?.title || selected.title}
                </h2>

                {detailLoading ? (
                  <div className="skeleton" style={{ height: 110, marginBottom: 16 }} />
                ) : detailError ? (
                  <p style={{ color: '#fca5a5', marginBottom: 14 }}>{detailError}</p>
                ) : (
                  <>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 18, maxHeight: 170, overflowY: 'auto' }}>
                      {detail?.description}
                    </p>

                    <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 10 }}>
                      Download & Mirrors ({detail?.downloadLinks.length || 0})
                    </div>
                    <div className="comic-download-grid">
                      {(detail?.downloadLinks || []).map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-sm"
                        >
                          <Download size={14} /> {link.label}
                        </a>
                      ))}
                      <a
                        href={selected.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        <ExternalLink size={14} /> Source Post
                      </a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
