import React, { useEffect, useState } from 'react';
import { getTrending, getImageUrl, Media } from '@/utils/api';
import { Play, Info, Star } from 'lucide-react';
import { useDetailsModal } from '@/context/DetailsModalContext';

const Hero: React.FC = () => {
  const [featuredMedia, setFeaturedMedia] = useState<Media | null>(null);
  const [loading, setLoading] = useState(true);
  const { openModal } = useDetailsModal();

  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const data = await getTrending('day');
        // Filter for items with backdrop images
        const withBackdrops = data.results.filter(
          (item) => item.backdrop_path && (item.title || item.name)
        );
        // Select a random item from the top 10
        const randomIndex = Math.floor(Math.random() * Math.min(10, withBackdrops.length));
        setFeaturedMedia(withBackdrops[randomIndex]);
      } catch (error) {
        console.error('Error fetching trending media:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchTrending();
    
    // Refresh the hero every 5 minutes
    const intervalId = setInterval(fetchTrending, 300000);
    
    return () => clearInterval(intervalId);
  }, []);

  if (loading || !featuredMedia) {
    return (
      <div className="w-full h-[80vh] bg-halo-900 animate-pulse flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const backdropUrl = getImageUrl(featuredMedia.backdrop_path, 'original');
  const title = featuredMedia.title || featuredMedia.name || '';
  const mediaType = featuredMedia.media_type || (featuredMedia.first_air_date ? 'tv' : 'movie');
  const releaseYear = featuredMedia.release_date 
    ? new Date(featuredMedia.release_date).getFullYear() 
    : featuredMedia.first_air_date 
    ? new Date(featuredMedia.first_air_date).getFullYear()
    : null;
  
  const handleWatch = () => {
    if (!featuredMedia) return;
    const type = featuredMedia.media_type || (featuredMedia.first_air_date ? 'tv' : 'movie');
    openModal(String(featuredMedia.id), type as 'movie' | 'tv', true);
  };

  const handleDetails = () => {
    if (!featuredMedia) return;
    const mediaType = featuredMedia.media_type || (featuredMedia.first_air_date ? 'tv' : 'movie');
    openModal(String(featuredMedia.id), mediaType as 'movie' | 'tv');
  };

  return (
    <div className="relative w-full overflow-hidden h-[72vh] sm:h-[88vh] md:h-[95vh]" style={{ minHeight: 420 }}>
      {/* Background Image */}
      <div className="absolute inset-0 w-full h-full">
        {/* Side vignette (left) */}
        <div className="absolute inset-0 z-10" style={{ background: 'linear-gradient(to right, rgba(8,12,20,0.95) 0%, rgba(8,12,20,0.7) 40%, rgba(8,12,20,0.1) 80%, transparent 100%)' }} />
        {/* Bottom vignette */}
        <div className="absolute inset-0 z-10" style={{ background: 'linear-gradient(to top, rgba(8,12,20,1) 0%, rgba(8,12,20,0.6) 20%, rgba(8,12,20,0.15) 50%, transparent 100%)' }} />
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={title}
            className="w-full h-full object-cover object-center animate-blur-in"
            style={{ filter: 'saturate(1.1) brightness(0.88)' }}
          />
        )}
      </div>

      {/* Content */}
      <div className="container relative z-20 flex flex-col justify-end h-full pb-14 sm:pb-20 md:pb-28">
        <div className="space-y-4 animate-slide-up max-w-xl">

          {/* Badges row */}
          <div className="flex items-center flex-wrap gap-2">
            {releaseYear && (
              <span
                className="text-xs font-semibold px-3 py-1 rounded-full"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  color: 'rgba(255,255,255,0.85)',
                }}
              >
                {releaseYear}
              </span>
            )}
            {featuredMedia.vote_average > 0 && (
              <span
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full"
                style={{
                  background: 'rgba(250,204,21,0.15)',
                  border: '1px solid rgba(250,204,21,0.25)',
                  color: '#fde68a',
                }}
              >
                <Star className="h-3 w-3 fill-yellow-300 text-yellow-300" />
                {Math.round(featuredMedia.vote_average * 10) / 10}
              </span>
            )}
            <span
              className="capitalize text-xs font-semibold px-3 py-1 rounded-full"
              style={{
                background: 'rgba(168,85,247,0.18)',
                border: '1px solid rgba(168,85,247,0.30)',
                color: '#d8b4fe',
              }}
            >
              {mediaType}
            </span>
          </div>

          {/* Title */}
          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white leading-[1.05] drop-shadow-2xl">
            {title}
          </h1>

          {/* Overview */}
          <p className="text-sm md:text-base text-white/70 line-clamp-3 leading-relaxed max-w-md">
            {featuredMedia.overview}
          </p>

          {/* Action buttons — Netflix-style */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={handleWatch}
              className="flex items-center gap-2 px-7 py-3 rounded-md text-sm font-bold text-black transition-all duration-200 hover:bg-white/85 active:scale-95"
              style={{ background: 'rgba(255,255,255,0.95)' }}
            >
              <Play size={18} className="fill-black" /> Play
            </button>

            <button
              onClick={handleDetails}
              className="flex items-center gap-2 px-7 py-3 rounded-md text-sm font-semibold text-white transition-all duration-200 active:scale-95"
              style={{
                background: 'rgba(109,109,110,0.7)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
              }}
            >
              <Info size={18} /> More Info
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Hero;