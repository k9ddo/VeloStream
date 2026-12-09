
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { getTrending, getPopularMovies, getPopularTVShows, getNowPlayingMovies, getTopRatedMovies, discoverByGenres, getRecommendations, Media } from '@/utils/api';
import MediaRow from '@/components/MediaRow';
import Hero from '@/components/Hero';
import Collections from '@/components/Collections';
import StreamingCollection from '@/components/StreamingCollection';
import ContinueWatching from '@/components/ContinueWatching';
import { streamingCollections } from '@/utils/collections';
import {
  getTopGenreIds,
  getTopLanguage,
  getPreferredMediaType,
  hasInterests,
  LIKED_UPDATED_EVENT,
} from '@/utils/userdata';
import { getWatchHistory, WATCH_HISTORY_UPDATED_EVENT } from '@/utils/watchlist';
import { RefreshCw } from 'lucide-react';

const Index: React.FC = () => {
  const [trendingMedia, setTrendingMedia] = useState<Media[]>([]);
  const [popularMovies, setPopularMovies] = useState<Media[]>([]);
  const [popularTVShows, setPopularTVShows] = useState<Media[]>([]);
  const [nowPlayingMovies, setNowPlayingMovies] = useState<Media[]>([]);
  const [topRatedMovies, setTopRatedMovies] = useState<Media[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [recommended, setRecommended] = useState<Media[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const recPageRef = useRef(1);

  // Keep a running seen-set so refresh fetches a new page and avoids repeats
  const seenRecIds = useRef(new Set<number>());

  const fetchRecommended = useCallback(async (isRefresh = false) => {
    setRecLoading(true);
    if (isRefresh) {
      // advance page so TMDB returns different results; wrap at 5
      recPageRef.current = (recPageRef.current % 5) + 1;
      seenRecIds.current.clear();
      setRecommended([]);
    }
    const page = recPageRef.current;
    // Always use a fresh local set for dedup so event-triggered re-fetches
    // don't eliminate everything because seenRecIds already has all IDs
    const localSeen = new Set<number>(isRefresh ? [] : []);
    try {
      // --- TMDB "More Like This" from the last 3 watched items ---
      const recentHistory = getWatchHistory().slice(0, 3);
      const recentRecResults: Media[] = [];
      if (recentHistory.length > 0) {
        const recentRecs = await Promise.allSettled(
          recentHistory.map(h =>
            getRecommendations(
              String(h.id),
              (h.media_type || (h.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv',
            )
          )
        );
        recentRecs.forEach(r => {
          if (r.status === 'fulfilled') {
            r.value.results.slice(0, 8).forEach(m => {
              recentRecResults.push({
                ...m,
                media_type: (m.media_type ?? (m.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv',
              });
            });
          }
        });
      }

      // --- Interest-based discover (paged so refresh yields new titles) ---
      let interestResults: Media[] = [];
      if (hasInterests()) {
        const topGenres = getTopGenreIds(3);
        const topLang = getTopLanguage();
        const pref = getPreferredMediaType();
        const types: ('movie' | 'tv')[] = pref === 'both' ? ['movie', 'tv'] : [pref];
        const results = await Promise.all(types.map(t => discoverByGenres(topGenres, t, page, topLang ?? undefined)));
        interestResults = results.flatMap(r => r.results.map(m => ({
          ...m,
          media_type: (m.media_type ?? (m.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv',
        })));
      }

      // --- Interleave: recent recs first, then interest-based ---
      const merged: Media[] = [];
      const maxLen = Math.max(recentRecResults.length, interestResults.length);
      for (let i = 0; i < maxLen; i++) {
        if (recentRecResults[i]) merged.push(recentRecResults[i]);
        if (interestResults[i]) merged.push(interestResults[i]);
      }

      const deduped = merged.filter(m => {
        if (localSeen.has(m.id)) return false;
        localSeen.add(m.id);
        seenRecIds.current.add(m.id);
        return true;
      });

      // --- Always guarantee results: fall back to trending if nothing came through ---
      if (deduped.length === 0) {
        const data = await getTrending('week');
        const trendingItems = data.results.map(m => ({
          ...m,
          media_type: (m.media_type ?? (m.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv',
        }));
        setRecommended(trendingItems.slice(0, 20));
      } else {
        setRecommended(deduped.slice(0, 20));
      }
    } catch (e) {
      console.warn('Recommendations fetch failed:', e);
      // On any error, try to show trending so the row is never empty
      try {
        const data = await getTrending('week');
        setRecommended(data.results.slice(0, 12).map(m => ({
          ...m,
          media_type: (m.media_type ?? (m.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv',
        })));
      } catch { /* silent */ }
    } finally {
      setRecLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecommended();
    const handler = () => fetchRecommended();
    window.addEventListener(LIKED_UPDATED_EVENT, handler);
    window.addEventListener(WATCH_HISTORY_UPDATED_EVENT, handler);
    return () => {
      window.removeEventListener(LIKED_UPDATED_EVENT, handler);
      window.removeEventListener(WATCH_HISTORY_UPDATED_EVENT, handler);
    };
  }, [fetchRecommended]);

  useEffect(() => {
    const fetchHomeData = async () => {
      setIsLoading(true);
      try {
        const [trendingData, moviesData, tvData, nowPlayingData, topRatedData] = await Promise.all([
          getTrending(),
          getPopularMovies(),
          getPopularTVShows(),
          getNowPlayingMovies(),
          getTopRatedMovies()
        ]);

        setTrendingMedia(trendingData.results.slice(0, 12));
        setPopularMovies(moviesData.results.slice(0, 12));
        setPopularTVShows(tvData.results.slice(0, 12));
        setNowPlayingMovies(nowPlayingData.results.slice(0, 12));
        setTopRatedMovies(topRatedData.results.slice(0, 12));
      } catch (error) {
        console.error('Error fetching home data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const recBadge = (
    <span
      className="text-[9px] font-bold px-2 py-0.5 rounded-full"
      style={{
        background: hasInterests()
          ? 'linear-gradient(90deg,#7c3aed,#a855f7)'
          : 'rgba(255,255,255,0.10)',
        color: '#fff',
        letterSpacing: '0.04em',
      }}
    >
      {hasInterests() ? 'For You' : 'Trending'}
    </span>
  );

  const recRefreshBtn = (
    <button
      onClick={() => fetchRecommended(true)}
      disabled={recLoading}
      title="Refresh recommendations"
      className="flex items-center gap-1.5 text-[11px] font-medium text-white/35 hover:text-white/75 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed group"
    >
      <RefreshCw
        size={13}
        className={recLoading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}
      />
      <span className="hidden sm:inline">Refresh</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-background">
      <Hero />

      <ContinueWatching />

      <div className="max-w-[1800px] mx-auto px-4 sm:px-8 pt-2 pb-16">

        {/* Recommendations */}
        <MediaRow
          title={hasInterests() ? 'Recommended For You' : 'Trending Picks'}
          medias={recommended}
          isLoading={recLoading}
          badge={recBadge}
          action={recRefreshBtn}
        />

        <Collections />

        {streamingCollections.map(collection => (
          <StreamingCollection key={collection.id} collection={collection} />
        ))}

        <MediaRow title="Trending Today" medias={trendingMedia} isLoading={isLoading} link="/movies" />
        <MediaRow title="Popular Movies" medias={popularMovies} isLoading={isLoading} link="/movies" />
        <MediaRow title="Now Playing in Theaters" medias={nowPlayingMovies} isLoading={isLoading} link="/movies?tab=now-playing" />
        <MediaRow title="Top Rated Movies" medias={topRatedMovies} isLoading={isLoading} link="/movies?tab=top-rated" />
        <MediaRow title="Popular TV Shows" medias={popularTVShows} isLoading={isLoading} link="/tv-shows" />
      </div>
    </div>
  );
};

export default Index;
