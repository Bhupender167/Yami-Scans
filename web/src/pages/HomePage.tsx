import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, BookOpen, ChevronLeft, ChevronRight, Clock, Flame, Star } from 'lucide-react';
import { api, proxyImage } from '../api';
import { getHistory } from '../storage';
import { formatRelativeTime, sortByLatestUpdate } from '../utils/time';
import type { HistoryItem, IMangaResult } from '../types';

export function HomePage() {
  const [popular, setPopular] = useState<IMangaResult[]>([]);
  const [latest, setLatest] = useState<IMangaResult[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [heroIdx, setHeroIdx] = useState(0);
  const [newestFirst, setNewestFirst] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setHistory(getHistory());
    Promise.all([api.getPopular(), api.getLatest(1)])
      .then(([popRes, latRes]) => {
        setPopular(popRes.results || []);
        setLatest(latRes.results || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (popular.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIdx((i) => (i + 1) % Math.min(popular.length, 8));
    }, 6000);
    return () => clearInterval(timer);
  }, [popular.length]);

  const featured = popular[heroIdx];
  const sortedLatest = useMemo(
    () => sortByLatestUpdate(latest, (m) => m.chapters?.[0]?.releaseDate, newestFirst),
    [latest, newestFirst]
  );

  return (
    <main className="container">
      {error && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            borderRadius: 10,
            background: 'rgba(239,68,68,0.12)',
            border: '1px solid rgba(239,68,68,0.4)',
          }}
        >
          Failed to load live feed: {error}
        </div>
      )}

      {/* Hero Spotlight */}
      {loading ? (
        <div className="skeleton" style={{ height: 310, marginTop: 22 }} />
      ) : (
        featured && (
          <section className="hero">
            <div
              className="hero-bg"
              style={{ backgroundImage: `url(${proxyImage(featured.image)})` }}
            />
            <div className="hero-overlay" />
            <div className="hero-content">
              <div>
                <div className="hero-tag">
                  <Flame size={13} /> Trending Spotlight #{heroIdx + 1}
                </div>
                <h1 className="hero-title">{featured.title}</h1>
                <div className="hero-meta">
                  {featured.rating && (
                    <span style={{ color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Star size={14} fill="currentColor" /> {featured.rating}
                    </span>
                  )}
                  <span>{featured.status || 'Ongoing'}</span>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Link
                    to={`/series/${encodeURIComponent(featured.id)}`}
                    className="btn btn-primary"
                  >
                    <BookOpen size={16} /> Start Reading
                  </Link>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setHeroIdx((i) => (i - 1 + Math.min(popular.length, 8)) % Math.min(popular.length, 8))
                    }
                    aria-label="Previous spotlight"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setHeroIdx((i) => (i + 1) % Math.min(popular.length, 8))}
                    aria-label="Next spotlight"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
                <div className="hero-dots">
                  {popular.slice(0, 8).map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`hero-dot ${idx === heroIdx ? 'active' : ''}`}
                      onClick={() => setHeroIdx(idx)}
                      aria-label={`Spotlight ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
              <img
                src={proxyImage(featured.image)}
                alt={featured.title}
                className="hero-poster"
              />
            </div>
          </section>
        )
      )}

      {/* Trending Horizontal Rail */}
      {!loading && popular.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div className="section-header">
            <h2 className="section-title">Trending Now</h2>
            <Link to="/browse" className="nav-link">
              Explore All →
            </Link>
          </div>
          <div className="trending-rail">
            {popular.slice(0, 10).map((item, idx) => (
              <Link
                key={item.id}
                to={`/series/${encodeURIComponent(item.id)}`}
                className="trending-chip-card"
              >
                <div className="manga-cover-wrap">
                  <img src={proxyImage(item.image)} alt={item.title} loading="lazy" />
                  {item.rating && (
                    <span className="badge-rating">
                      <Star size={11} fill="currentColor" /> {item.rating}
                    </span>
                  )}
                </div>
                <span className="trending-rank-num">{String(idx + 1).padStart(2, '0')}</span>
                <div style={{ padding: '8px 10px' }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.title}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Continue Reading */}
      {history.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div className="section-header">
            <h2 className="section-title">Continue Reading</h2>
            <Link to="/bookmarks" className="nav-link">
              View All
            </Link>
          </div>
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 6 }}>
            {history.slice(0, 6).map((item) => (
              <Link
                key={item.seriesId}
                to={`/read/${encodeURIComponent(item.seriesId)}?chapter=${encodeURIComponent(
                  item.chapterId
                )}`}
                className="latest-card"
                style={{ minWidth: 240, maxWidth: 290, width: '80vw', flexShrink: 0 }}
              >
                <img
                  src={proxyImage(item.seriesImage)}
                  alt={item.seriesTitle}
                  className="latest-thumb"
                />
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
                  <div className="latest-title">{item.seriesTitle}</div>
                  <span
                    className="chap-pill"
                    style={{
                      background: 'var(--accent)',
                      color: '#fff',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: 'block',
                    }}
                  >
                    Resume: {item.chapterTitle}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Main Content + Popular Sidebar */}
      <div className="home-layout">
        <section>
          <div className="section-header">
            <h2 className="section-title">Latest Updates</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setNewestFirst((v) => !v)}
                title="Sort manhwa by update time"
              >
                <ArrowDownUp size={14} /> {newestFirst ? 'Newest First' : 'Oldest First'}
              </button>
              <Link to="/browse" className="nav-link">
                Browse All →
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="latest-grid">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 140 }} />
              ))}
            </div>
          ) : (
            <div className="latest-grid">
              {sortedLatest.map((item) => (
                <div key={item.id} className="latest-card">
                  <Link to={`/series/${encodeURIComponent(item.id)}`}>
                    <img
                      src={proxyImage(item.image)}
                      alt={item.title}
                      className="latest-thumb"
                      loading="lazy"
                    />
                  </Link>
                  <div style={{ minWidth: 0 }}>
                    <Link
                      to={`/series/${encodeURIComponent(item.id)}`}
                      className="latest-title"
                    >
                      {item.title}
                    </Link>
                    <div className="chap-pills">
                      {(item.chapters || []).slice(0, 3).map((ch) => (
                        <Link
                          key={ch.id}
                          to={`/read/${encodeURIComponent(item.id)}?chapter=${encodeURIComponent(
                            ch.id
                          )}`}
                          className="chap-pill"
                        >
                          <span style={{ fontWeight: 500, color: 'var(--text)' }}>{ch.title}</span>
                          {ch.releaseDate && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.72rem' }}>
                              <Clock size={11} /> {formatRelativeTime(ch.releaseDate)}
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Popular Today Sidebar */}
        <aside className="popular-panel">
          <div className="section-header" style={{ marginBottom: 10 }}>
            <h2 className="section-title" style={{ fontSize: '1.1rem' }}>
              Popular Today
            </h2>
          </div>
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 64, marginBottom: 8 }} />
              ))
            : popular.slice(0, 10).map((item, idx) => (
                <Link
                  key={item.id}
                  to={`/series/${encodeURIComponent(item.id)}`}
                  className="popular-item"
                >
                  <span
                    className={`popular-rank ${
                      idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : ''
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <img
                    src={proxyImage(item.image)}
                    alt={item.title}
                    className="popular-thumb"
                    loading="lazy"
                  />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    {item.rating && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--gold)', marginTop: 2 }}>
                        ★ {item.rating}
                      </div>
                    )}
                  </div>
                </Link>
              ))}
        </aside>
      </div>
    </main>
  );
}
