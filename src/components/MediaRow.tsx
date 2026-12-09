import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Media } from '@/utils/api';
import MediaCard from './MediaCard';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

interface MediaRowProps {
  title: string;
  medias: Media[];
  isLoading?: boolean;
  link?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}

const SKELETON_COUNT = 8;

const MediaRow: React.FC<MediaRowProps> = ({
  title,
  medias,
  isLoading = false,
  link,
  badge,
  action,
}) => {
  return (
    <div className="py-5">
      {/* Row header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <h2 className="text-base md:text-lg font-bold text-white/90 tracking-tight leading-none">
            {title}
          </h2>
          {badge}
        </div>
        <div className="flex items-center gap-3">
          {action}
          {link && (
            <Link
              to={link}
              className="group flex items-center gap-1 text-xs font-semibold text-white/40 hover:text-white/80 transition-colors"
            >
              See all
              <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Carousel */}
      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {[...Array(SKELETON_COUNT)].map((_, i) => (
            <div key={i} className="shrink-0 w-[130px] md:w-[155px]">
              <div className="animate-pulse">
                <div className="shimmer rounded-xl aspect-[2/3]" />
                <div className="mt-2 h-3 shimmer rounded-full w-3/4" />
                <div className="mt-1.5 h-3 shimmer rounded-full w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : medias.length === 0 ? (
        <div className="text-center py-10 text-white/30 text-sm">No results found.</div>
      ) : (
        <Carousel
          opts={{ align: 'start', dragFree: true }}
          className="w-full"
        >
          <CarouselContent className="-ml-2 md:-ml-3">
            {medias.map((media, idx) => (
              <CarouselItem
                key={media.id}
                className="pl-2 md:pl-3 basis-[calc(50%-4px)] sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-1/6"
              >
                <MediaCard media={media} index={idx} />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="left-0 -translate-x-1/2 bg-black/70 border-white/10 text-white hover:bg-black/90 hover:text-white hidden md:flex" />
          <CarouselNext className="right-0 translate-x-1/2 bg-black/70 border-white/10 text-white hover:bg-black/90 hover:text-white hidden md:flex" />
        </Carousel>
      )}
    </div>
  );
};

export default MediaRow;
