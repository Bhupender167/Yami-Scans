import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Compass, Layers, Loader2, Search, Star, X } from 'lucide-react';
import { api, proxyImage } from '../api';
import type { IMangaResult } from '../types';

export function Navbar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<IMangaResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Keyboard shortcut: '/' to focus search bar, Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Debounced live search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .search(trimmed, 1)
        .then((res) => {
          if (!cancelled) {
            setResults((res.results || []).slice(0, 6));
            setOpen(true);
          }
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/browse?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/browse');
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <img src="/yami-logo.jpg" alt="Yami Scans" className="brand-logo-img" />
          <span>
            YAMI<span className="brand-text-accent">SCANS</span>
          </span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/browse" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Compass size={15} /> Browse
            </span>
          </NavLink>
          <NavLink to="/comics" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={15} /> Comics
            </span>
          </NavLink>
          <NavLink
            to="/bookmarks"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Bookmark size={15} /> Library
            </span>
          </NavLink>
        </nav>

        <form ref={wrapRef} className="nav-search" onSubmit={onSearch}>
          <span className="nav-search-icon" aria-hidden="true" style={{ left: 14 }}>
            {searching ? (
              <Loader2 size={16} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Search size={16} strokeWidth={2.2} />
            )}
          </span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search manhwa, manga..."
            value={query}
            onFocus={() => {
              setFocused(true);
              if (results.length > 0) setOpen(true);
            }}
            onBlur={() => setFocused(false)}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search comics"
          />
          {query ? (
            <button
              type="button"
              className="search-clear-btn"
              style={{ right: 10 }}
              onClick={() => {
                setQuery('');
                setResults([]);
                setOpen(false);
              }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          ) : (
            !focused && <span className="nav-search-kbd">/</span>
          )}

          {open && query.trim().length >= 2 && (
            <div className="nav-search-dropdown">
              {results.length === 0 && !searching ? (
                <div style={{ padding: 14, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  No results for &ldquo;{query.trim()}&rdquo;
                </div>
              ) : (
                <>
                  {results.map((item) => (
                    <Link
                      key={item.id}
                      to={`/series/${encodeURIComponent(item.id)}`}
                      className="nav-search-item"
                      onClick={() => setOpen(false)}
                    >
                      <img src={proxyImage(item.image)} alt={item.title} />
                      <div style={{ minWidth: 0, flex: 1 }}>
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
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginTop: 2,
                          }}
                        >
                          {item.status && <span>{item.status}</span>}
                          {item.rating && (
                            <span style={{ color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Star size={11} fill="currentColor" /> {item.rating}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                  <Link
                    to={`/browse?q=${encodeURIComponent(query.trim())}`}
                    className="nav-search-footer"
                    onClick={() => setOpen(false)}
                  >
                    <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                    <ArrowRight size={14} />
                  </Link>
                </>
              )}
            </div>
          )}
        </form>
      </div>
    </header>
  );
}
