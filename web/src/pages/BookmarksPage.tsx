import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Database, History, Trash2 } from 'lucide-react';
import { proxyImage } from '../api';
import { clearApiCache, getCacheStats } from '../cache';
import { getBookmarks, getHistory, toggleBookmark } from '../storage';

export function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState(getBookmarks());
  const [cacheStats, setCacheStats] = useState(getCacheStats());
  const history = getHistory();

  const removeBookmark = (id: string, title: string) => {
    toggleBookmark({ id, title });
    setBookmarks(getBookmarks());
  };

  const handleClearCache = () => {
    clearApiCache();
    setCacheStats(getCacheStats());
  };

  return (
    <main className="container" style={{ paddingTop: 28, paddingBottom: 60 }}>
      <div className="cache-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'rgba(139, 92, 246, 0.2)',
              display: 'grid',
              placeItems: 'center',
              color: '#c084fc',
            }}
          >
            <Database size={18} />
          </span>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>
              Instant RAM + LocalStorage Cache Active
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {cacheStats.entries} cached entries ({cacheStats.sizeKb} KB) stored locally for instant reloads
            </div>
          </div>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={handleClearCache}>
          <Trash2 size={14} /> Clear Cache
        </button>
      </div>

      <section style={{ marginBottom: 40 }}>
        <div className="section-header">
          <h1 className="section-title">
            <Bookmark size={20} color="#c084fc" /> My Library ({bookmarks.length})
          </h1>
        </div>

        {bookmarks.length === 0 ? (
          <div
            style={{
              padding: 36,
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              color: 'var(--text-muted)',
            }}
          >
            No bookmarked series yet. Open any manhwa and click &ldquo;Add to Library&rdquo;.
          </div>
        ) : (
          <div className="cards-grid">
            {bookmarks.map((b) => (
              <div key={b.id} className="manga-card" style={{ position: 'relative' }}>
                <Link to={`/series/${encodeURIComponent(b.id)}`}>
                  <div className="manga-cover-wrap">
                    <img src={proxyImage(b.image)} alt={b.title} loading="lazy" />
                  </div>
                  <div className="manga-card-body">
                    <div className="manga-card-title">{b.title}</div>
                  </div>
                </Link>
                <button
                  onClick={() => removeBookmark(b.id, b.title)}
                  title="Remove bookmark"
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    background: 'rgba(7,7,12,0.84)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 6,
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={14} color="#fca5a5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="section-header">
          <h2 className="section-title">
            <History size={20} color="#c084fc" /> Reading History ({history.length})
          </h2>
        </div>

        {history.length === 0 ? (
          <div
            style={{
              padding: 36,
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              color: 'var(--text-muted)',
            }}
          >
            Your recently read chapters will appear here automatically.
          </div>
        ) : (
          <div className="latest-grid">
            {history.map((h) => (
              <Link
                key={h.seriesId}
                to={`/read/${encodeURIComponent(h.seriesId)}?chapter=${encodeURIComponent(
                  h.chapterId
                )}`}
                className="latest-card"
              >
                <img
                  src={proxyImage(h.seriesImage)}
                  alt={h.seriesTitle}
                  className="latest-thumb"
                />
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
                  <div className="latest-title">{h.seriesTitle}</div>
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
                    {h.chapterTitle}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
