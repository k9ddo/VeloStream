import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCollectionModal } from '@/context/CollectionModalContext';
import { popularCollections, streamingCollections } from '@/utils/collections';
import { getMediaDetails, getImageUrl, Media } from '@/utils/api';
import MediaCard from './MediaCard';

// Skeleton shimmer block
const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`bg-white/10 animate-pulse rounded-lg ${className}`} />
);

const CollectionModal: React.FC = () => {
  const { collectionId, closeCollectionModal } = useCollectionModal();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Resolve collection metadata from either list
  const collection = collectionId
    ? popularCollections.find(c => c.id.toString() === collectionId) ||
      streamingCollections.find(c => c.id === collectionId)
    : null;

  const movieIds: number[] = collection?.movieIds ?? [];
  const title: string = collection?.name ?? '';
  const description: string = (collection as { description?: string })?.description ?? '';

  // Fetch all movie details
  const { data: movies, isLoading } = useQuery<Media[]>({
    queryKey: ['collection-modal-movies', collectionId],
    queryFn: async () => {
      const results = await Promise.all(
        movieIds.map(id => getMediaDetails(id.toString(), 'movie'))
      );
      return results.map(m => ({ ...m, media_type: 'movie' as const }));
    },
    enabled: movieIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Hero backdrop: collection backdrop or first movie's
  const backdropPath =
    (collection as { backdropPath?: string })?.backdropPath ||
    movies?.[0]?.backdrop_path ||
    null;
  const backdropUrl = backdropPath ? getImageUrl(backdropPath, 'original') : null;

  // Lock body scroll while open
  useEffect(() => {
    document.body.style.overflow = collectionId ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [collectionId]);

  // Escape closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeCollectionModal(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeCollectionModal]);

  // Reset scroll when a new collection opens
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [collectionId]);

  if (!collectionId) return null;

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center modal-backdrop-animate"
      style={{ background: 'rgba(0,0,0,0.80)' }}
      onClick={closeCollectionModal}
    >
      <div
        ref={scrollRef}
        className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl no-scrollbar modal-box-animate"
        style={{ background: '#181818' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={closeCollectionModal}
          className="absolute top-4 right-4 z-50 w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
          style={{ background: 'rgba(24,24,24,0.85)', backdropFilter: 'blur(8px)' }}
          aria-label="Close"
        >
          <X size={20} className="text-white" />
        </button>

        {/* Hero */}
        <div className="relative w-full rounded-t-xl overflow-hidden" style={{ aspectRatio: '21/9', maxHeight: 320 }}>
          {backdropUrl ? (
            <img src={backdropUrl} alt={title} className="w-full h-full object-cover object-center" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2a2a2a] to-[#111]" />
          )}
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to top, #181818 0%, rgba(24,24,24,0.5) 50%, transparent 100%)' }}
          />
          <div className="absolute bottom-0 left-0 right-0 px-8 pb-6">
            <h1 className="text-3xl md:text-4xl font-black text-white drop-shadow-lg leading-tight mb-1">
              {title}
            </h1>
            <p className="text-white/50 text-sm">{movieIds.length} Movies</p>
          </div>
        </div>

        {/* Description */}
        {description && (
          <div className="px-8 pt-4 pb-2">
            <p className="text-white/65 text-sm leading-relaxed max-w-3xl">{description}</p>
          </div>
        )}

        <div className="border-t border-white/8 mx-8 mt-4" />

        {/* Movie grid */}
        <div className="px-8 py-6">
          {isLoading ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {Array.from({ length: movieIds.length || 12 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[2/3]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {(movies ?? []).map((media, i) => (
                <MediaCard key={media.id} media={media} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default CollectionModal;
