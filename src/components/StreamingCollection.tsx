
import React from 'react';
import type { StreamingCollection as StreamingCollectionType } from '@/utils/collections';
import { getMediaDetails, Media } from '@/utils/api';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { useQuery } from '@tanstack/react-query';
import MediaCard from '@/components/MediaCard';

interface StreamingCollectionProps {
  collection: StreamingCollectionType;
}

const StreamingCollection: React.FC<StreamingCollectionProps> = ({ collection }) => {
  const { data: movies, isLoading } = useQuery({
    queryKey: ['streaming-collection', collection.id],
    queryFn: async () => {
      const promises = collection.movieIds.slice(0, 8).map(id =>
        getMediaDetails(id.toString(), 'movie')
      );
      return Promise.all(promises);
    }
  });
  
  if (isLoading) {
    return (
      <div className="py-5">
        <div className="flex items-center gap-3 mb-3 px-1">
          <div className="shimmer h-5 w-1 rounded-full" />
          <div className="shimmer h-5 w-36 rounded" />
        </div>
        <div className="flex gap-3 overflow-hidden">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="shrink-0 w-[130px] md:w-[155px]">
              <div className="animate-pulse">
                <div className="shimmer rounded-xl aspect-[2/3]" />
                <div className="mt-2 h-3 shimmer rounded-full w-3/4" />
                <div className="mt-1.5 h-3 shimmer rounded-full w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  
  return (
    <div className="py-5">
      {/* Row header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className={`h-5 w-1 ${collection.color} rounded-full`} />
          <h2 className="text-base md:text-lg font-bold text-white/90 tracking-tight leading-none">
            {collection.name}
          </h2>
          <img src={collection.logo} alt={collection.name} className="h-5 object-contain" />
        </div>
      </div>
      
      <Carousel
        opts={{ align: 'start', dragFree: true }}
        className="w-full"
      >
        <CarouselContent className="-ml-2 md:-ml-3">
          {movies && movies.map((movie, idx) => {
            const mediaItem: Media = {
              id: movie.id,
              title: movie.title,
              name: movie.name,
              poster_path: movie.poster_path,
              backdrop_path: movie.backdrop_path,
              overview: movie.overview,
              vote_average: movie.vote_average,
              release_date: movie.release_date,
              first_air_date: movie.first_air_date,
              media_type: 'movie',
              genre_ids: movie.genres?.map((g: { id: number }) => g.id) ?? [],
            };
            return (
              <CarouselItem key={movie.id} className="pl-2 md:pl-3 basis-[calc(50%-4px)] sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6">
                <MediaCard media={mediaItem} index={idx} />
              </CarouselItem>
            );
          })}
        </CarouselContent>
        <CarouselPrevious className="left-0 -translate-x-1/2 bg-black/70 border-white/10 text-white hover:bg-black/90 hover:text-white hidden md:flex" />
        <CarouselNext className="right-0 translate-x-1/2 bg-black/70 border-white/10 text-white hover:bg-black/90 hover:text-white hidden md:flex" />
      </Carousel>
    </div>
  );
};

export default StreamingCollection;
