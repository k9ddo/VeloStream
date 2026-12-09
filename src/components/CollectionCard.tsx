import React, { useEffect, useState } from 'react';
import { Collection } from '@/utils/collections';
import { getImageUrl, getMediaDetails } from '@/utils/api';
import { useCollectionModal } from '@/context/CollectionModalContext';

interface CollectionCardProps {
  collection: Collection;
}

const CollectionCard: React.FC<CollectionCardProps> = ({ collection }) => {
  const { openCollectionModal } = useCollectionModal();
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(null);
  
  useEffect(() => {
    const fetchFirstMovieBackdrop = async () => {
      if (collection.movieIds.length > 0) {
        try {
          const firstMovie = await getMediaDetails(collection.movieIds[0].toString(), 'movie');
          if (firstMovie.backdrop_path) {
            setBackgroundImageUrl(getImageUrl(firstMovie.backdrop_path, 'original'));
          }
        } catch (error) {
          console.error('Error fetching first movie backdrop:', error);
        }
      }
    };

    fetchFirstMovieBackdrop();
  }, [collection.movieIds]);
  
  const handleClick = () => {
    openCollectionModal(collection.id.toString());
  };
  
  return (
    <div 
      className="relative h-40 overflow-hidden rounded-xl group cursor-pointer transition-transform hover:scale-[1.02] duration-300"
      onClick={handleClick}
    >
      {/* Background image */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30 z-10"></div>
        {backgroundImageUrl && (
          <img 
            src={backgroundImageUrl}
            alt={collection.name}
            className="w-full h-full object-cover object-center"
          />
        )}
      </div>
      
      {/* Content */}
      <div className="relative z-20 h-full flex flex-col justify-end p-4">
        <h3 className="text-white text-lg font-bold">{collection.name}</h3>
        <p className="text-white/70 text-sm mt-1 line-clamp-1">{collection.movieIds.length} Movies</p>
      </div>
    </div>
  );
};

export default CollectionCard;
