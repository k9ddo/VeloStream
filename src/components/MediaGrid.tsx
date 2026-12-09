
import React from 'react';
import { Media } from '@/utils/api';
import MediaCard from './MediaCard';

interface MediaGridProps {
  title: string;
  medias: Media[];
  isLoading?: boolean;
}

const MediaGrid: React.FC<MediaGridProps> = ({ title, medias, isLoading = false }) => {
  return (
    <div className="py-8">
      {title && (
        <h2 className="text-xl font-bold mb-5 text-white/90 tracking-tight">{title}</h2>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))' }}>
          {[...Array(12)].map((_, index) => (
            <div key={index} className="animate-pulse">
              <div className="shimmer rounded-2xl aspect-[2/3]" />
              <div className="mt-2.5 h-3.5 shimmer rounded-full w-3/4" />
              <div className="mt-1.5 h-3 shimmer rounded-full w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {medias.length === 0 ? (
            <div className="text-center py-16 text-white/30 text-sm">No results found.</div>
          ) : (
            <div className="grid gap-4 md:gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))' }}>
              {medias.map((media, index) => (
                <MediaCard key={media.id} media={media} index={index} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MediaGrid;
