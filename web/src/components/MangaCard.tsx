import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { proxyImage } from '../api';
import type { IMangaResult } from '../types';

export function MangaCard({ item }: { item: IMangaResult }) {
  return (
    <Link to={`/series/${encodeURIComponent(item.id)}`} className="manga-card">
      <div className="manga-cover-wrap">
        <img src={proxyImage(item.image)} alt={item.title} loading="lazy" />
        {item.status && item.status !== 'Unknown' && (
          <span className="badge-status">{item.status}</span>
        )}
        {item.rating && (
          <span className="badge-rating">
            <Star size={12} fill="currentColor" /> {item.rating}
          </span>
        )}
      </div>
      <div className="manga-card-body">
        <div className="manga-card-title">{item.title}</div>
        {item.latestChapter && <div className="manga-card-sub">{item.latestChapter}</div>}
      </div>
    </Link>
  );
}
