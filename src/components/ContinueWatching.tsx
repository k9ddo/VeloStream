import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import {
  getWatchHistory,
  getWatchlist,
  WatchHistoryItem,
  WATCH_HISTORY_UPDATED_EVENT,
  WATCHLIST_UPDATED_EVENT,
} from '@/utils/watchlist';
import MediaCard from '@/components/MediaCard';
import { Media } from '@/utils/api';

const ContinueWatching: React.FC = () => {
  const [items, setItems] = useState<Media[]>([]);

  const sync = () => {
    // 1. Watch history (most-recent-first), skip nearly-finished items
    const historyAll = getWatchHistory();
    const seen = new Set<number>();
    const historyDeduped = historyAll.filter(h => {
      if (seen.has(h.id)) return false;
      seen.add(h.id);
      return true;
    }).filter(h => (h.progressPercent ?? 0) < 95);

    // 2. Watchlist items not already in history
    const watchlistExtras = getWatchlist().filter(w => !seen.has(w.id));

    // 3. Merge: history first, then watchlist additions, cap at 20
    const merged: Media[] = [
      ...historyDeduped,
      ...watchlistExtras,
    ].slice(0, 20);

    setItems(merged);
  };

  useEffect(() => {
    sync();
    window.addEventListener(WATCH_HISTORY_UPDATED_EVENT, sync);
    window.addEventListener(WATCHLIST_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener(WATCH_HISTORY_UPDATED_EVENT, sync);
      window.removeEventListener(WATCHLIST_UPDATED_EVENT, sync);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="max-w-[1800px] mx-auto px-4 sm:px-8 mb-2 pt-2">
      {/* Section header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-white font-bold text-lg md:text-xl tracking-wide">Continue Watching</h2>
        <Link
          to="/watchlist"
          className="flex items-center gap-1 text-white/50 hover:text-white text-xs font-medium transition-colors group"
        >
          See all <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Horizontal scroll row using MediaCard for consistent hover popup */}
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {items.map((item) => {
          const mediaType = (item.media_type || (item.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
          const mediaItem: Media = {
            id: item.id,
            title: item.title,
            name: item.name,
            poster_path: item.poster_path,
            backdrop_path: item.backdrop_path,
            overview: item.overview,
            vote_average: item.vote_average,
            release_date: item.release_date,
            first_air_date: item.first_air_date,
            media_type: mediaType,
            genre_ids: item.genre_ids ?? [],
          };
          return (
            <div key={item.id} className="relative flex-shrink-0" style={{ width: '140px' }}>
              <MediaCard media={mediaItem} autoPlay />
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ContinueWatching;
