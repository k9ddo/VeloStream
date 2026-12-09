const FANART_KEY = '7054f2ac81f88c1b6dc7831ef76636ba';
const BASE = 'https://webservice.fanart.tv/v3';

// Module-level cache — survives the component lifecycle
const cache = new Map<string, string | null>();
const inFlight = new Map<string, Promise<string | null>>();

function pickBestThumb(arr: { url: string; lang: string }[]): string | null {
  if (!arr?.length) return null;
  return (arr.find(t => t.lang === 'en') ?? arr[0])?.url ?? null;
}

export async function getFanartThumb(
  tmdbId: number,
  mediaType: 'movie' | 'tv',
): Promise<string | null> {
  const key = `${mediaType}-${tmdbId}`;
  if (cache.has(key)) return cache.get(key)!;
  if (inFlight.has(key)) return inFlight.get(key)!;

  const url =
    mediaType === 'movie'
      ? `${BASE}/movies/${tmdbId}?api_key=${FANART_KEY}`
      : `${BASE}/tv/${tmdbId}?api_key=${FANART_KEY}`;

  const promise: Promise<string | null> = fetch(url)
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data) return null;
      // Movies: moviethumb array | TV: tvthumb or showbackground
      const thumb =
        pickBestThumb(data.moviethumb) ??
        pickBestThumb(data.tvthumb) ??
        pickBestThumb(data.showbackground) ??
        null;
      return thumb;
    })
    .catch(() => null)
    .finally(() => inFlight.delete(key));

  inFlight.set(key, promise);
  const result = await promise;
  cache.set(key, result);
  return result;
}
