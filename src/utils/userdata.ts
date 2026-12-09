/**
 * userdata.ts
 * 
 * Per-user data layer: liked items, interest tracking, Firebase sync.
 * 
 * Firestore structure:  users/{uid}  (single document)
 *   {
 *     watchlist:    Media[],
 *     watchHistory: WatchHistoryItem[],
 *     liked:        LikedItem[],
 *     interests:    Interests,
 *   }
 *
 * Strategy: localStorage is the read cache (instant). Every write also persists
 * async to Firestore. On login, Firestore data overwrites localStorage.
 */

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Media } from './api';

// ── Types ───────────────────────────────────────────────────────────────────

export interface LikedItem extends Media {
  likedAt: string;
}

export interface Interests {
  /** genre_id (string key) → accumulated score */
  genres: Record<string, number>;
  /** original_language (ISO 639-1) → accumulated score */
  languages: Record<string, number>;
  mediaTypes: { movie: number; tv: number };
  lastUpdated: string;
}

// WatchHistoryItem shape (mirrors watchlist.ts — kept here to avoid circular imports)
export interface SyncableHistoryItem extends Media {
  watchedAt: string;
  season?: number;
  episode?: number;
  episodeName?: string;
  progressPercent?: number;
  runtimeMinutes?: number;
}

// ── Events ──────────────────────────────────────────────────────────────────

export const LIKED_UPDATED_EVENT = 'liked-updated';

const notifyLikedUpdated = () => window.dispatchEvent(new Event(LIKED_UPDATED_EVENT));

// ── Current user ─────────────────────────────────────────────────────────────

let _uid: string | null = null;

export const setCurrentUser = (uid: string | null) => { _uid = uid; };
export const getCurrentUid  = () => _uid;

// ── localStorage helpers ─────────────────────────────────────────────────────

export const getLiked = (): LikedItem[] => {
  try {
    const d = localStorage.getItem('liked');
    return d ? JSON.parse(d) : [];
  } catch { return []; }
};

export const isLiked = (mediaId: number): boolean =>
  getLiked().some(i => i.id === mediaId);

export const getInterests = (): Interests => {
  try {
    const d = localStorage.getItem('interests');
    const parsed = d ? JSON.parse(d) : {};
    return {
      genres: parsed.genres ?? {},
      languages: parsed.languages ?? {},
      mediaTypes: parsed.mediaTypes ?? { movie: 0, tv: 0 },
      lastUpdated: parsed.lastUpdated ?? '',
    };
  } catch { return { genres: {}, languages: {}, mediaTypes: { movie: 0, tv: 0 }, lastUpdated: '' }; }
};

// ── Interests ────────────────────────────────────────────────────────────────

const SCORE = { watch: 1, like: 3, watchlist: 0.5 } as const;

export const updateInterests = (
  media: Media,
  action: keyof typeof SCORE
): void => {
  const interests = getInterests();
  const score = SCORE[action];

  for (const gid of (media.genre_ids || [])) {
    interests.genres[String(gid)] = (interests.genres[String(gid)] ?? 0) + score;
  }

  // Track original language so recommendations can be language-aware
  const lang = media.original_language;
  if (lang) {
    interests.languages[lang] = (interests.languages[lang] ?? 0) + score;
  }

  if (action !== 'watchlist') {
    const mt = (media.media_type || (media.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
    interests.mediaTypes[mt] = (interests.mediaTypes[mt] ?? 0) + 1;
  }

  interests.lastUpdated = new Date().toISOString();
  localStorage.setItem('interests', JSON.stringify(interests));
  // async sync — fire and forget
  _syncField({ interests });
};

/**
 * Returns the dominant non-English language if one clearly stands out (>40% of total
 * language score and at least 3 points accumulated). Returns null otherwise so we
 * don't wrongly restrict recommendations for users with mixed tastes.
 */
export const getTopLanguage = (): string | null => {
  const { languages } = getInterests();
  const entries = Object.entries(languages).filter(([lang]) => lang !== 'en');
  if (entries.length === 0) return null;
  const total = Object.values(languages).reduce((a, b) => a + b, 0);
  const [topLang, topScore] = entries.sort(([, a], [, b]) => b - a)[0];
  if (topScore >= 3 && topScore / total >= 0.4) return topLang;
  return null;
};

/** Returns top N genre IDs sorted by score */
export const getTopGenreIds = (top = 3): number[] =>
  Object.entries(getInterests().genres)
    .sort(([, a], [, b]) => b - a)
    .slice(0, top)
    .map(([id]) => Number(id));

/** Returns the preferred media type based on watch ratio */
export const getPreferredMediaType = (): 'movie' | 'tv' | 'both' => {
  const { mediaTypes } = getInterests();
  const total = mediaTypes.movie + mediaTypes.tv;
  if (total === 0) return 'both';
  const ratio = mediaTypes.movie / total;
  if (ratio > 0.65) return 'movie';
  if (ratio < 0.35) return 'tv';
  return 'both';
};

/** True if the user has any interest data */
export const hasInterests = (): boolean => {
  const { genres } = getInterests();
  return Object.keys(genres).length > 0;
};

// ── Liked items ──────────────────────────────────────────────────────────────

export const addToLiked = (media: Media): void => {
  if (isLiked(media.id)) return;
  const item: LikedItem = { ...media, likedAt: new Date().toISOString() };
  const updated = [item, ...getLiked()].slice(0, 500);
  localStorage.setItem('liked', JSON.stringify(updated));
  updateInterests(media, 'like');
  notifyLikedUpdated();
  _syncField({ liked: updated });
};

export const removeFromLiked = (mediaId: number): void => {
  const updated = getLiked().filter(i => i.id !== mediaId);
  localStorage.setItem('liked', JSON.stringify(updated));
  notifyLikedUpdated();
  _syncField({ liked: updated });
};

// ── Firebase sync helpers ────────────────────────────────────────────────────

const _userRef = () => (_uid ? doc(db, 'users', _uid) : null);

/** Fire-and-forget partial update */
const _syncField = async (fields: Record<string, unknown>) => {
  const ref = _userRef();
  if (!ref) return;
  try {
    await setDoc(ref, fields, { merge: true });
  } catch (e) {
    console.warn('[userdata] Firestore sync failed:', e);
  }
};

/** Called from watchlist.ts after watchlist write */
export const syncWatchlistToFirebase = (watchlist: Media[]) =>
  _syncField({ watchlist });

/** Called from watchlist.ts after watch-history write */
export const syncWatchHistoryToFirebase = (history: SyncableHistoryItem[]) =>
  _syncField({ watchHistory: history });

// ── Load from Firebase on login ──────────────────────────────────────────────

/**
 * Pull user data from Firestore and hydrate localStorage.
 * Call this immediately after a user signs in.
 */
export const loadUserDataFromFirebase = async (uid: string): Promise<void> => {
  setCurrentUser(uid);
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return; // new user — nothing to restore

    const data = snap.data() as Record<string, unknown>;

    if (Array.isArray(data.watchlist) && data.watchlist.length) {
      localStorage.setItem('watchlist', JSON.stringify(data.watchlist));
    }
    if (Array.isArray(data.watchHistory) && data.watchHistory.length) {
      localStorage.setItem('watch-history', JSON.stringify(data.watchHistory));
    }
    if (Array.isArray(data.liked) && data.liked.length) {
      localStorage.setItem('liked', JSON.stringify(data.liked));
    }
    if (data.interests) {
      localStorage.setItem('interests', JSON.stringify(data.interests));
    }

    // Broadcast so all components re-render
    window.dispatchEvent(new Event('watchlist-updated'));
    window.dispatchEvent(new Event('watch-history-updated'));
    window.dispatchEvent(new Event('liked-updated'));
  } catch (e) {
    console.warn('[userdata] Failed to load from Firestore:', e);
  }
};

/** Call this on sign-out so writes stop going to the previous user's doc */
export const clearCurrentUser = () => {
  setCurrentUser(null);
};
