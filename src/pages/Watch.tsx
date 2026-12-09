
import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';

import { getMediaDetails, MediaDetails, getSeasonDetails, Episode, Media } from '@/utils/api';
import { Provider, getDefaultProvider, getEnabledProviders, PROVIDERS_CHANGED_EVENT } from '@/utils/providers';
import { addToWatchlist, addToWatchHistory, isInWatchlist, getWatchHistory } from '@/utils/watchlist';
import { useDetailsModal } from '@/context/DetailsModalContext';
import { ArrowLeft, Info, ChevronDown, Server, CheckCircle2 } from 'lucide-react';
import Loader from '@/components/Loader';

const Watch: React.FC = () => {
  const { type, id } = useParams<{ type: string; id: string }>();
  const [searchParams] = useSearchParams();
  const [media, setMedia] = useState<MediaDetails | null>(null);
  const [provider, setProvider] = useState<Provider>(getDefaultProvider());
  const [providerList, setProviderList] = useState(() => getEnabledProviders());
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [selectedEpisode, setSelectedEpisode] = useState<number>(1);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [serverOpen, setServerOpen] = useState(false);
  const serverRef = useRef<HTMLDivElement>(null);

  const watchStartRef = useRef<number>(Date.now());
  const runtimeRef = useRef<number>(0);

  const navigate = useNavigate();
  const { openModal } = useDetailsModal();

  // Sync provider list when settings change
  useEffect(() => {
    const refresh = () => {
      const list = getEnabledProviders();
      setProviderList(list);
      setProvider(p => list.find(x => x.id === p.id) ?? list[0] ?? p);
    };
    window.addEventListener(PROVIDERS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PROVIDERS_CHANGED_EVENT, refresh);
  }, []);

  // Close server dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (serverRef.current && !serverRef.current.contains(e.target as Node)) setServerOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Restore last watched season/episode — prefer URL params, fall back to history
  useEffect(() => {
    if (!id || !type || type !== 'tv') return;
    const seasonParam = searchParams.get('season');
    const episodeParam = searchParams.get('episode');
    if (seasonParam) {
      setSelectedSeason(parseInt(seasonParam));
      setSelectedEpisode(episodeParam ? parseInt(episodeParam) : 1);
      return;
    }
    const history = getWatchHistory();
    const last = history.find(h => String(h.id) === id && h.season !== undefined);
    if (last) {
      setSelectedSeason(last.season!);
      setSelectedEpisode(last.episode || 1);
    }
  }, [id, type, searchParams]);

  // Time-based progress tracking (iframe doesn't expose playback position)
  useEffect(() => {
    if (!media) return;

    watchStartRef.current = Date.now();

    const getRuntime = () => {
      if (runtimeRef.current) return runtimeRef.current;
      return type === 'movie' ? (media.runtime || 90) : 45;
    };

    const buildMediaItem = (): Media => ({
      id: media.id,
      title: media.title,
      name: media.name,
      poster_path: media.poster_path,
      backdrop_path: media.backdrop_path,
      overview: media.overview,
      vote_average: media.vote_average,
      release_date: media.release_date,
      first_air_date: media.first_air_date,
      media_type: type as 'movie' | 'tv',
      genre_ids: media.genres?.map(g => g.id) ?? [],
    });

    const saveProgress = () => {
      const elapsedMin = (Date.now() - watchStartRef.current) / 60000;
      const totalMin = getRuntime();
      const pct = Math.min(Math.round((elapsedMin / totalMin) * 100), 99);
      const mediaItem = buildMediaItem();

      if (!isInWatchlist(media.id)) addToWatchlist(mediaItem);

      if (type === 'tv') {
        const epName = episodes.find(e => e.episode_number === selectedEpisode)?.name;
        addToWatchHistory(mediaItem, {
          season: selectedSeason, episode: selectedEpisode, episodeName: epName,
          progressPercent: pct, runtimeMinutes: getRuntime(),
        });
      } else {
        addToWatchHistory(mediaItem, { progressPercent: pct, runtimeMinutes: getRuntime() });
      }
    };

    saveProgress(); // Mark as "started" immediately
    const interval = setInterval(saveProgress, 30_000);
    return () => { clearInterval(interval); saveProgress(); };
  }, [media?.id, selectedSeason, selectedEpisode]);

  // Update episode runtime when episode info loads
  useEffect(() => {
    const ep = episodes.find(e => e.episode_number === selectedEpisode);
    if (ep?.runtime) runtimeRef.current = ep.runtime;
  }, [episodes, selectedEpisode]);

  useEffect(() => {
    if (!type || !id) return;
    
    const fetchMediaDetails = async () => {
      setLoading(true);
      try {
        const mediaData = await getMediaDetails(id, type as 'movie' | 'tv');
        setMedia(mediaData);
        
        if (type === 'tv') {
          const seasonData = await getSeasonDetails(id, selectedSeason);
          setEpisodes(seasonData.episodes);
        }
      } catch (error) {
        console.error('Error fetching media details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMediaDetails();
  }, [type, id, selectedSeason]);

  const handleBackToDetails = () => {
    if (type && id) openModal(id, type as 'movie' | 'tv');
    else navigate(-1);
  };

  const handleSeasonChange = (value: string) => {
    const season = parseInt(value);
    setSelectedSeason(season);
    setSelectedEpisode(1);
  };

  const handleEpisodeChange = (value: string) => {
    setSelectedEpisode(parseInt(value));
  };

  const getWatchUrl = () => {
    if (!media) return '';
    if (type === 'movie') {
      return provider.movieUrl
        .replace('{tmdb_id}', id || '')
        .replace('{title}', encodeURIComponent(media.title || media.name || ''));
    }
    return provider.tvUrl
      .replace('{tmdb_id}', id || '')
      .replace('{season_number}', selectedSeason.toString())
      .replace('{episode_number}', selectedEpisode.toString())
      .replace('{title}', encodeURIComponent(media.title || media.name || ''));
  };

  const watchUrl = getWatchUrl();

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader size="large" />
      </div>
    );
  }

  if (!media) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
        <p className="text-white text-xl font-bold">Media not found</p>
        <button
          onClick={() => navigate('/')}
          className="px-6 py-2.5 rounded-lg text-white text-sm font-semibold"
          style={{ background: '#e50914' }}
        >
          Go Home
        </button>
      </div>
    );
  }

  const title = media.title || media.name || '';
  const totalSeasons = media.number_of_seasons || 0;
  const currentEpisode = episodes.find(ep => ep.episode_number === selectedEpisode);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#000', color: '#fff' }}>

      {/* ── Player ── */}
      <div className="w-full bg-black" style={{ aspectRatio: '16/9', maxHeight: 'calc(100vh - 56px)' }}>
        <iframe
          key={watchUrl}
          src={watchUrl}
          className="w-full h-full border-0"
          allowFullScreen
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          title={title}
          style={{ display: 'block', minHeight: 240 }}
        />
      </div>

      {/* ── Below player: info bar ── */}
      <div style={{ background: '#0d0d0d', borderBottom: '1px solid #1f1f1f' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3 flex-wrap">

          {/* Back */}
          <button
            onClick={() => { if (type && id) openModal(id, type as 'movie' | 'tv'); else navigate(-1); }}
            className="flex items-center gap-1.5 text-sm font-medium transition-colors hover:text-white"
            style={{ color: '#aaa' }}
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Back</span>
          </button>

          {/* Title */}
          <div className="flex-1 min-w-0">
            <h1 className="text-white font-bold text-base sm:text-lg truncate leading-tight">
              {title}
              {type === 'tv' && currentEpisode && (
                <span className="font-normal" style={{ color: '#888' }}>
                  {' '}· S{selectedSeason}E{selectedEpisode} — {currentEpisode.name}
                </span>
              )}
            </h1>
            {media.overview && (
              <p className="text-xs truncate mt-0.5 hidden sm:block" style={{ color: '#666' }}>{media.overview}</p>
            )}
          </div>

          {/* Info */}
          <button
            onClick={() => { if (type && id) openModal(id, type as 'movie' | 'tv'); }}
            className="p-2 rounded-full transition-colors hover:bg-white/10"
            style={{ color: '#888' }}
            aria-label="More info"
          >
            <Info size={18} />
          </button>
        </div>
      </div>

      {/* ── Controls row ── */}
      <div style={{ background: '#111' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3 flex-wrap">

          {/* Season selector */}
          {type === 'tv' && totalSeasons > 0 && (
            <div className="relative">
              <select
                value={selectedSeason}
                onChange={e => { setSelectedSeason(parseInt(e.target.value)); setSelectedEpisode(1); }}
                className="appearance-none pl-3 pr-8 py-2 text-sm font-semibold rounded-lg border outline-none cursor-pointer"
                style={{ background: '#1a1a1a', borderColor: '#333', color: '#fff' }}
              >
                {Array.from({ length: totalSeasons }, (_, i) => i + 1).map(s => (
                  <option key={s} value={s} style={{ background: '#1a1a1a' }}>Season {s}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" style={{ color: '#888' }} />
            </div>
          )}

          {/* Server dropdown */}
          <div className="relative" ref={serverRef}>
            <button
              onClick={() => setServerOpen(v => !v)}
              className="flex items-center gap-2 pl-3 pr-3 py-2 text-sm font-semibold rounded-lg border transition-colors hover:border-[#e50914]/60"
              style={{ background: '#1a1a1a', borderColor: serverOpen ? '#e50914' : '#333', color: '#fff' }}
            >
              <Server size={14} style={{ color: '#e50914' }} />
              <span className="max-w-[130px] truncate">{provider.name}</span>
              <ChevronDown size={13} style={{ color: '#888' }} />
            </button>

            {serverOpen && (
              <div
                className="absolute left-0 top-full mt-2 rounded-xl z-50 overflow-hidden"
                style={{ background: '#0d0d0d', border: '1px solid #2a2a2a', minWidth: 200, boxShadow: '0 8px 32px rgba(0,0,0,0.7)' }}
              >
                <div className="px-3 pt-3 pb-1 text-[10px] font-bold tracking-widest uppercase" style={{ color: '#e50914' }}>
                  Servers
                </div>
                {providerList.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => { setProvider(p); setServerOpen(false); }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-white/5"
                    style={{ color: p.id === provider.id ? '#fff' : '#999', borderTop: i === 0 ? 'none' : '1px solid #1a1a1a' }}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.id === provider.id && <CheckCircle2 size={14} style={{ color: '#e50914', flexShrink: 0 }} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1" />

          {/* Provider warning */}
          {provider.warning && (
            <p className="text-xs px-3 py-1.5 rounded-lg" style={{ background: '#1a1200', color: '#f59e0b', border: '1px solid #3d2f00' }}>
              ⚠ {provider.warning}
            </p>
          )}
        </div>
      </div>

      {/* ── Episode grid (TV only) ── */}
      {type === 'tv' && episodes.length > 0 && (
        <div className="flex-1" style={{ background: '#0a0a0a' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
            <h2 className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: '#555' }}>
              Episodes — Season {selectedSeason}
            </h2>
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
              {episodes.map(ep => (
                <button
                  key={ep.id}
                  onClick={() => setSelectedEpisode(ep.episode_number)}
                  className="flex items-start gap-3 text-left rounded-xl p-3 transition-all hover:scale-[1.01]"
                  style={{
                    background: ep.episode_number === selectedEpisode ? '#1a0000' : '#141414',
                    border: ep.episode_number === selectedEpisode ? '1px solid #e50914' : '1px solid transparent',
                  }}
                >
                  {/* Thumb */}
                  <div className="relative flex-shrink-0 rounded-lg overflow-hidden" style={{ width: 100, aspectRatio: '16/9', background: '#222' }}>
                    {ep.still_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${ep.still_path}`}
                        alt={ep.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px]" style={{ color: '#444' }}>No image</div>
                    )}
                    {ep.episode_number === selectedEpisode && (
                      <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(229,9,20,0.35)' }}>
                        <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#e50914' }}>
                          <svg width="10" height="12" viewBox="0 0 10 12" fill="white"><path d="M0 0l10 6-10 6z"/></svg>
                        </div>
                      </div>
                    )}
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold mb-0.5" style={{ color: ep.episode_number === selectedEpisode ? '#e50914' : '#888' }}>
                      E{ep.episode_number}{ep.runtime ? ` · ${ep.runtime}m` : ''}
                    </p>
                    <p className="text-sm font-semibold leading-tight truncate" style={{ color: ep.episode_number === selectedEpisode ? '#fff' : '#ccc' }}>
                      {ep.name}
                    </p>
                    {ep.overview && (
                      <p className="text-xs mt-1 line-clamp-2" style={{ color: '#555' }}>{ep.overview}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Watch;
