
import { Media } from './api';
import {
  syncWatchlistToFirebase,
  syncWatchHistoryToFirebase,
  updateInterests,
} from './userdata';

// Event for components to listen to watchlist changes
export const WATCHLIST_UPDATED_EVENT = 'watchlist-updated';

// Event for components to listen to watch history changes
export const WATCH_HISTORY_UPDATED_EVENT = 'watch-history-updated';

// Watch history item with extra metadata
export interface WatchHistoryItem extends Media {
  watchedAt: string; // ISO date string
  season?: number;
  episode?: number;
  episodeName?: string;
  progressPercent?: number; // 0-100 how far through the content
  runtimeMinutes?: number;  // total runtime in minutes
}

// Notify all components that the watchlist has been updated
export const notifyWatchlistUpdated = () => {
  window.dispatchEvent(new Event(WATCHLIST_UPDATED_EVENT));
};

// Notify all components that watch history has been updated
export const notifyWatchHistoryUpdated = () => {
  window.dispatchEvent(new Event(WATCH_HISTORY_UPDATED_EVENT));
};

// Get the watchlist from localStorage
export const getWatchlist = (): Media[] => {
  const watchlist = localStorage.getItem('watchlist');
  return watchlist ? JSON.parse(watchlist) : [];
};

// Add a media item to the watchlist
export const addToWatchlist = (media: Media): void => {
  const watchlist = getWatchlist();
  
  // Check if the media is already in the watchlist
  if (!watchlist.some(item => item.id === media.id)) {
    const updatedWatchlist = [...watchlist, media];
    localStorage.setItem('watchlist', JSON.stringify(updatedWatchlist));
    updateInterests(media, 'watchlist');
    notifyWatchlistUpdated();
    syncWatchlistToFirebase(updatedWatchlist);
  }
};

// Remove a media item from the watchlist
export const removeFromWatchlist = (mediaId: number): void => {
  const watchlist = getWatchlist();
  const updatedWatchlist = watchlist.filter(item => item.id !== mediaId);
  localStorage.setItem('watchlist', JSON.stringify(updatedWatchlist));
  notifyWatchlistUpdated();
  syncWatchlistToFirebase(updatedWatchlist);
};

// Check if a media item is in the watchlist
export const isInWatchlist = (mediaId: number): boolean => {
  const watchlist = getWatchlist();
  return watchlist.some(item => item.id === mediaId);
};

// ── Watch History ─────────────────────────────────────────────────────────

// Get the watch history from localStorage (most-recent-first)
export const getWatchHistory = (): WatchHistoryItem[] => {
  const history = localStorage.getItem('watch-history');
  return history ? JSON.parse(history) : [];
};

// Add / update a media item in watch history
export const addToWatchHistory = (
  media: Media,
  extra?: { season?: number; episode?: number; episodeName?: string; progressPercent?: number; runtimeMinutes?: number }
): void => {
  const history = getWatchHistory();
  
  // Remove any existing entry for the same media (and same season/ep for TV)
  const filtered = history.filter(item => {
    if (item.id !== media.id) return true;
    if (extra?.season !== undefined) {
      return item.season !== extra.season || item.episode !== extra.episode;
    }
    return false; // movie: replace the old entry
  });

  const newItem: WatchHistoryItem = {
    ...media,
    watchedAt: new Date().toISOString(),
    ...(extra ?? {}),
    progressPercent: extra?.progressPercent ?? 5,
  };

  // Prepend so newest appears first; keep at most 100 entries
  const updated = [newItem, ...filtered].slice(0, 100);
  localStorage.setItem('watch-history', JSON.stringify(updated));
  updateInterests(media, 'watch');
  notifyWatchHistoryUpdated();
  syncWatchHistoryToFirebase(updated);
};

// Remove a single media item from watch history
export const removeFromWatchHistory = (mediaId: number): void => {
  const history = getWatchHistory();
  const updated = history.filter(item => item.id !== mediaId);
  localStorage.setItem('watch-history', JSON.stringify(updated));
  notifyWatchHistoryUpdated();
  syncWatchHistoryToFirebase(updated);
};

// Clear the entire watch history
export const clearWatchHistory = (): void => {
  localStorage.removeItem('watch-history');
  notifyWatchHistoryUpdated();
  syncWatchHistoryToFirebase([]);
};
