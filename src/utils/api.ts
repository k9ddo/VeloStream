import { toast } from "@/components/ui/use-toast";

// TMDB API key
const API_KEY = "71fdb081b0133511ac14ac0cc10fd307";
const BASE_URL = "https://api.themoviedb.org/3";

// Types
export interface Media {
  id: number;
  title?: string;
  name?: string;
  poster_path: string;
  backdrop_path: string;
  overview: string;
  vote_average: number;
  release_date?: string;
  first_air_date?: string;
  media_type?: "movie" | "tv";
  genre_ids: number[];
  original_language?: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface MediaDetails extends Media {
  genres: Genre[];
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status: string;
  tagline: string;
  production_companies: {
    id: number;
    name: string;
    logo_path: string | null;
  }[];
  spoken_languages?: { iso_639_1: string; name: string; english_name: string }[];
  created_by?: { id: number; name: string; profile_path: string | null }[];
  networks?: { id: number; name: string; logo_path: string | null }[];
}

export interface SeasonDetails {
  id: number;
  name: string;
  season_number: number;
  episodes: Episode[];
  poster_path: string;
  overview: string;
}

export interface Episode {
  id: number;
  name: string;
  overview: string;
  still_path: string;
  episode_number: number;
  season_number: number;
  air_date: string;
  runtime: number;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface Credits {
  cast: CastMember[];
  crew: CrewMember[];
}

export interface SearchResults {
  page: number;
  results: Media[];
  total_pages: number;
  total_results: number;
}

// Generic fetch function with error handling
const fetchApi = async <T>(endpoint: string): Promise<T> => {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`);
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    return await response.json() as T;
  } catch (error) {
    console.error("API fetch error:", error);
    toast({
      title: "Error",
      description: "Failed to fetch data. Please try again later.",
      variant: "destructive",
    });
    throw error;
  }
};

// Trending
export const getTrending = (timeWindow: "day" | "week" = "week", page: number = 1) => {
  return fetchApi<SearchResults>(`/trending/all/${timeWindow}?api_key=${API_KEY}&page=${page}`);
};

// Popular Movies
export const getPopularMovies = (page: number = 1) => {
  return fetchApi<SearchResults>(`/movie/popular?api_key=${API_KEY}&page=${page}`);
};

// Popular TV Shows
export const getPopularTVShows = (page: number = 1) => {
  return fetchApi<SearchResults>(`/tv/popular?api_key=${API_KEY}&page=${page}`);
};

// Top Rated Movies
export const getTopRatedMovies = (page: number = 1) => {
  return fetchApi<SearchResults>(`/movie/top_rated?api_key=${API_KEY}&page=${page}`);
};

// Top Rated TV Shows
export const getTopRatedTVShows = (page: number = 1) => {
  return fetchApi<SearchResults>(`/tv/top_rated?api_key=${API_KEY}&page=${page}`);
};

// Now Playing Movies
export const getNowPlayingMovies = (page: number = 1) => {
  return fetchApi<SearchResults>(`/movie/now_playing?api_key=${API_KEY}&page=${page}`);
};

// TV Shows Currently Airing
export const getOnAirTVShows = (page: number = 1) => {
  return fetchApi<SearchResults>(`/tv/on_the_air?api_key=${API_KEY}&page=${page}`);
};

// Get Media Details (Movie or TV Show)
export const getMediaDetails = (id: string, type: "movie" | "tv") => {
  return fetchApi<MediaDetails>(`/${type}/${id}?api_key=${API_KEY}`);
};

// Get Season Details
export const getSeasonDetails = (tvId: string, seasonNumber: number) => {
  return fetchApi<SeasonDetails>(`/tv/${tvId}/season/${seasonNumber}?api_key=${API_KEY}`);
};

// Search
export const searchMedia = (query: string, page: number = 1) => {
  return fetchApi<SearchResults>(`/search/multi?api_key=${API_KEY}&query=${encodeURIComponent(query)}&page=${page}`);
};

// Get image URL
export const getImageUrl = (path: string | null, size: "original" | "w500" | "w780" = "w500") => {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
};

// Get movie/TV genres
export const getGenres = async (type: "movie" | "tv") => {
  return fetchApi<{genres: Genre[]}>(`/genre/${type}/list?api_key=${API_KEY}`);
};

// Get recommendations
export const getRecommendations = (id: string, type: "movie" | "tv", page: number = 1) => {
  return fetchApi<SearchResults>(`/${type}/${id}/recommendations?api_key=${API_KEY}&page=${page}`);
};

// Get credits (cast & crew)
export const getCredits = (id: string, type: "movie" | "tv") => {
  return fetchApi<Credits>(`/${type}/${id}/credits?api_key=${API_KEY}`);
};

// Discover media by genre IDs (for recommendations)
export const discoverByGenres = (
  genreIds: number[],
  type: 'movie' | 'tv' = 'movie',
  page = 1,
  language?: string,
) => {
  const genres = genreIds.join(',');
  const langParam = language && language !== 'en' ? `&with_original_language=${language}` : '';
  return fetchApi<SearchResults>(
    `/discover/${type}?api_key=${API_KEY}&with_genres=${genres}&sort_by=popularity.desc&vote_count.gte=10${langParam}&page=${page}`
  );
};

// Discover TV shows with filters
export interface TVDiscoverParams {
  genre?: string;        // TMDB genre id
  country?: string;      // ISO 3166-1 alpha-2
  yearFrom?: string;     // YYYY-MM-DD
  yearTo?: string;       // YYYY-MM-DD
  language?: string;     // ISO 639-1
  sortBy?: string;       // popularity.desc | first_air_date.desc | vote_average.desc
  page?: number;
}

export const discoverTV = (params: TVDiscoverParams) => {
  const p = new URLSearchParams();
  p.set('api_key', API_KEY);
  p.set('sort_by', params.sortBy || 'popularity.desc');
  p.set('page', String(params.page || 1));
  p.set('vote_count.gte', '10');
  if (params.genre) p.set('with_genres', params.genre);
  if (params.country) p.set('with_origin_country', params.country);
  if (params.language) p.set('with_original_language', params.language);
  if (params.yearFrom) p.set('first_air_date.gte', params.yearFrom);
  if (params.yearTo) p.set('first_air_date.lte', params.yearTo);
  return fetchApi<SearchResults>(`/discover/tv?${p.toString()}`);
};

// Discover Movies with filters
export interface MovieDiscoverParams {
  genre?: string;
  country?: string;
  yearFrom?: string;
  yearTo?: string;
  language?: string;
  sortBy?: string;
  page?: number;
}

export const discoverMovies = (params: MovieDiscoverParams) => {
  const p = new URLSearchParams();
  p.set('api_key', API_KEY);
  p.set('sort_by', params.sortBy || 'popularity.desc');
  p.set('page', String(params.page || 1));
  p.set('vote_count.gte', '10');
  if (params.genre) p.set('with_genres', params.genre);
  if (params.country) p.set('with_origin_country', params.country);
  if (params.language) p.set('with_original_language', params.language);
  if (params.yearFrom) p.set('primary_release_date.gte', params.yearFrom);
  if (params.yearTo) p.set('primary_release_date.lte', params.yearTo);
  return fetchApi<SearchResults>(`/discover/movie?${p.toString()}`);
};

// Get available language translations — used to detect real dub availability.
// Languages having a non-empty overview are officially released/dubbed.
export interface ContentTranslation {
  iso_639_1: string;
  english_name: string;
  data: { title?: string; name?: string; overview?: string };
}
export const getContentTranslations = async (
  id: string,
  type: 'movie' | 'tv',
): Promise<ContentTranslation[]> => {
  try {
    const res = await fetch(`${BASE_URL}/${type}/${id}/translations?api_key=${API_KEY}`);
    if (!res.ok) return [];
    const json = await res.json() as { translations: ContentTranslation[] };
    return json.translations ?? [];
  } catch {
    return [];
  }
};

// Returns the YouTube trailer key for a movie or TV show, or null if none found.
// Uses a raw fetch (not fetchApi) to avoid triggering the global error toast.
export const getMediaTrailer = async (id: number, type: 'movie' | 'tv'): Promise<string | null> => {
  try {
    const res = await fetch(`${BASE_URL}/${type}/${id}/videos?api_key=${API_KEY}`);
    if (!res.ok) return null;
    const data = await res.json() as { results: { key: string; site: string; type: string; official: boolean }[] };
    const trailer =
      data.results.find(v => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ??
      data.results.find(v => v.site === 'YouTube' && v.type === 'Trailer') ??
      data.results.find(v => v.site === 'YouTube' && v.type === 'Teaser');
    return trailer?.key ?? null;
  } catch {
    return null;
  }
};
