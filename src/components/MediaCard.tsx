import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Media, getImageUrl, getMediaTrailer } from '@/utils/api';
import { Play, Plus, Check, ChevronDown, ThumbsUp } from 'lucide-react';
import { useDetailsModal } from '@/context/DetailsModalContext';
import { notify } from '@/utils/notifications';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  addToWatchlist,
  removeFromWatchlist,
  isInWatchlist,
  getWatchHistory,
  WATCHLIST_UPDATED_EVENT,
  WATCH_HISTORY_UPDATED_EVENT,
} from '@/utils/watchlist';
import {
  isLiked,
  addToLiked,
  removeFromLiked,
  LIKED_UPDATED_EVENT,
} from '@/utils/userdata';

const GENRE_MAP: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
  80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 53: 'Thriller',
  10752: 'War', 37: 'Western', 10759: 'Action & Adv.',
  10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics',
};

interface MediaCardProps {
  media: Media;
  index?: number;
  autoPlay?: boolean;
}

interface PopupPos {
  top: number;
  left: number;
  width: number;
  openUp: boolean;
}

const MediaCard: React.FC<MediaCardProps> = ({ media, index = 0, autoPlay = false }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupPos, setPopupPos] = useState<PopupPos | null>(null);
  const [inList, setInList] = useState(false);
  const [liked, setLiked] = useState(false);
  const [isWatched, setIsWatched] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [trailerReady, setTrailerReady] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trailerFetched = useRef(false);
  const { openModal } = useDetailsModal();
  const isMobile = useIsMobile();

  const posterUrl = getImageUrl(media.poster_path);
  const backdropUrl = getImageUrl(media.backdrop_path, 'w780');
  const title = media.title || media.name || 'Unknown Title';
  const releaseDate = media.release_date || media.first_air_date;
  const year = releaseDate ? releaseDate.slice(0, 4) : '';
  const mediaType = (media.media_type || (media.first_air_date ? 'tv' : 'movie')) as 'movie' | 'tv';
  const match = media.vote_average ? Math.round(media.vote_average * 10) : null;
  const genreNames = (media.genre_ids || []).slice(0, 3).map((id: number) => GENRE_MAP[id]).filter(Boolean);
  const animationDelay = Math.min(index, 10) * 50;
  const maturityLabel = media.vote_average >= 8 ? 'U/A 13+' : media.vote_average >= 6 ? 'U/A 16+' : 'A 18+';
  const synopsis = media.overview || '';

  useEffect(() => {
    const sync = () => setInList(isInWatchlist(media.id));
    sync();
    window.addEventListener(WATCHLIST_UPDATED_EVENT, sync);
    return () => window.removeEventListener(WATCHLIST_UPDATED_EVENT, sync);
  }, [media.id]);

  useEffect(() => {
    const syncWatched = () => {
      const history = getWatchHistory();
      const item = history.find(h => h.id === media.id);
      setIsWatched(!!item);
      setProgressPercent(item?.progressPercent ?? 0);
    };
    syncWatched();
    window.addEventListener(WATCHLIST_UPDATED_EVENT, syncWatched);
    window.addEventListener(WATCH_HISTORY_UPDATED_EVENT, syncWatched);
    return () => {
      window.removeEventListener(WATCHLIST_UPDATED_EVENT, syncWatched);
      window.removeEventListener(WATCH_HISTORY_UPDATED_EVENT, syncWatched);
    };
  }, [media.id]);

  const calcPopupPos = useCallback((): PopupPos | null => {
    if (!cardRef.current) return null;
    const rect = cardRef.current.getBoundingClientRect();
    const POPUP_W = Math.max(rect.width * 1.5, 260);
    const POPUP_H = 380; // approximate popup height
    const MARGIN = 10;

    // Center popup over card horizontally, clamp to viewport
    let left = rect.left + rect.width / 2 - POPUP_W / 2;
    left = Math.max(MARGIN, Math.min(left, window.innerWidth - POPUP_W - MARGIN));

    // Vertically center popup on the card, clamped to viewport
    const cardCenterY = rect.top + rect.height / 2;
    let top = cardCenterY - POPUP_H / 2;
    top = Math.max(MARGIN, Math.min(top, window.innerHeight - POPUP_H - MARGIN));
    const openUp = false; // centering handles placement; no flip needed

    return { top, left, width: POPUP_W, openUp };
  }, []);

  const handleMouseEnter = () => {
    if (isMobile) return; // hover popup disabled on touch devices
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    // Pre-fetch trailer once per card mount
    if (!trailerFetched.current) {
      trailerFetched.current = true;
      getMediaTrailer(media.id, mediaType).then(key => setTrailerKey(key ?? null));
    }
    hoverTimer.current = setTimeout(() => {
      const pos = calcPopupPos();
      if (!pos) return;
      setPopupPos(pos);
      setHovered(true);
      setTrailerReady(false);
      requestAnimationFrame(() => requestAnimationFrame(() => setPopupVisible(true)));
    }, 400);
  };

  const handleMouseLeave = () => {
    if (isMobile) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    // Delay the fade-out so cursor has time to travel from card edge to popup.
    // The popup's onMouseEnter will cancel this timer if reached in time.
    leaveTimer.current = setTimeout(() => {
      setPopupVisible(false);
      setTrailerReady(false);
      // Destroy popup after fade transition completes
      setTimeout(() => {
        setHovered(false);
        setPopupPos(null);
      }, 220);
    }, 350);
  };

  useEffect(() => {
    const syncLiked = () => setLiked(isLiked(media.id));
    syncLiked();
    window.addEventListener(LIKED_UPDATED_EVENT, syncLiked);
    return () => window.removeEventListener(LIKED_UPDATED_EVENT, syncLiked);
  }, [media.id]);

  const handleOpen = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    openModal(String(media.id), mediaType, autoPlay);
  }, [media.id, mediaType, openModal, autoPlay]);

  const handleWatchlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inList) {
      removeFromWatchlist(media.id);
      notify('Removed from Watchlist', `"${title}" removed from your watchlist.`, 'remove');
    } else {
      addToWatchlist({ ...media, media_type: mediaType });
      notify('Added to Watchlist', `"${title}" added to your watchlist.`, 'success');
    }
  };

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (liked) {
      removeFromLiked(media.id);
      notify('Removed from Liked', `"${title}" removed from your liked list.`, 'remove');
    } else {
      addToLiked({ ...media, media_type: mediaType });
      notify('👍 Liked!', `"${title}" added to your liked list.`, 'success');
    }
  };

  const popup = hovered && popupPos ? createPortal(
    <div
      style={{
        position: 'fixed',
        top: popupPos.top,
        left: popupPos.left,
        width: popupPos.width,
        zIndex: 99999,
        borderRadius: 10,
        overflow: 'hidden',
        background: '#181818',
        boxShadow: 'rgba(0,0,0,0.75) 0px 3px 10px, 0 20px 60px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.07)',
        transformOrigin: 'center center',
        transform: popupVisible ? 'scale(1)' : 'scale(0.61)',
        opacity: popupVisible ? 1 : 0,
        transition: 'transform 200ms linear, opacity 180ms ease',
        pointerEvents: popupVisible ? 'auto' : 'none',
      }}
      onMouseEnter={() => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }}
      onMouseLeave={handleMouseLeave}
      onClick={e => e.stopPropagation()}
    >
      {/* Backdrop / Trailer — click to play */}
      <div
        className="relative w-full cursor-pointer group/thumb"
        style={{ aspectRatio: '16/9', overflow: 'hidden' }}
        onClick={e => { e.stopPropagation(); openModal(String(media.id), mediaType, true); }}
      >
        {/* Static thumbnail — hidden once trailer is showing */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{ opacity: trailerReady ? 0 : 1 }}
        >
          {(backdropUrl || posterUrl) ? (
            <img
              src={backdropUrl || posterUrl!}
              alt={title}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-[#2f2f2f]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-black/10 to-transparent" />
        </div>

        {/* YouTube trailer iframe — rendered only when popup is visible and key exists */}
        {/* Oversized + offset to clip YouTube title bar, watermark and bottom controls */}
        {hovered && trailerKey && (
          <iframe
            key={trailerKey}
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&controls=0&modestbranding=1&rel=0&fs=0&disablekb=1&iv_load_policy=3&loop=1&playlist=${trailerKey}&showinfo=0&color=white&playsinline=1`}
            allow="autoplay; encrypted-media"
            style={{
              border: 'none',
              pointerEvents: 'none',
              position: 'absolute',
              top: '-35%',
              left: '-5%',
              width: '110%',
              height: '170%',
            }}
            onLoad={() => setTimeout(() => setTrailerReady(true), 800)}
          />
        )}

        {/* Play icon overlay — visible when trailer is NOT playing */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-opacity duration-200"
          style={{ opacity: trailerReady ? 0 : undefined }}
        >
          <div className="absolute inset-0 opacity-0 group-hover/thumb:opacity-100 transition-opacity duration-150 flex items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border-2 border-white/60">
              <Play size={18} className="text-white fill-white ml-0.5" />
            </div>
          </div>
        </div>

        {match !== null && (
          <div className="absolute top-2 left-2 text-[11px] font-bold text-[#46d369] drop-shadow">
            {match}% match
          </div>
        )}
      </div>

      {/* Info */}
      <div className="px-3 pt-3 pb-3.5">
        <h3
          className="text-white font-semibold text-sm leading-tight mb-2.5"
          style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}
        >
          {title}
        </h3>

        {/* Buttons */}
        <div className="flex items-center gap-2 mb-2.5">
          <button
            onClick={e => { e.stopPropagation(); openModal(String(media.id), mediaType, true); }}
            className="w-8 h-8 rounded-full bg-white flex items-center justify-center hover:bg-white/85 transition-colors active:scale-90 flex-shrink-0"
            style={{ border: '2px solid white' }}
            aria-label="Play"
          >
            <Play size={14} className="text-black fill-black ml-0.5" />
          </button>
          <button
            onClick={handleWatchlist}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:border-white transition-colors active:scale-90 flex-shrink-0"
            style={{ background: 'rgba(42,42,42,0.9)', border: '2px solid rgba(255,255,255,0.5)' }}
            aria-label={inList ? 'Remove from list' : 'Add to list'}
          >
            {inList ? <Check size={14} className="text-white" /> : <Plus size={14} className="text-white" />}
          </button>
          <button
            onClick={handleLike}
            className={`w-8 h-8 rounded-full flex items-center justify-center hover:border-white transition-colors active:scale-90 flex-shrink-0 ${liked ? 'border-[#46d369]' : ''}`}
            style={{
              background: liked ? 'rgba(70,211,105,0.15)' : 'rgba(42,42,42,0.9)',
              border: `2px solid ${liked ? '#46d369' : 'rgba(255,255,255,0.5)'}`,
            }}
            aria-label={liked ? 'Unlike' : 'Like'}
          >
            <ThumbsUp size={13} className={liked ? 'fill-[#46d369] text-[#46d369]' : 'text-white'} />
          </button>
          <button
            onClick={e => { e.stopPropagation(); handleOpen(e); }}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:border-white transition-colors active:scale-90 flex-shrink-0 ml-auto"
            style={{ background: 'rgba(42,42,42,0.9)', border: '2px solid rgba(255,255,255,0.5)' }}
            aria-label="More info"
          >
            <ChevronDown size={14} className="text-white" />
          </button>
        </div>

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
          {match !== null && (
            <span className="text-[11px] font-semibold" style={{ color: '#46d369' }}>{match}%</span>
          )}
          <span className="border border-white/40 text-white/60 text-[10px] px-1 rounded-sm">{maturityLabel}</span>
          {year && <span className="text-white/50 text-[10px]">{year}</span>}
          <span className="border border-white/30 text-white/50 text-[10px] px-1 rounded-sm">HD</span>
        </div>

        {/* Genres */}
        {genreNames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mb-2">
            {genreNames.map((g, i) => (
              <React.Fragment key={g}>
                {i > 0 && <span className="inline-block w-1 h-1 rounded-full bg-white/30 flex-shrink-0" />}
                <span className="text-white/55 text-[10px]">{g}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Synopsis */}
        {synopsis && (
          <p
            className="text-white/60 text-[11px] leading-relaxed"
            style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}
          >
            {synopsis}
          </p>
        )}
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <div
        ref={cardRef}
        className="relative cursor-pointer opacity-0 animate-fade-in select-none active:scale-[0.97] transition-transform duration-100"
        style={{ animationDelay: `${animationDelay}ms`, animationFillMode: 'forwards' }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={() => handleOpen()}
      >
        {/* Poster */}
        <div className="relative rounded-xl overflow-hidden bg-white/5" style={{ aspectRatio: '2/3' }}>
          {posterUrl ? (
            <>
              <div className={`absolute inset-0 shimmer rounded-xl transition-opacity duration-300 ${imageLoaded ? 'opacity-0' : 'opacity-100'}`} />
              <img
                src={posterUrl}
                alt={title}
                className={`w-full h-full object-cover transition-opacity duration-500 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                onLoad={() => setImageLoaded(true)}
              />
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/20 text-xs">No Image</div>
          )}

          {match !== null && (
            <div
              className="absolute top-2 right-2 text-xs font-bold py-1 px-2 rounded-full"
              style={{
                background: 'rgba(0,0,0,0.55)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: 'rgba(255,255,255,0.9)',
              }}
            >
              {match}%
            </div>
          )}

          {/* Progress bar */}
          {isWatched && progressPercent > 0 && (
            <div className="absolute bottom-0 left-0 right-0" style={{ height: '6px', background: 'rgba(0,0,0,0.4)' }}>
              <div style={{ height: '100%', width: `${Math.max(progressPercent, 4)}%`, background: '#e50914', borderRadius: '0 2px 2px 0' }} />
            </div>
          )}
        </div>

        {/* Title below poster */}
        <div
          className="mt-2.5 px-0.5 transition-opacity duration-150"
          style={{ opacity: hovered ? 0 : 1, pointerEvents: 'none' }}
        >
          <h3 className="font-semibold text-sm text-white/90 line-clamp-1 leading-snug">{title}</h3>
          <p className="text-xs text-white/40 mt-0.5">{year}</p>
        </div>
      </div>

      {popup}
    </>
  );
};

export default MediaCard;
