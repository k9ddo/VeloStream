import React, { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Play, Plus, Check, ChevronDown, ChevronUp, ArrowLeft, Server, ThumbsUp, Film } from 'lucide-react';
import { useDetailsModal } from '@/context/DetailsModalContext';
import {
  getMediaDetails, getSeasonDetails, getRecommendations, getCredits,
  getImageUrl, getMediaTrailer, getContentTranslations,
  MediaDetails, Episode, Credits, Media, SeasonDetails,
} from '@/utils/api';
import {
  addToWatchlist, removeFromWatchlist, isInWatchlist, WATCHLIST_UPDATED_EVENT,
  addToWatchHistory, getWatchHistory,
} from '@/utils/watchlist';
import {
  isLiked, addToLiked, removeFromLiked, LIKED_UPDATED_EVENT,
} from '@/utils/userdata';
import { notify } from '@/utils/notifications';
import Loader from './Loader';
import { Provider, getDefaultProvider, getEnabledProviders, getProvidersForLang, PROVIDERS_CHANGED_EVENT, SUPPORTED_DUBBED_LANGS, LANG_LABELS } from '@/utils/providers';

const buildUrl = (provider: Provider, type: 'movie' | 'tv', id: string, title: string, season = 1, episode = 1) => {
  const encodedTitle = encodeURIComponent(title);
  if (type === 'movie') {
    return provider.movieUrl
      .replace('{tmdb_id}', id)
      .replace('{title}', encodedTitle);
  }
  return provider.tvUrl
    .replace('{tmdb_id}', id)
    .replace('{season_number}', String(season))
    .replace('{episode_number}', String(episode))
    .replace('{title}', encodedTitle);
};

interface PlayerProps {
  url: string;
  title: string;
  episodeLabel?: string;
  type: 'movie' | 'tv';
  id: string;
  season: number;
  episode: number;
  provider: Provider;
  selectedLang: string;
  onProviderChange: (p: Provider) => void;
  onClose: () => void;
}

const VideoPlayerOverlay: React.FC<PlayerProps> = ({
  url, title, episodeLabel, onClose, provider, selectedLang, onProviderChange,
}) => {
  const [controlsVisible, setControlsVisible] = useState(true);
  const [providerOpen, setProviderOpen] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 3500);
  }, []);

  useEffect(() => {
    resetTimer();
    return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
  }, [resetTimer]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100000] bg-black flex flex-col player-animate"
      onMouseMove={resetTimer}
      onTouchStart={resetTimer}
    >
      {/* Gradient fade — lets top-bar sit over the iframe cleanly */}
      <div
        className={`player-controls-wrap pointer-events-none absolute top-0 left-0 right-0 z-10 h-32 bg-gradient-to-b from-black/90 via-black/30 to-transparent ${!controlsVisible ? 'hidden-controls' : ''}`}
      />

      {/* Top control bar */}
      <div className={`player-controls-wrap absolute top-0 left-0 right-0 z-20 flex items-center gap-3 px-5 pt-5 pb-4 ${!controlsVisible ? 'hidden-controls' : ''}`}>

        {/* ← Back */}
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-white font-semibold text-sm px-4 py-2 rounded-lg transition-all hover:bg-white/10 active:scale-95 flex-shrink-0"
          style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          <ArrowLeft size={17} />
          <span className="hidden sm:inline">Back</span>
        </button>

        {/* Now playing label */}
        <div className="flex-1 min-w-0 pl-1">
          <p className="text-white/40 text-[10px] font-semibold uppercase tracking-widest leading-none mb-0.5 hidden sm:block">Now Playing</p>
          <p className="text-white text-sm font-semibold truncate drop-shadow leading-tight">
            {title}
            {episodeLabel && <span className="text-white/55 font-normal"> · {episodeLabel}</span>}
          </p>
        </div>

        {/* Server picker */}
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setProviderOpen(v => !v)}
            className="flex items-center gap-2 text-white/75 hover:text-white font-medium text-xs px-3.5 py-2 rounded-lg transition-all hover:bg-white/10"
            style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)', border: '1px solid rgba(229,9,20,0.25)' }}
          >
            <Server size={13} style={{ color: '#e50914' }} />
            <span className="max-w-[110px] truncate hidden sm:inline">{provider.name}</span>
          </button>

          {providerOpen && (() => {
            const langProviders = getProvidersForLang(selectedLang);
            const langLabel = LANG_LABELS[selectedLang] ?? selectedLang.toUpperCase();
            const isEnglish = selectedLang === 'en' || !selectedLang;
            return (
              <div
                className="absolute right-0 top-full mt-2 w-64 rounded-xl shadow-2xl z-30 no-scrollbar"
                style={{ background: '#0d0d0d', border: '1px solid #2a2a2a', maxHeight: '70vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.8)' }}
              >
                <div className="px-4 pt-3.5 pb-1 text-[10px] font-bold tracking-widest uppercase" style={{ color: '#e50914' }}>
                  {isEnglish ? 'Servers' : `${langLabel} Servers`}
                </div>
                {langProviders.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => { onProviderChange(p); setProviderOpen(false); }}
                    className="w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center justify-between gap-2"
                    style={{
                      color: p.id === provider.id ? '#fff' : '#777',
                      background: p.id === provider.id ? 'rgba(229,9,20,0.12)' : 'transparent',
                      borderTop: i === 0 ? 'none' : '1px solid #1a1a1a',
                    }}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.id === provider.id && (
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: '#e50914' }} />
                    )}
                  </button>
                ))}
                <div className="px-4 py-2.5 mt-1" style={{ borderTop: '1px solid #1f1f1f' }}>
                  <p className="text-[10px] leading-relaxed" style={{ color: '#444' }}>
                    {isEnglish
                      ? 'Switch server if the current one is not working.'
                      : `${langLabel} audio requested — actual playback depends on source availability. If audio is English, try another server.`
                    }
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Player iframe */}
      <iframe
        key={url}
        src={url}
        className="flex-1 w-full border-0"
        allowFullScreen
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture; web-share"
        title={title}
      />
    </div>
  );
};

const RecommendationCard: React.FC<{ media: Media; onOpen: (id: string, type: 'movie' | 'tv') => void }> = ({ media, onOpen }) => {
  const [inList, setInList] = useState(false);
  const mediaType = (media.media_type || (media.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
  const backdrop = getImageUrl(media.backdrop_path, 'w780');
  const poster = getImageUrl(media.poster_path, 'w500');
  const year = (media.release_date || media.first_air_date || '').slice(0, 4);
  const title = media.title || media.name || '';
  const match = media.vote_average ? Math.round(media.vote_average * 10) : null;

  useEffect(() => {
    const sync = () => setInList(isInWatchlist(media.id));
    sync();
    window.addEventListener(WATCHLIST_UPDATED_EVENT, sync);
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, sync);
  }, [media.id]);

  const toggleList = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inList) removeFromWatchlist(media.id);
    else addToWatchlist({ ...media, media_type: mediaType });
  };

  return (
    <div className="group bg-[#2f2f2f] rounded-md overflow-hidden cursor-pointer hover:ring-2 hover:ring-white/30 transition-all"
      onClick={() => onOpen(String(media.id), mediaType)}>
      <div className="relative aspect-video bg-[#1a1a1a]">
        {(backdrop || poster) ? (
          <img src={backdrop || poster!} alt={title} className="w-full h-full object-cover object-top" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/20 text-xs">No Image</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute top-2 right-2 text-xs text-white/70 bg-black/50 rounded px-1.5 py-0.5">
          {mediaType === 'tv' ? 'TV' : 'Movie'}
        </div>
      </div>
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {match !== null && <span className="text-[#46d369] text-xs font-semibold">{match}% match</span>}
            <p className="text-white text-sm font-semibold truncate mt-0.5">{title}</p>
            <p className="text-white/40 text-xs">{year}</p>
          </div>
          <button onClick={toggleList} className="flex-shrink-0 w-7 h-7 rounded-full border border-white/40 flex items-center justify-center hover:border-white transition-colors mt-1">
            {inList ? <Check size={13} className="text-white" /> : <Plus size={13} className="text-white" />}
          </button>
        </div>
        {media.overview && <p className="text-white/55 text-xs mt-2 line-clamp-3 leading-relaxed">{media.overview}</p>}
      </div>
    </div>
  );
};

const ModalSkeleton: React.FC = () => (
  <>
    <div className="w-full rounded-t-xl bg-[#2a2a2a] animate-pulse" style={{ aspectRatio: '16/9', maxHeight: 480 }} />
    <div className="px-8 pt-5 pb-8 space-y-4">
      <div className="h-7 w-2/5 bg-white/10 rounded animate-pulse" />
      <div className="h-4 w-1/3 bg-white/8 rounded animate-pulse" />
      <div className="h-4 w-5/6 bg-white/8 rounded animate-pulse" />
      <div className="h-4 w-4/6 bg-white/8 rounded animate-pulse" />
      <div className="flex gap-2 pt-2">
        <div className="h-10 w-24 bg-white/15 rounded animate-pulse" />
        <div className="h-10 w-10 bg-white/10 rounded-full animate-pulse" />
      </div>
    </div>
  </>
);

const DetailsModal: React.FC = () => {
  const { target, closeModal, openModal } = useDetailsModal();

  const [details, setDetails] = useState<MediaDetails | null>(null);
  const [credits, setCredits] = useState<Credits | null>(null);
  const [recommendations, setRecommendations] = useState<Media[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);
  const [showAllRecs, setShowAllRecs] = useState(false);
  const [inList, setInList] = useState(false);
  const [liked, setLiked] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playerSeason, setPlayerSeason] = useState(1);
  const [playerEpisode, setPlayerEpisode] = useState(1);
  const [activeProvider, setActiveProvider] = useState<Provider>(getDefaultProvider());
  const [selectedLang, setSelectedLang] = useState<string>('en');
  // audioLangs: dynamically verified from TMDB translations.
  // isNative = true → original production language (always works).
  // isNative = false → confirmed dub/translated release.
  const [audioLangs, setAudioLangs] = useState<{ code: string; label: string; isNative: boolean }[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const watchStartRef = useRef<number | null>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const EPISODES_PER_PAGE = 10;
  const RECS_PER_PAGE = 6;

  // ── Progress tracking while player is open ──────────────────────────────
  useEffect(() => {
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    if (!playerOpen || !details || !target) { watchStartRef.current = null; return; }

    watchStartRef.current = Date.now();
    const runtimeMin = target.type === 'movie'
      ? (details.runtime ?? 100)
      : (episodes.find(e => e.episode_number === playerEpisode)?.runtime ?? 45);

    const buildMedia = (): Media => ({
      id: details.id, title: details.title, name: details.name,
      poster_path: details.poster_path, backdrop_path: details.backdrop_path,
      overview: details.overview, vote_average: details.vote_average,
      release_date: details.release_date, first_air_date: details.first_air_date,
      media_type: target.type, genre_ids: details.genres.map((g: { id: number }) => g.id),
    });

    const save = () => {
      if (!watchStartRef.current) return;
      const elapsedMin = (Date.now() - watchStartRef.current) / 60000;
      const pct = Math.min(Math.round((elapsedMin / runtimeMin) * 100), 99);
      const m = buildMedia();
      if (target.type === 'tv') {
        const epName = episodes.find(e => e.episode_number === playerEpisode)?.name;
        addToWatchHistory(m, { season: playerSeason, episode: playerEpisode, episodeName: epName, progressPercent: Math.max(pct, 5), runtimeMinutes: runtimeMin });
      } else {
        addToWatchHistory(m, { progressPercent: Math.max(pct, 5), runtimeMinutes: runtimeMin });
      }
    };

    // Save immediately so bar reflects 5% right away, then every 5s
    save();
    progressIntervalRef.current = setInterval(save, 5_000);
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      save(); // save final progress when player closes or episode switches
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerOpen, playerEpisode, playerSeason, details?.id, target?.id]);

  useEffect(() => {
    if (!details) return;
    const sync = () => setInList(isInWatchlist(details.id));
    sync();
    window.addEventListener(WATCHLIST_UPDATED_EVENT, sync);
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, sync);
  }, [details]);

  useEffect(() => {
    if (!details) return;
    const sync = () => setLiked(isLiked(details.id));
    sync();
    window.addEventListener(LIKED_UPDATED_EVENT, sync);
    return () => window.removeEventListener(LIKED_UPDATED_EVENT, sync);
  }, [details]);

  // Re-sync active provider when user toggles servers in settings
  useEffect(() => {
    const sync = () => setActiveProvider(p =>
      getEnabledProviders().find(x => x.id === p.id) ?? getDefaultProvider()
    );
    window.addEventListener(PROVIDERS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(PROVIDERS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!target) { setTrailerKey(null); setTrailerOpen(false); return; }
    setTrailerKey(null); setTrailerOpen(false);
    getMediaTrailer(Number(target.id), target.type).then(key => setTrailerKey(key ?? null));
  }, [target]);

  useEffect(() => {
    if (!target) { setDetails(null); return; }
    setDetails(null); setCredits(null); setRecommendations([]); setEpisodes([]);
    setSelectedSeason(1); setShowAllEpisodes(false); setShowAllRecs(false);
    setPlayerOpen(false); setTrailerOpen(false); setSelectedLang('en'); setActiveProvider(getDefaultProvider());
    setAudioLangs([]);
    setLoading(true);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    Promise.all([
      getMediaDetails(target.id, target.type),
      getRecommendations(target.id, target.type),
      getCredits(target.id, target.type),
      getContentTranslations(target.id, target.type),
    ]).then(([det, recs, cred, translations]) => {
      setDetails(det); setRecommendations(recs.results.slice(0, 18)); setCredits(cred);

      // Build verified audio language list from TMDB translations.
      // A translation with a non-empty overview = officially localised release = dub likely exists.
      const origLang = det.original_language ?? 'en';
      const confirmedCodes = new Set(
        translations
          .filter(t => t.data?.overview && t.data.overview.trim().length > 30)
          .map(t => t.iso_639_1)
      );
      // Always include original language as Native.
      confirmedCodes.add(origLang);
      // Always include English.
      confirmedCodes.add('en');

      const langs: { code: string; label: string; isNative: boolean }[] = [];
      // English first
      if (SUPPORTED_DUBBED_LANGS.has('en')) {
        langs.push({ code: 'en', label: 'English', isNative: origLang === 'en' });
      }
      // Original language second (if not English)
      if (origLang !== 'en' && SUPPORTED_DUBBED_LANGS.has(origLang)) {
        langs.push({
          code: origLang,
          label: LANG_LABELS[origLang] ?? origLang,
          isNative: true,
        });
      }
      // Add other confirmed translated languages (excluding English and original)
      for (const code of confirmedCodes) {
        if (code === 'en' || code === origLang) continue;
        if (!SUPPORTED_DUBBED_LANGS.has(code)) continue;
        langs.push({
          code,
          label: LANG_LABELS[code] ?? code,
          isNative: false,
        });
      }
      setAudioLangs(langs);
      // Auto-select original language tab if not English
      if (origLang !== 'en' && SUPPORTED_DUBBED_LANGS.has(origLang)) {
        setSelectedLang(origLang);
        setActiveProvider(getProvidersForLang(origLang)[0] ?? getDefaultProvider());
      }
      if (target.autoPlay) {
        // Restore last watched episode from history
        const hist = getWatchHistory();
        const last = hist.find(h => h.id === det.id);
        const resumeSeason = last?.season ?? 1;
        const resumeEpisode = last?.episode ?? 1;
        setPlayerSeason(resumeSeason);
        setPlayerEpisode(resumeEpisode);
        setSelectedSeason(resumeSeason);
        setPlayerOpen(true);
      }
    }).catch(console.error).finally(() => setLoading(false));
  }, [target]);

  useEffect(() => {
    if (!target || target.type !== 'tv' || !details) return;
    setSeasonLoading(true); setShowAllEpisodes(false);
    getSeasonDetails(target.id, selectedSeason)
      .then((s: SeasonDetails) => setEpisodes(s.episodes))
      .catch(console.error).finally(() => setSeasonLoading(false));
  }, [target, selectedSeason, details]);

  useEffect(() => {
    document.body.style.overflow = target ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (playerOpen) setPlayerOpen(false); else closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeModal, playerOpen]);

  const handleLangSelect = (lang: string) => {
    setSelectedLang(lang);
    const langProviders = getProvidersForLang(lang);
    setActiveProvider(langProviders[0] ?? getDefaultProvider());
  };

  const openPlayer = (season = 1, episode = 1) => {
    setPlayerSeason(season); setPlayerEpisode(episode); setPlayerOpen(true);
    if (details && target) {
      const m: Media = {
        id: details.id, title: details.title, name: details.name,
        poster_path: details.poster_path, backdrop_path: details.backdrop_path,
        overview: details.overview, vote_average: details.vote_average,
        release_date: details.release_date, first_air_date: details.first_air_date,
        media_type: target.type, genre_ids: details.genres.map(g => g.id),
      };
      if (target.type === 'tv') {
        const epName = episodes.find(e => e.episode_number === episode)?.name;
        addToWatchHistory(m, { season, episode, episodeName: epName });
      } else {
        addToWatchHistory(m);
      }
      if (!isInWatchlist(details.id)) addToWatchlist(m);
    }
  };

  const toggleList = () => {
    if (!details || !target) return;
    const m: Media = {
      id: details.id, title: details.title, name: details.name,
      poster_path: details.poster_path, backdrop_path: details.backdrop_path,
      overview: details.overview, vote_average: details.vote_average,
      release_date: details.release_date, first_air_date: details.first_air_date,
      media_type: target.type, genre_ids: details.genres.map(g => g.id),
    };
    const t = details.title || details.name || '';
    if (inList) {
      removeFromWatchlist(details.id);
      notify('Removed from Watchlist', `"${t}" removed from your watchlist.`, 'remove');
    } else {
      addToWatchlist(m);
      notify('Added to Watchlist', `"${t}" added to your watchlist.`, 'success');
    }
  };

  if (!target) return null;

  const type = target.type;
  const title = details?.title || details?.name || '';
  const backdropUrl = details ? getImageUrl(details.backdrop_path, 'original') : null;
  const year = details ? (details.release_date || details.first_air_date || '').slice(0, 4) : '';
  const match = details ? Math.round(details.vote_average * 10) : null;
  const totalSeasons = details?.number_of_seasons;

  const cast = credits?.cast?.slice(0, 8) ?? [];
  const directors = credits?.crew?.filter(c => c.job === 'Director') ?? [];
  const creators = details?.created_by ?? [];
  const writers = credits?.crew?.filter(c => c.job === 'Writer' || c.job === 'Screenplay') ?? [];

  // Build lang tabs from dynamically verified audioLangs (TMDB-confirmed).
  // Falls back to spoken_languages if translations haven't loaded yet.
  const langTabs = audioLangs.length > 0
    ? audioLangs
    : (() => {
        const spokenLangs = details?.spoken_languages?.map(l => ({ code: l.iso_639_1, label: l.english_name || l.name, isNative: l.iso_639_1 === (details.original_language ?? 'en') })) ?? [];
        const supported = spokenLangs.filter(l => SUPPORTED_DUBBED_LANGS.has(l.code));
        const hasEn = supported.some(l => l.code === 'en');
        return [...(!hasEn ? [{ code: 'en', label: 'English', isNative: (details?.original_language ?? 'en') === 'en' }] : []), ...supported];
      })();

  const visibleEpisodes = showAllEpisodes ? episodes : episodes.slice(0, EPISODES_PER_PAGE);
  const visibleRecs = showAllRecs ? recommendations : recommendations.slice(0, RECS_PER_PAGE);

  const playerUrl = activeProvider ? buildUrl(activeProvider, type, target.id, title, playerSeason, playerEpisode) : '';
  const currentEpName = episodes.find(e => e.episode_number === playerEpisode)?.name;
  const playerEpLabel = type === 'tv' ? `S${playerSeason}:E${playerEpisode}${currentEpName ? `  ${currentEpName}` : ''}` : undefined;

  const modal = (
    <>
      {playerOpen && (
        <VideoPlayerOverlay
          url={playerUrl} title={title} episodeLabel={playerEpLabel}
          type={type} id={target.id} season={playerSeason} episode={playerEpisode}
          provider={activeProvider} selectedLang={selectedLang}
          onProviderChange={setActiveProvider} onClose={() => setPlayerOpen(false)}
        />
      )}

      <div
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center modal-backdrop-animate"
        style={{ background: 'rgba(0,0,0,0.75)' }}
        onClick={closeModal}
      >
        <div
          ref={scrollRef}
          className="relative w-full sm:max-w-[860px] max-h-[95dvh] sm:max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-xl shadow-2xl no-scrollbar modal-box-animate"
          style={{ background: '#181818' }}
          onClick={e => e.stopPropagation()}
        >
          {/* Sticky top bar — drag handle (mobile) + close button (always) */}
          <div
            className="sticky top-0 z-20 flex items-center px-4 pt-3 sm:pt-4 pb-2"
            style={{ background: '#181818' }}
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.2)' }} />
            <div className="flex-1" />
            <button
              onClick={closeModal}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
              style={{ background: 'rgba(30,30,30,0.9)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.08)' }}
              aria-label="Close"
            >
              <X size={20} className="text-white" />
            </button>
          </div>

          {loading && <ModalSkeleton />}

          {!loading && details && (
            <>
              {/* Backdrop hero */}
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: '16/9', maxHeight: 480 }}>
                {backdropUrl ? (
                  <img src={backdropUrl} alt={title} className="w-full h-full object-cover object-top" />
                ) : (
                  <div className="w-full h-full bg-[#2f2f2f]" />
                )}
                <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #181818 0%, rgba(24,24,24,0.35) 55%, transparent 100%)' }} />
                {/* Trailer iframe overlay — clipped to remove YouTube chrome */}
                {trailerOpen && trailerKey && (
                  <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: 'inherit' }}>
                    <iframe
                      key={trailerKey}
                      src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&controls=0&modestbranding=1&rel=0&fs=0&disablekb=1&iv_load_policy=3&showinfo=0&playsinline=1`}
                      allow="autoplay; encrypted-media"
                      style={{
                        border: 'none',
                        position: 'absolute',
                        top: '-35%',
                        left: '-5%',
                        width: '110%',
                        height: '170%',
                        pointerEvents: 'none',
                      }}
                    />
                    {/* Close trailer button */}
                    <button
                      onClick={() => setTrailerOpen(false)}
                      className="absolute top-3 left-3 z-10 flex items-center gap-1.5 text-xs text-white/80 hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }}
                    >
                      <X size={13} /> Close trailer
                    </button>
                  </div>
                )}

                <div className="absolute bottom-0 left-0 right-0 px-4 sm:px-8 pb-4 sm:pb-6">
                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white drop-shadow-lg mb-3 sm:mb-4 leading-tight">{title}</h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => { setTrailerOpen(false); openPlayer(selectedSeason, 1); }}
                      className="flex items-center gap-2 px-6 py-2.5 rounded text-black font-semibold text-sm hover:bg-white/80 active:scale-95 transition-all"
                      style={{ background: 'white' }}
                    >
                      <Play size={18} className="fill-black" /> Play
                    </button>
                    {trailerKey && (
                      <button
                        onClick={() => setTrailerOpen(o => !o)}
                        className="flex items-center gap-2 px-5 py-2.5 rounded font-semibold text-sm hover:bg-white/10 active:scale-95 transition-all border border-white/50 hover:border-white"
                        style={{ background: trailerOpen ? 'rgba(255,255,255,0.12)' : 'rgba(42,42,42,0.85)', color: 'white' }}
                      >
                        <Film size={16} /> {trailerOpen ? 'Close Trailer' : 'Trailer'}
                      </button>
                    )}
                    <button
                      onClick={toggleList}
                      className="w-10 h-10 rounded-full border-2 border-white/60 flex items-center justify-center hover:border-white transition-colors"
                      style={{ background: 'rgba(42,42,42,0.85)' }}
                    >
                      {inList ? <Check size={18} className="text-white" /> : <Plus size={18} className="text-white" />}
                    </button>
                    <button
                      onClick={() => {
                        if (!details || !target) return;
                        const m: Media = { id: details.id, title: details.title, name: details.name, poster_path: details.poster_path, backdrop_path: details.backdrop_path, overview: details.overview, vote_average: details.vote_average, release_date: details.release_date, first_air_date: details.first_air_date, media_type: target.type, genre_ids: details.genres.map(g => g.id) };
                        const t = details.title || details.name || '';
                        if (liked) {
                          removeFromLiked(details.id);
                          notify('Removed from Liked', `"${t}" removed from your liked list.`, 'remove');
                        } else {
                          addToLiked(m);
                          notify('👍 Liked!', `"${t}" added to your liked list.`, 'success');
                        }
                      }}
                      className="w-10 h-10 rounded-full border-2 flex items-center justify-center transition-colors"
                      style={{
                        background: liked ? 'rgba(70,211,105,0.15)' : 'rgba(42,42,42,0.85)',
                        borderColor: liked ? '#46d369' : 'rgba(255,255,255,0.6)',
                      }}
                      aria-label={liked ? 'Unlike' : 'Like'}
                    >
                      <ThumbsUp size={16} className={liked ? 'fill-[#46d369] text-[#46d369]' : 'text-white'} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Info row */}
              <div className="px-4 sm:px-8 pt-4 pb-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {match !== null && <span className="font-semibold" style={{ color: '#46d369' }}>{match}% match</span>}
                    {year && <span className="text-white/70">{year}</span>}
                    {type === 'tv' && totalSeasons && <span className="text-white/70">{totalSeasons} Season{totalSeasons !== 1 ? 's' : ''}</span>}
                    {type === 'movie' && details.runtime && <span className="text-white/70">{Math.floor(details.runtime / 60)}h {details.runtime % 60}m</span>}
                    <span className="border border-white/30 text-white/60 text-xs px-1.5 py-0.5 rounded-sm">HD</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="border border-white/30 text-white/60 text-xs px-1.5 py-0.5 rounded-sm">
                      {details.vote_average >= 8 ? 'U/A 13+' : details.vote_average >= 6 ? 'U/A 16+' : 'A 18+'}
                    </span>
                    {details.genres.slice(0, 3).map(g => <span key={g.id} className="text-white/50 text-xs">{g.name}</span>)}
                  </div>
                  <p className="text-white/85 text-sm leading-relaxed">{details.overview || 'No overview available.'}</p>
                  {langTabs.length > 1 && (
                    <div className="pt-1">
                      <p className="text-white/40 text-xs mb-2">Audio / Dubbed</p>
                      <div className="flex flex-wrap gap-1.5">
                        {langTabs.map(l => {
                          const active = selectedLang === l.code;
                          return (
                            <button
                              key={l.code}
                              onClick={() => handleLangSelect(l.code)}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all duration-150 font-medium"
                              style={active ? {
                                background: 'linear-gradient(135deg,#7c3aed,#a855f7)',
                                borderColor: 'transparent',
                                color: '#fff',
                                boxShadow: '0 0 10px rgba(168,85,247,0.4)',
                              } : {
                                background: 'transparent',
                                borderColor: 'rgba(255,255,255,0.18)',
                                color: 'rgba(255,255,255,0.55)',
                              }}
                            >
                              {l.label}
                              {l.isNative && (
                                <span
                                  className="text-[9px] font-bold px-1 py-0.5 rounded"
                                  style={{ background: 'rgba(255,255,255,0.18)', color: active ? '#fff' : 'rgba(255,255,255,0.5)' }}
                                >
                                  ORIG
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {selectedLang !== 'en' && (
                        <p className="text-white/30 text-[11px] mt-1.5">
                          {langTabs.find(l => l.code === selectedLang)?.isNative
                            ? <>Original audio &#183; playing via <span className="text-purple-400">{activeProvider.name}</span></>
                            : <>Dub requested via <span className="text-purple-400">{activeProvider.name}</span> &#183; <span className="text-yellow-400/70">may fall back to original if unavailable</span></>
                          }
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-2.5 text-xs">
                  {(creators.length > 0 || directors.length > 0 || writers.length > 0) && (
                    <p className="text-white/40 leading-5">
                      <span className="text-white/50">{creators.length > 0 ? 'Creators: ' : directors.length > 0 ? 'Director: ' : 'Writers: '}</span>
                      <span className="text-white">{(creators.length > 0 ? creators : directors.length > 0 ? directors : writers).slice(0, 3).map(p => p.name).join(', ')}</span>
                    </p>
                  )}
                  {cast.length > 0 && <p className="text-white/40 leading-5"><span className="text-white/50">Cast: </span><span className="text-white">{cast.map(c => c.name).join(', ')}</span></p>}
                  {details.genres.length > 0 && <p className="text-white/40 leading-5"><span className="text-white/50">Genres: </span><span className="text-white">{details.genres.map(g => g.name).join(', ')}</span></p>}
                  {details.status && <p className="text-white/40 leading-5"><span className="text-white/50">Status: </span><span className="text-white">{details.status}</span></p>}
                </div>
              </div>

              <div className="border-t border-white/10 mx-4 sm:mx-8" />

              {/* Episodes */}
              {type === 'tv' && (
                <div className="px-4 sm:px-8 py-4 sm:py-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-white">Episodes</h2>
                    {totalSeasons && totalSeasons > 1 && (
                      <div className="relative">
                        <select
                          value={selectedSeason}
                          onChange={e => setSelectedSeason(Number(e.target.value))}
                          className="appearance-none bg-[#2f2f2f] text-white text-sm border border-white/20 rounded-md pl-3 pr-8 py-1.5 focus:outline-none focus:border-white/50 cursor-pointer"
                        >
                          {Array.from({ length: totalSeasons }, (_, i) => i + 1).map(s => (
                            <option key={s} value={s}>Season {s}</option>
                          ))}
                        </select>
                        <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/60 pointer-events-none" />
                      </div>
                    )}
                  </div>
                  {seasonLoading ? (
                    <div className="flex justify-center py-8"><Loader size="medium" /></div>
                  ) : (
                    <div className="space-y-1">
                      {visibleEpisodes.map(ep => (
                        <div
                          key={ep.id}
                          className="flex items-start gap-4 p-3 rounded-lg hover:bg-white/5 transition-colors group cursor-pointer"
                          onClick={() => openPlayer(selectedSeason, ep.episode_number)}
                        >
                          <span className="text-white/30 text-lg font-medium w-5 text-center flex-shrink-0 mt-1.5">{ep.episode_number}</span>
                          <div className="relative flex-shrink-0 w-20 sm:w-28 aspect-video rounded overflow-hidden bg-[#2f2f2f]">
                            {ep.still_path ? (
                              <img src={`https://image.tmdb.org/t/p/w300${ep.still_path}`} alt={ep.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><Play size={20} className="text-white/20" /></div>
                            )}
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                              <Play size={20} className="text-white fill-white" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <h4 className="text-white text-sm font-semibold">{ep.name}</h4>
                              {ep.runtime && <span className="text-white/40 text-xs flex-shrink-0">{ep.runtime}m</span>}
                            </div>
                            <p className="text-white/50 text-xs mt-1 line-clamp-2 leading-relaxed">{ep.overview}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {episodes.length > EPISODES_PER_PAGE && (
                    <button onClick={() => setShowAllEpisodes(v => !v)}
                      className="mt-4 w-full flex items-center justify-center gap-1.5 py-2 text-white/60 hover:text-white text-sm border border-white/15 rounded-md hover:border-white/30 transition-colors">
                      {showAllEpisodes ? <><ChevronUp size={16} /> Show Less</> : <><ChevronDown size={16} /> Show {episodes.length - EPISODES_PER_PAGE} More Episodes</>}
                    </button>
                  )}
                </div>
              )}

              {/* More Like This */}
              {recommendations.length > 0 && (
                <>
                  <div className="border-t border-white/10 mx-4 sm:mx-8" />
                  <div className="px-4 sm:px-8 py-4 sm:py-6">
                    <h2 className="text-xl font-bold text-white mb-4">More Like This</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {visibleRecs.map(rec => <RecommendationCard key={rec.id} media={rec} onOpen={openModal} />)}
                    </div>
                    {recommendations.length > RECS_PER_PAGE && (
                      <button onClick={() => setShowAllRecs(v => !v)}
                        className="mt-4 w-full flex items-center justify-center gap-1.5 py-2 text-white/60 hover:text-white text-sm border border-white/15 rounded-md hover:border-white/30 transition-colors">
                        {showAllRecs ? <><ChevronUp size={16} /> Show Less</> : <><ChevronDown size={16} /> Show More</>}
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* Footer */}
              <div className="border-t border-white/10 mx-4 sm:mx-8" />
              <div className="px-4 sm:px-8 py-4 sm:py-6">
                <h3 className="text-lg font-bold text-white mb-4">{title}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                  {creators.length > 0 && <p className="text-white/50"><span className="text-white/35">Creators: </span>{creators.map(c => c.name).join(', ')}</p>}
                  {directors.length > 0 && <p className="text-white/50"><span className="text-white/35">Director{directors.length > 1 ? 's' : ''}: </span>{directors.map(c => c.name).join(', ')}</p>}
                  {cast.length > 0 && <p className="text-white/50 sm:col-span-2"><span className="text-white/35">Cast: </span>{cast.map(c => c.name).join(', ')}</p>}
                  {details.genres.length > 0 && <p className="text-white/50"><span className="text-white/35">Genres: </span>{details.genres.map(g => g.name).join(', ')}</p>}
                  {details.networks && details.networks.length > 0 && <p className="text-white/50"><span className="text-white/35">Network: </span>{details.networks.map(n => n.name).join(', ')}</p>}
                  {langTabs.length > 0 && (
                    <p className="text-white/50">
                      <span className="text-white/35">Audio: </span>
                      {langTabs.map(l => l.isNative ? `${l.label} (original)` : l.label).join(', ')}
                    </p>
                  )}
                  {details.status && <p className="text-white/50"><span className="text-white/35">Status: </span>{details.status}</p>}
                  {details.tagline && <p className="text-white/50 sm:col-span-2 italic">"{details.tagline}"</p>}
                  <div className="sm:col-span-2 mt-2 flex items-center gap-2">
                    <span className="border border-white/30 text-white/50 text-xs px-1.5 py-0.5 rounded-sm">
                      {details.vote_average >= 8 ? 'U/A 13+' : details.vote_average >= 6 ? 'U/A 16+' : 'A 18+'}
                    </span>
                    <span className="text-white/30 text-xs">
                      {details.vote_average >= 8 ? 'Suitable for ages 13 and above with parental guidance'
                        : details.vote_average >= 6 ? 'Suitable for persons aged 16 and above with parental guidance'
                        : 'Suitable for adults aged 18 and above only'}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );

  return createPortal(modal, document.body);
};

export default DetailsModal;
