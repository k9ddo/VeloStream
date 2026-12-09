
import React, { useState, useEffect } from 'react';
import MediaGrid from '@/components/MediaGrid';
import { getWatchlist, WATCHLIST_UPDATED_EVENT, getWatchHistory, WATCH_HISTORY_UPDATED_EVENT, clearWatchHistory, removeFromWatchHistory, WatchHistoryItem } from '@/utils/watchlist';
import { Media } from '@/utils/api';
import { BookmarkX, History, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

const Watchlist: React.FC = () => {
  const [watchlist, setWatchlist] = useState<Media[]>([]);
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<'watchlist' | 'history'>('watchlist');

  useEffect(() => {
    const updateWatchlist = () => setWatchlist(getWatchlist());
    const updateHistory = () => setHistory(getWatchHistory());

    updateWatchlist();
    updateHistory();

    window.addEventListener(WATCHLIST_UPDATED_EVENT, updateWatchlist);
    window.addEventListener('storage', updateWatchlist);
    window.addEventListener(WATCH_HISTORY_UPDATED_EVENT, updateHistory);
    window.addEventListener('storage', updateHistory);

    return () => {
      window.removeEventListener(WATCHLIST_UPDATED_EVENT, updateWatchlist);
      window.removeEventListener('storage', updateWatchlist);
      window.removeEventListener(WATCH_HISTORY_UPDATED_EVENT, updateHistory);
      window.removeEventListener('storage', updateHistory);
    };
  }, []);

  // Format history items as Media for MediaGrid
  const historyMediaItems: Media[] = history.map(({ watchedAt, season, episode, episodeName, ...media }) => media);

  return (
    <div className="h-full overflow-y-auto">
      <div className="pt-24 pb-16 px-6 md:px-12 max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 text-white">My Library</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-white/10">
          <button
            className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'watchlist' ? 'text-white border-b-2 border-primary' : 'text-white/50 hover:text-white/80'}`}
            onClick={() => setActiveTab('watchlist')}
          >
            Watchlist ({watchlist.length})
          </button>
          <button
            className={`pb-2 px-1 text-sm font-medium transition-colors ${activeTab === 'history' ? 'text-white border-b-2 border-primary' : 'text-white/50 hover:text-white/80'}`}
            onClick={() => setActiveTab('history')}
          >
            Watch History ({history.length})
          </button>
        </div>

        {/* Watchlist Tab */}
        {activeTab === 'watchlist' && (
          watchlist.length === 0 ? (
            <div className="flex flex-col items-center justify-center mt-16 text-white/60">
              <BookmarkX size={64} className="mb-4" />
              <h2 className="text-xl font-medium mb-2">Your watchlist is empty</h2>
              <p className="text-center max-w-md">
                Add movies and TV shows to your watchlist to keep track of what you want to watch.
              </p>
            </div>
          ) : (
            <MediaGrid title="" medias={watchlist} />
          )
        )}

        {/* Watch History Tab */}
        {activeTab === 'history' && (
          history.length === 0 ? (
            <div className="flex flex-col items-center justify-center mt-16 text-white/60">
              <History size={64} className="mb-4" />
              <h2 className="text-xl font-medium mb-2">No watch history yet</h2>
              <p className="text-center max-w-md">
                Movies and shows you watch will automatically appear here.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex justify-end mb-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => clearWatchHistory()}
                  className="text-destructive border-destructive/40 hover:bg-destructive/10"
                >
                  <Trash2 size={14} className="mr-1" />
                  Clear History
                </Button>
              </div>
              <div className="space-y-3">
                {history.map((item, idx) => (
                  <div key={`${item.id}-${item.season}-${item.episode}-${idx}`} className="flex items-center gap-4 bg-white/5 rounded-lg p-3">
                    {item.poster_path && (
                      <img
                        src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                        alt={item.title || item.name}
                        className="w-12 h-18 rounded object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium truncate">{item.title || item.name}</p>
                      {item.season !== undefined && (
                        <p className="text-white/50 text-sm">
                          S{item.season}:E{item.episode}{item.episodeName ? ` — ${item.episodeName}` : ''}
                        </p>
                      )}
                      <p className="text-white/30 text-xs mt-0.5">
                        {new Date(item.watchedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <button
                      onClick={() => removeFromWatchHistory(item.id)}
                      className="text-white/30 hover:text-red-400 transition-colors p-1"
                      title="Remove from history"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};

export default Watchlist;
