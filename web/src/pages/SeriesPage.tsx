import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownUp, Bookmark, BookmarkCheck, BookOpen, CheckCircle2, Clock, Search, X } from 'lucide-react';
import { api, proxyImage } from '../api';
import { getHistory, getReadChapters, isBookmarked, toggleBookmark } from '../storage';
import { formatRelativeTime } from '../utils/time';
import type { IMangaInfo } from '../types';

export function SeriesPage() {
  const { id = '' } = useParams();
  const seriesId = decodeURIComponent(id);

  const [info, setInfo] = useState<IMangaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookmarked, setBookmarked] = useState(false);
  const [chapQuery, setChapQuery] = useState('');
  const [ascending, setAscending] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setBookmarked(isBookmarked(seriesId));
    api
      .getMangaInfo(seriesId)
      .then((res) => setInfo(res))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [seriesId]);

  const readChapters = useMemo(() => new Set(getReadChapters(seriesId)), [seriesId, info]);
  const lastRead = useMemo(
    () => getHistory().find((h) => h.seriesId === seriesId),
    [seriesId, info]
  );

  const chapters = useMemo(() => {
    const list = [...(info?.chapters || [])];
    if (ascending) list.reverse();
    if (!chapQuery.trim()) return list;
    const q = chapQuery.trim().toLowerCase();
    return list.filter((c) => c.title.toLowerCase().includes(q));
  }, [info, ascending, chapQuery]);

  const firstChapter = useMemo(() => {
    const list = info?.chapters || [];
    return list.length > 0 ? list[list.length - 1] : undefined;
  }, [info]);

  const onToggleBookmark = () => {
    if (!info) return;
    const next = toggleBookmark({
      id: seriesId,
      title: info.title,
      image: info.image,
      status: info.status,
    });
    setBookmarked(next);
  };

  if (loading) {
    return (
      <main className="container" style={{ paddingTop: 32 }}>
        <div className="skeleton" style={{ height: 320 }} />
        <div className="skeleton" style={{ height: 240, marginTop: 24 }} />
      </main>
    );
  }

  if (error || !info) {
    return (
      <main className="container" style={{ paddingTop: 48, textAlign: 'center' }}>
        <h2 style={{ marginBottom: 12 }}>Could not load series</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{error || 'Not found'}</p>
        <Link to="/" className="btn btn-primary">
          Back Home
        </Link>
      </main>
    );
  }

  const startTarget = lastRead?.chapterId || firstChapter?.id;

  const updatedLabel = formatRelativeTime(info.updatedOn || info.chapters?.[0]?.releaseDate);

  return (
    <main>
      <section className="series-banner">
        <div
          className="series-banner-bg"
          style={{ backgroundImage: `url(${proxyImage(info.image)})` }}
        />
        <div className="container series-header">
          <img src={proxyImage(info.image)} alt={info.title} className="series-poster" />
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {info.status && <span className="genre-tag">{info.status}</span>}
              {info.rating && <span className="genre-tag">★ {info.rating}</span>}
              {updatedLabel && (
                <span
                  className="genre-tag"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#e9d5ff' }}
                >
                  <Clock size={12} /> Updated {updatedLabel}
                </span>
              )}
              {info.source && (
                <span className="genre-tag" style={{ color: '#c084fc' }}>
                  Source: {info.source}
                </span>
              )}
            </div>

            <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: '2rem', marginBottom: 12 }}>
              {info.title}
            </h1>

            <p style={{ color: 'var(--text-muted)', maxWidth: 760, marginBottom: 16 }}>
              {info.description || 'No synopsis available.'}
            </p>

            {(info.authors?.length || info.artist) && (
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 14 }}>
                {info.authors?.length ? <span>Author: {info.authors.join(', ')} </span> : null}
                {info.artist ? <span>• Artist: {info.artist}</span> : null}
              </div>
            )}

            {info.genres && info.genres.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
                {info.genres.map((g) => (
                  <span key={g} className="genre-tag">
                    {g}
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {startTarget && (
                <Link
                  to={`/read/${encodeURIComponent(seriesId)}?chapter=${encodeURIComponent(
                    startTarget
                  )}`}
                  className="btn btn-primary"
                >
                  <BookOpen size={17} />
                  {lastRead ? `Continue (${lastRead.chapterTitle})` : 'Read First Chapter'}
                </Link>
              )}

              <button className="btn btn-secondary" onClick={onToggleBookmark}>
                {bookmarked ? <BookmarkCheck size={17} color="#c084fc" /> : <Bookmark size={17} />}
                {bookmarked ? 'Bookmarked' : 'Add to Library'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="container">
        <div className="chapter-list-box">
          <div className="section-header" style={{ flexWrap: 'wrap', gap: 12 }}>
            <h2 className="section-title">
              Chapters ({info.chapters?.length || 0})
            </h2>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
              <div className="search-input-wrap" style={{ flex: '1 1 160px', maxWidth: 240 }}>
                <span className="nav-search-icon" aria-hidden="true">
                  <Search size={15} strokeWidth={2.2} />
                </span>
                <input
                  type="text"
                  placeholder="Find chapter..."
                  value={chapQuery}
                  onChange={(e) => setChapQuery(e.target.value)}
                  style={{ width: '100%', paddingTop: 7, paddingBottom: 7 }}
                  aria-label="Find chapter"
                />
                {chapQuery && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setChapQuery('')}
                    aria-label="Clear chapter filter"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setAscending((v) => !v)}
              >
                <ArrowDownUp size={14} /> {ascending ? 'Oldest' : 'Newest'}
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 10,
              maxHeight: 540,
              overflowY: 'auto',
              paddingRight: 4,
            }}
          >
            {chapters.map((ch) => {
              const isRead = readChapters.has(ch.id);
              return (
                <Link
                  key={ch.id}
                  to={`/read/${encodeURIComponent(seriesId)}?chapter=${encodeURIComponent(ch.id)}`}
                  className={`chapter-row ${isRead ? 'read' : ''}`}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '0.9rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {ch.title}
                    </div>
                    {ch.releaseDate && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatRelativeTime(ch.releaseDate)}
                      </div>
                    )}
                  </div>
                  {isRead && <CheckCircle2 size={16} color="#22c55e" />}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
