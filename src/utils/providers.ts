
export interface Provider {
  id: string;
  name: string;
  movieUrl: string;
  tvUrl: string;
  warning?: string;
  script?: string;
  isHLSPlayer?: boolean;
  lang?: string; // ISO 639-1 code for dubbed language
}

// ── Language metadata ────────────────────────────────────────────────────────

/** Human-readable label for each supported language code */
export const LANG_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  ko: 'Korean',
  ja: 'Japanese',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
  zh: 'Chinese',
  pt: 'Portuguese',
  de: 'German',
  it: 'Italian',
  ru: 'Russian',
  tr: 'Turkish',
  bn: 'Bengali',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  pa: 'Punjabi',
  ur: 'Urdu',
  th: 'Thai',
  id: 'Indonesian',
  vi: 'Vietnamese',
  pl: 'Polish',
  nl: 'Dutch',
  sv: 'Swedish',
};

/**
 * Language codes we have actual provider support for (can force audio track).
 * English is always available. All others get lang-param providers.
 */
export const SUPPORTED_DUBBED_LANGS = new Set([
  'en',
  'hi', 'ko', 'ja', 'es', 'fr', 'ar', 'zh', 'pt',
  'de', 'it', 'ru', 'tr', 'bn', 'ta', 'te', 'ml',
  'kn', 'pa', 'ur', 'th', 'id', 'vi', 'pl', 'nl', 'sv',
]);

/** South Asian languages — NetMirror has better coverage for these */
const SOUTH_ASIAN_LANGS = new Set(['hi', 'bn', 'ta', 'te', 'ml', 'kn', 'pa', 'ur']);

/**
 * Returns a list of providers configured for the given language.
 * - 'en' → returns the standard English provider list
 * - any other code → dynamically builds lang-param variants of the multi-lang providers
 */
export const getProvidersForLang = (lang: string): Provider[] => {
  if (lang === 'en' || !lang) return providers;

  const label = LANG_LABELS[lang] ?? lang.toUpperCase();
  const result: Provider[] = [];

  // MultiEmbed supports &lang= documented parameter
  result.push({
    id: `multiembed-${lang}`,
    name: `MultiEmbed (${label})`,
    lang,
    movieUrl: `https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1&lang=${lang}`,
    tvUrl: `https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1&s={season_number}&e={episode_number}&lang=${lang}`,
    warning: `Forces ${label} audio track`,
  });

  // VidSrc.cc v2 supports ?lang=
  result.push({
    id: `vidsrc-cc-${lang}`,
    name: `VidSrc.cc (${label})`,
    lang,
    movieUrl: `https://vidsrc.cc/v2/embed/movie/{tmdb_id}?lang=${lang}`,
    tvUrl: `https://vidsrc.cc/v2/embed/tv/{tmdb_id}/{season_number}/{episode_number}?lang=${lang}`,
    warning: `${label} audio track via vidsrc.cc`,
  });

  // AutoEmbed supports ?lang=
  result.push({
    id: `autoembed-${lang}`,
    name: `AutoEmbed (${label})`,
    lang,
    movieUrl: `https://player.autoembed.cc/embed/movie/{tmdb_id}?lang=${lang}`,
    tvUrl: `https://player.autoembed.cc/embed/tv/{tmdb_id}/{season_number}/{episode_number}?lang=${lang}`,
    warning: `${label} audio if available`,
  });

  // Videasy supports ?lang=
  result.push({
    id: `videasy-${lang}`,
    name: `Videasy (${label})`,
    lang,
    movieUrl: `https://player.videasy.net/movie/{tmdb_id}?lang=${lang}`,
    tvUrl: `https://player.videasy.net/tv/{tmdb_id}/{season_number}/{episode_number}?lang=${lang}`,
    warning: `${label} audio if available`,
  });

  // NetMirror for South Asian languages (specialises in Indian dubs)
  if (SOUTH_ASIAN_LANGS.has(lang)) {
    result.push({
      id: `netmirror-hs-${lang}`,
      name: `NetMirror 🇮🇳 (${label})`,
      lang,
      isHLSPlayer: true,
      movieUrl: `/api/nm/embed?provider=hs&type=movie&id={tmdb_id}&title={title}`,
      tvUrl: `/api/nm/embed?provider=hs&type=tv&id={tmdb_id}&season={season_number}&episode={episode_number}&title={title}`,
      warning: `Hotstar mirror — ${label} & regional dubs`,
    });
  }

  return result.filter(p => isProviderEnabled(p.id));
};

// ── Favorite provider ────────────────────────────────────────────────────────
export const getFavoriteProviderId = (): string => {
  return localStorage.getItem('favoriteProvider') || 'vidsrc';
};

export const setFavoriteProvider = (providerId: string): void => {
  localStorage.setItem('favoriteProvider', providerId);
};

// ── Provider enable / disable ────────────────────────────────────────────────
const DISABLED_KEY = 'halo_disabled_providers';
export const PROVIDERS_CHANGED_EVENT = 'halo_providers_changed';

export function getDisabledProviders(): Set<string> {
  try {
    const raw = localStorage.getItem(DISABLED_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
}

export function setProviderEnabled(id: string, enabled: boolean): void {
  const disabled = getDisabledProviders();
  if (enabled) disabled.delete(id);
  else disabled.add(id);
  localStorage.setItem(DISABLED_KEY, JSON.stringify([...disabled]));
  window.dispatchEvent(new Event(PROVIDERS_CHANGED_EVENT));
}

/**
 * Maps a dynamically-generated lang-variant provider ID back to its base ID
 * so that disabling "multiembed" also disables "multiembed-hi", etc.
 */
function baseId(id: string): string {
  if (/^multiembed-.{2,}$/.test(id)) return 'multiembed';
  if (/^vidsrc-cc-.{2,}$/.test(id))  return 'vidsrc-cc';
  if (/^autoembed-.{2,}$/.test(id))  return 'autoembed';
  if (/^videasy-.{2,}$/.test(id))    return 'videasy';
  if (/^netmirror-hs-.{2,}$/.test(id)) return 'netmirror-hs';
  if (/^netmirror-nf-.{2,}$/.test(id)) return 'netmirror-nf';
  return id;
}

export function isProviderEnabled(id: string): boolean {
  const disabled = getDisabledProviders();
  return !disabled.has(id) && !disabled.has(baseId(id));
}

export function getEnabledProviders(): Provider[] {
  return providers.filter(p => isProviderEnabled(p.id));
}

export const getDefaultProvider = (): Provider => {
  const favoriteId = getFavoriteProviderId();
  const enabled = getEnabledProviders();
  return enabled.find(p => p.id === favoriteId) ?? enabled[0] ?? providers[0];
};

export const providers: Provider[] = [
  {
    id: 'vidsrc',
    name: 'VidSrc ⭐',
    movieUrl: 'https://vidsrc.su/movie/{tmdb_id}',
    tvUrl: 'https://vidsrc.su/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Best server'
  },
  {
    id: 'vidfast', 
    name: 'Vidfast',
    movieUrl: 'https://vidfast.pro/movie/{tmdb_id}',
    tvUrl: 'https://vidfast.pro/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: 'videasy',
    name: 'Videasy',
    movieUrl: 'https://player.videasy.net/movie/{tmdb_id}',
    tvUrl: 'https://player.videasy.net/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: 'embedsu',
    name: 'Embed.su',
    movieUrl: 'https://embed.su/embed/movie/{tmdb_id}',
    tvUrl: 'https://embed.su/embed/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: 'vidsrcvip',
    name: 'VidSrc.vip',
    movieUrl: 'https://vidsrc.vip/embed/movie/{tmdb_id}',
    tvUrl: 'https://vidsrc.vip/embed/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: 'autoembed',
    name: 'AutoEmbed',
    movieUrl: 'https://player.autoembed.cc/embed/movie/{tmdb_id}',
    tvUrl: 'https://player.autoembed.cc/embed/tv/{tmdb_id}/{season_number}/{episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: '2embed',
    name: '2Embed',
    movieUrl: 'https://www.2embed.cc/embed/{tmdb_id}',
    tvUrl: 'https://www.2embed.cc/embedtv/{tmdb_id}&s={season_number}&e={episode_number}',
    warning: 'Use Adblocker'
  },
  {
    id: 'multiembed',
    name: 'MultiEmbed 🌐',
    movieUrl: 'https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1',
    tvUrl: 'https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1&s={season_number}&e={episode_number}',
    warning: 'Multi-language support'
  },
  {
    id: 'netmirror-nf',
    name: 'NetMirror 🎬',
    movieUrl: '/api/nm/embed?provider=nf&type=movie&id={tmdb_id}&title={title}',
    tvUrl: '/api/nm/embed?provider=nf&type=tv&id={tmdb_id}&season={season_number}&episode={episode_number}&title={title}',
    isHLSPlayer: true,
    warning: 'Netflix mirror — direct HLS stream',
  },
  {
    id: 'netmirror-hs',
    name: 'NetMirror 🇮🇳',
    movieUrl: '/api/nm/embed?provider=hs&type=movie&id={tmdb_id}&title={title}',
    tvUrl: '/api/nm/embed?provider=hs&type=tv&id={tmdb_id}&season={season_number}&episode={episode_number}&title={title}',
    isHLSPlayer: true,
    warning: 'Hotstar mirror — Hindi & regional dubs',
  },
];

// Hindi dubbed providers  verified working language-select endpoints
export const hindiProviders: Provider[] = [
  {
    // multiembed has a documented &lang= param that forces Hindi audio
    id: 'multiembed-hi',
    name: 'MultiEmbed Hindi ',
    lang: 'hi',
    movieUrl: 'https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1&lang=hi',
    tvUrl: 'https://multiembed.mov/directstream.php?video_id={tmdb_id}&tmdb=1&s={season_number}&e={episode_number}&lang=hi',
    warning: 'Best Hindi dubbed  forces Hindi audio track',
  },
  {
    // vidsrc.cc (different from vidsrc.su) supports ?lang= for audio selection
    id: 'vidsrc-cc-hi',
    name: 'VidSrc.cc Hindi ',
    lang: 'hi',
    movieUrl: 'https://vidsrc.cc/v2/embed/movie/{tmdb_id}?lang=hi',
    tvUrl: 'https://vidsrc.cc/v2/embed/tv/{tmdb_id}/{season_number}/{episode_number}?lang=hi',
    warning: 'Hindi audio via vidsrc.cc',
  },
  {
    // autoembed supports lang= param
    id: 'autoembed-hi',
    name: 'AutoEmbed Hindi ',
    lang: 'hi',
    movieUrl: 'https://player.autoembed.cc/embed/movie/{tmdb_id}?lang=hi',
    tvUrl: 'https://player.autoembed.cc/embed/tv/{tmdb_id}/{season_number}/{episode_number}?lang=hi',
    warning: 'Hindi audio if available',
  },
  {
    // netmirror-hs specialises in Hindi/regional dubs via our server-side proxy
    id: 'netmirror-hs-hi',
    name: 'NetMirror 🇮🇳 (Hindi)',
    lang: 'hi',
    isHLSPlayer: true,
    movieUrl: '/api/nm/embed?provider=hs&type=movie&id={tmdb_id}&title={title}',
    tvUrl: '/api/nm/embed?provider=hs&type=tv&id={tmdb_id}&season={season_number}&episode={episode_number}&title={title}',
    warning: 'Hotstar mirror — Hindi & regional dubs',
  },
];

// All providers combined
export const allProviders: Provider[] = [...providers, ...hindiProviders];


