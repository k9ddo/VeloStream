import type { VercelRequest, VercelResponse } from '@vercel/node';

// ── Constants ────────────────────────────────────────────────────────────────
const MAIN_URL = 'https://net22.cc';
const NEW_URL  = 'https://net52.cc';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
// ── Module-level TTL cache (survives across requests while serverless is warm) ───
const TTL_LONG  = 2 * 60 * 60 * 1000;  // 2 hours  — search IDs, episode IDs
const TTL_SHORT = 7 * 60 * 1000;        // 7 minutes — tokens, playlists

const _cache = new Map<string, { val: unknown; exp: number }>();

function cacheGet<T>(key: string): T | null {
  const e = _cache.get(key);
  if (!e || Date.now() > e.exp) { _cache.delete(key); return null; }
  return e.val as T;
}
function cacheSet<T>(key: string, val: T, ttl: number): T {
  _cache.set(key, { val, exp: Date.now() + ttl });
  return val;
}

// Evict expired entries periodically (cap memory)
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of _cache) if (now > v.exp) _cache.delete(k);
}, 10 * 60 * 1000).unref?.();
// ── Provider routing maps ────────────────────────────────────────────────────
// NOTE: /tv/p.php bypass cookie is dead (returns 404). Requests work without it.
const SEARCH_PATH:  Record<string, string> = { nf: '/search.php', hs: '/mobile/hs/search.php', dp: '/mobile/hs/search.php', pv: '/pv/search.php' };
const POST_PATH:    Record<string, string> = { nf: '/post.php',   hs: '/mobile/hs/post.php',   dp: '/mobile/hs/post.php',   pv: '/pv/post.php'   };
const PLAYLIST_PATH:Record<string, string> = { nf: '/playlist.php', hs: '/mobile/hs/playlist.php', dp: '/mobile/hs/playlist.php', pv: '/pv/playlist.php' };

// ── Types ────────────────────────────────────────────────────────────────────
interface SearchResult  { searchResult: Array<{ id: string; t: string }> }
interface EpisodeItem   { id: string; s: string; ep: string }
interface PostData      { status?: string; episodes?: Array<EpisodeItem | null> | null }
interface Source        { file: string; label: string; type: string }
interface Track         { file: string; label: string; kind: string }
interface PlaylistItem  { sources: Source[]; tracks?: Track[] | null }

// ── Shared request helpers ───────────────────────────────────────────────────
const BASE_HEADERS = {
  'User-Agent': UA,
  'X-Requested-With': 'XMLHttpRequest',
  'Referer': `${MAIN_URL}/`,
  'Cookie': 'hd=on',
};

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { headers: { ...BASE_HEADERS }, ...init });
  if (res.status === 429) throw new Error('RATE_LIMITED');
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<T>;
}

// ── 1. Search title → internal NetMirror ID ──────────────────────────────────
async function searchTitle(title: string, provider: string): Promise<string | null> {
  const key = `search:${provider}:${title.toLowerCase()}`;
  const hit = cacheGet<string>(key);
  if (hit) return hit;

  const ts = Math.floor(Date.now() / 1000);
  const path = SEARCH_PATH[provider] ?? SEARCH_PATH.nf;
  const data = await apiFetch<SearchResult>(`${MAIN_URL}${path}?s=${encodeURIComponent(title)}&t=${ts}`);
  const id = data?.searchResult?.[0]?.id ?? null;
  if (id) cacheSet(key, id, TTL_LONG);
  return id;
}

// ── 2. (TV only) Find per-episode ID ──────────────────────────────────
async function getEpisodeId(internalId: string, provider: string, season: number, episode: number): Promise<string> {
  const key = `ep:${provider}:${internalId}:s${season}e${episode}`;
  const hit = cacheGet<string>(key);
  if (hit) return hit;

  try {
    const ts = Math.floor(Date.now() / 1000);
    const data = await apiFetch<PostData>(`${MAIN_URL}${POST_PATH[provider] ?? POST_PATH.nf}?id=${internalId}&t=${ts}`);
    if (data?.status === 'n') return cacheSet(key, internalId, TTL_LONG);
    const ep = (data?.episodes ?? []).find(e => {
      if (!e) return false;
      return (parseInt(e.s.replace(/\D/g, '')) || 1) === season && (parseInt(e.ep.replace(/\D/g, '')) || 1) === episode;
    });
    const id = ep?.id ?? internalId;
    return cacheSet(key, id, TTL_LONG);
  } catch { return internalId; }
}

// ── 3. Optional token from play.php ────────────────────────────────────────
async function getToken(id: string): Promise<string> {
  const key = `token:${id}`;
  const hit = cacheGet<string>(key);
  if (hit) return hit;

  try {
    const res = await fetch(`${MAIN_URL}/play.php`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: `id=${id}`,
    });
    if (res.status === 429) throw new Error('RATE_LIMITED');
    const j = await res.json() as { h?: string };
    const h = j.h ?? '';
    if (h) cacheSet(key, h, TTL_SHORT);
    return h;
  } catch (e) { if ((e as Error).message === 'RATE_LIMITED') throw e; return ''; }
}

// ── 4. Fetch playlist ─────────────────────────────────────────────────────────
async function getPlaylist(provider: string, id: string, title: string): Promise<{ item: PlaylistItem | null; h: string }> {
  const key = `playlist:${provider}:${id}`;
  const hit = cacheGet<{ item: PlaylistItem | null; h: string }>(key);
  if (hit) return hit;

  const ts = Math.floor(Date.now() / 1000);
  let h = '';
  if (provider === 'nf') h = await getToken(id);
  const url = `${NEW_URL}${PLAYLIST_PATH[provider] ?? PLAYLIST_PATH.nf}?id=${id}&t=${encodeURIComponent(title)}${h ? `&h=${encodeURIComponent(h)}` : ''}&tm=${ts}`;
  const list = await apiFetch<PlaylistItem[]>(url);
  const result = { item: list?.[0] ?? null, h };
  cacheSet(key, result, TTL_SHORT);
  return result;
}

// ── ISO 639-1 (2-letter) → ISO 639-2 (3-letter) for HLS LANGUAGE matching ───
const ISO2TO3: Record<string, string> = {
  en:'eng', hi:'hin', ko:'kor', ja:'jpn', es:'spa', fr:'fra', ar:'ara',
  zh:'zho', pt:'por', de:'deu', it:'ita', ru:'rus', tr:'tur', bn:'ben',
  ta:'tam', te:'tel', ml:'mal', kn:'kan', pa:'pan', ur:'urd', th:'tha',
  id:'ind', vi:'vie', pl:'pol', nl:'nld', sv:'swe',
};

// ── HTML embed page with hls.js ──────────────────────────────────────────────
function buildEmbed(m3u8Raw: string, title: string, subs: Track[], lang?: string): string {
  const proxyM3u8  = `/api/nm/proxy?url=${encodeURIComponent(m3u8Raw)}`;
  const targetLang = lang ? (ISO2TO3[lang] ?? lang) : '';
  const subsJson = JSON.stringify(
    subs.map(s => ({
      src:   s.file.startsWith('http') || s.file.startsWith('//') ? s.file : `${NEW_URL}${s.file.replace(/\\/g, '')}`,
      label: s.label,
    })),
  );
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:100%;height:100%;background:#000;overflow:hidden}
  video{width:100%;height:100%;object-fit:contain;display:block}
  #err{display:none;position:fixed;inset:0;flex-direction:column;align-items:center;
       justify-content:center;text-align:center;gap:12px;padding:24px;
       color:#fff;font:14px/1.6 system-ui,sans-serif}
  #err h2{font-size:16px;font-weight:600}
  #err p{opacity:.6;font-size:13px}
</style>
</head><body>
<video id="v" controls autoplay playsinline></video>
<div id="err"><h2>⚠️ Playback Error</h2><p id="em">Stream unavailable. Try another server.</p></div>
<script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.15/dist/hls.min.js"></script>
<script>
(function(){
  var v=document.getElementById('v'),err=document.getElementById('err'),em=document.getElementById('em');
  var src=${JSON.stringify(proxyM3u8)};
  var subs=${subsJson};
  var targetLang=${JSON.stringify(targetLang)};

  function showErr(m){ err.style.display='flex'; if(m) em.textContent=m; }

  function selectAudio(hls){
    if(!targetLang) return;
    var tracks=hls.audioTracks||[];
    var idx=tracks.findIndex(function(t){ return t.lang&&t.lang.toLowerCase()===targetLang.toLowerCase(); });
    if(idx>=0){ hls.audioTrack=idx; }
  }

  if(Hls.isSupported()){
    var hls=new Hls({ maxBufferLength:30, maxMaxBufferLength:90, enableWorker:true });
    hls.loadSource(src);
    hls.attachMedia(v);
    hls.on(Hls.Events.MANIFEST_PARSED,function(){ v.play().catch(function(){}); selectAudio(hls); });
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED,function(){ selectAudio(hls); });
    hls.on(Hls.Events.ERROR,function(e,d){ if(d.fatal) showErr('Stream error ('+d.type+'). Try another server.'); });
  } else if(v.canPlayType('application/vnd.apple.mpegurl')){
    v.src=src;
    v.addEventListener('loadedmetadata',function(){ v.play().catch(function(){}); });
    v.addEventListener('error',function(){ showErr('Playback error on this device.'); });
  } else { showErr('HLS not supported in this browser.'); }

  subs.forEach(function(s){
    var t=document.createElement('track');
    t.kind='captions'; t.src=s.src; t.label=s.label; v.appendChild(t);
  });
})();
</script>
</body></html>`;
}

// ── Error HTML helper ────────────────────────────────────────────────────────
function errPage(msg: string) {
  return `<!DOCTYPE html><html><body style="background:#000;color:#fff;font-family:system-ui,sans-serif;
  display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:24px">
  <div><h2 style="margin-bottom:8px">⚠️ NetMirror</h2><p style="opacity:.6">${msg.replace(/</g,'&lt;')}</p></div>
  </body></html>`;
}

// ── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const q        = req.query as Record<string, string>;
  const provider = q.provider ?? 'nf';
  const type     = q.type ?? 'movie';
  const season   = parseInt(q.season  ?? '1') || 1;
  const episode  = parseInt(q.episode ?? '1') || 1;
  const title    = decodeURIComponent(q.title ?? '');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (!title) {
    return res.status(400).send(errPage('Missing title parameter.'));
  }

  try {
    // 1. Search by title → internal NetMirror ID (no cookie needed)
    const internalId = await searchTitle(title, provider);
    if (!internalId) {
      return res.send(errPage(`"${title}" not found on NetMirror.\nTry a different server.`));
    }

    // 2. For TV: get per-episode ID (falls back gracefully if auth fails)
    const episodeId = (type === 'tv')
      ? await getEpisodeId(internalId, provider, season, episode)
      : internalId;

    // 3. Fetch HLS playlist
    const { item, h } = await getPlaylist(provider, episodeId, title);
    const sources = item?.sources ?? [];

    const best = [...sources].sort((a, b) => (parseInt(b.label) || 0) - (parseInt(a.label) || 0))[0];
    if (!best?.file) {
      return res.send(errPage('No stream found. Content may not be available via NetMirror.'));
    }

    // Substitute real session token into M3U8 URL (playlist always returns in=unknown::kp)
    let m3u8 = best.file.startsWith('http') ? best.file : `${NEW_URL}${best.file}`;
    if (h) m3u8 = m3u8.replace(/[?&]in=[^&]+/, '?' + h);

    const subs  = (item?.tracks ?? []).filter((t): t is Track => !!t && t.kind === 'captions');
    const lang  = q.lang ?? '';

    return res.send(buildEmbed(m3u8, title, subs, lang || undefined));

  } catch (err) {
    console.error('[nm/embed]', err);
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'RATE_LIMITED') {
      return res.status(429).send(errPage('NetMirror rate limit reached. Please wait 2–3 minutes before loading another video.'));
    }
    return res.status(500).send(errPage(`Internal error: ${msg}`));
  }
}
