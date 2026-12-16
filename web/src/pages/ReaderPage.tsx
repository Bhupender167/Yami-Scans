import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUp, ChevronLeft, ChevronRight, Columns2, ScrollText } from 'lucide-react';
import { api, proxyImage } from '../api';
import { saveHistory } from '../storage';
import type { IMangaChapterPage, IMangaInfo } from '../types';

export function ReaderPage() {
  const { id = '' } = useParams();
  const seriesId = decodeURIComponent(id);
  const [searchParams] = useSearchParams();
  const chapterId = searchParams.get('chapter') || '';
  const navigate = useNavigate();

  const [info, setInfo] = useState<IMangaInfo | null>(null);
  const [pages, setPages] = useState<IMangaChapterPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [widthPx, setWidthPx] = useState(820);
  const [pagedMode, setPagedMode] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    api
      .getMangaInfo(seriesId)
      .then((res) => setInfo(res))
      .catch(() => {});
  }, [seriesId]);

  useEffect(() => {
    if (!chapterId) return;
    setLoading(true);
    setError('');
    setPageIdx(0);
    window.scrollTo({ top: 0 });
    api
      .getChapterPages(chapterId)
      .then((res) => setPages(res))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [chapterId]);

  const chapters = info?.chapters || [];
  const currentIdx = useMemo(
    () => chapters.findIndex((c) => c.id === chapterId),
    [chapters, chapterId]
  );

  // Chapters are usually newest-first: next chapter is currentIdx - 1, prev is currentIdx + 1
  const nextChapter = currentIdx > 0 ? chapters[currentIdx - 1] : undefined;
  const prevChapter =
    currentIdx >= 0 && currentIdx < chapters.length - 1 ? chapters[currentIdx + 1] : undefined;
  const currentChapter = currentIdx >= 0 ? chapters[currentIdx] : undefined;

  useEffect(() => {
    if (info && chapterId) {
      saveHistory({
        seriesId,
        seriesTitle: info.title,
        seriesImage: info.image,
        chapterId,
        chapterTitle: currentChapter?.title || chapterId.split('/').pop() || 'Chapter',
      });
    }
  }, [info, seriesId, chapterId, currentChapter]);

  const goChapter = (targetId?: string) => {
    if (!targetId) return;
    navigate(`/read/${encodeURIComponent(seriesId)}?chapter=${encodeURIComponent(targetId)}`);
  };

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 0);
      setShowTop(window.scrollY > 500);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (pagedMode && pageIdx < pages.length - 1) setPageIdx((i) => i + 1);
        else goChapter(nextChapter?.id);
      } else if (e.key === 'ArrowLeft') {
        if (pagedMode && pageIdx > 0) setPageIdx((i) => i - 1);
        else goChapter(prevChapter?.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pagedMode, pageIdx, pages.length, nextChapter, prevChapter]);

  return (
    <div className="reader-shell">
      <div className="reader-topbar">
        <div className="reader-controls">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to={`/series/${encodeURIComponent(seriesId)}`} className="btn btn-secondary btn-sm">
              <ArrowLeft size={15} /> Series
            </Link>
            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
              {info?.title || seriesId}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary btn-sm"
              disabled={!prevChapter}
              onClick={() => goChapter(prevChapter?.id)}
              style={{ opacity: prevChapter ? 1 : 0.4 }}
            >
              <ChevronLeft size={15} /> Prev
            </button>

            <select
              className="reader-select"
              value={chapterId}
              onChange={(e) => goChapter(e.target.value)}
              aria-label="Select chapter"
            >
              {chapters.length === 0 ? (
                <option value={chapterId}>{chapterId}</option>
              ) : (
                chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))
              )}
            </select>

            <button
              className="btn btn-secondary btn-sm"
              disabled={!nextChapter}
              onClick={() => goChapter(nextChapter?.id)}
              style={{ opacity: nextChapter ? 1 : 0.4 }}
            >
              Next <ChevronRight size={15} />
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setPagedMode((m) => !m)}
              title="Toggle Vertical Webtoon / Single Page mode"
            >
              {pagedMode ? <ScrollText size={15} /> : <Columns2 size={15} />}
              {pagedMode ? 'Webtoon' : 'Paged'}
            </button>

            <label
              className="reader-width-control"
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-muted)' }}
            >
              Width
              <input
                type="range"
                min={520}
                max={1150}
                step={20}
                value={widthPx}
                onChange={(e) => setWidthPx(Number(e.target.value))}
              />
            </label>
          </div>
        </div>
        <div className="reader-progress-track">
          <div
            className="reader-progress-bar"
            style={{
              width: pagedMode
                ? `${pages.length ? Math.round(((pageIdx + 1) / pages.length) * 100) : 0}%`
                : `${scrollPct}%`,
            }}
          />
        </div>
      </div>

      {loading ? (
        <div style={{ maxWidth: widthPx, width: '100%', margin: '30px auto', padding: '0 16px' }}>
          <div className="skeleton" style={{ height: '72vh' }} />
        </div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '64px 20px' }}>
          <h2 style={{ marginBottom: 10 }}>Could not load chapter pages</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{error}</p>
          <Link to={`/series/${encodeURIComponent(seriesId)}`} className="btn btn-primary">
            Return to Series
          </Link>
        </div>
      ) : pagedMode ? (
        <div className="reader-canvas" style={{ maxWidth: widthPx, paddingTop: 16 }}>
          {pages[pageIdx] && (
            <img
              src={proxyImage(pages[pageIdx].img)}
              alt={`Page ${pages[pageIdx].page}`}
              className="reader-page-img"
              onClick={() => {
                if (pageIdx < pages.length - 1) setPageIdx((i) => i + 1);
                else goChapter(nextChapter?.id);
              }}
              style={{ cursor: 'pointer' }}
            />
          )}
          <div style={{ display: 'flex', gap: 12, marginTop: 20, alignItems: 'center' }}>
            <button
              className="btn btn-secondary btn-sm"
              disabled={pageIdx <= 0}
              onClick={() => setPageIdx((i) => i - 1)}
            >
              Prev Page
            </button>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Page {pageIdx + 1} / {pages.length}
            </span>
            <button
              className="btn btn-secondary btn-sm"
              disabled={pageIdx >= pages.length - 1}
              onClick={() => setPageIdx((i) => i + 1)}
            >
              Next Page
            </button>
          </div>
        </div>
      ) : (
        <div className="reader-canvas" style={{ maxWidth: widthPx }}>
          {pages.map((p) => (
            <img
              key={p.page}
              src={proxyImage(p.img)}
              alt={`Page ${p.page}`}
              className="reader-page-img"
              loading="lazy"
            />
          ))}

          <div className="reader-end-card">
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              Finished {currentChapter?.title || 'Chapter'}
            </div>
            <div style={{ fontWeight: 600, fontSize: '1.05rem', marginBottom: 16 }}>
              {info?.title || seriesId}
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                className="btn btn-secondary"
                disabled={!prevChapter}
                onClick={() => goChapter(prevChapter?.id)}
                style={{ opacity: prevChapter ? 1 : 0.4 }}
              >
                <ChevronLeft size={16} /> Previous Chapter
              </button>
              <Link to={`/series/${encodeURIComponent(seriesId)}`} className="btn btn-secondary">
                All Chapters
              </Link>
              <button
                className="btn btn-primary"
                disabled={!nextChapter}
                onClick={() => goChapter(nextChapter?.id)}
                style={{ opacity: nextChapter ? 1 : 0.4 }}
              >
                Next Chapter <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {showTop && !pagedMode && (
        <button
          className="reader-fab-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          title="Back to top"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </div>
  );
}
