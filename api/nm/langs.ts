// GET /api/nm/langs?provider=nf&type=movie&id={tmdb_id}&title={encoded_title}
// Returns: { langs: [{ code: "en", name: "English" }, ...] }
//
// Runs the full NetMirror flow, fetches the M3U8, and parses
// #EXT-X-MEDIA:TYPE=AUDIO tags to discover actual available audio tracks.
// This is the only reliable way — the playlist JSON has no language field.

import type { VercelRequest, VercelResponse } from '@vercel/node';

const MAIN_URL = 'https://net22.cc';
const NEW_URL  = 'https://net52.cc';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

// NOTE: /tv/p.php bypass is dead. hd=on is all we need.
const BASE_HDR = { 'User-Agent':UA, 'X-Requested-With':'XMLHttpRequest', 'Referer':`${MAIN_URL}/`, 'Cookie':'hd=on' };

const SEARCH_PATH:  Record<string,string> = { nf:'/search.php', hs:'/mobile/hs/search.php', dp:'/mobile/hs/search.php', pv:'/pv/search.php' };
const POST_PATH:    Record<string,string> = { nf:'/post.php',   hs:'/mobile/hs/post.php',   dp:'/mobile/hs/post.php',   pv:'/pv/post.php'   };
const PLAYLIST_PATH:Record<string,string> = { nf:'/playlist.php', hs:'/mobile/hs/playlist.php', dp:'/mobile/hs/playlist.php', pv:'/pv/playlist.php' };

async function searchTitle(title: string, provider: string): Promise<string | null> {
  const ts = Math.floor(Date.now() / 1000);
  const res = await fetch(`${MAIN_URL}${SEARCH_PATH[provider] ?? SEARCH_PATH.nf}?s=${encodeURIComponent(title)}&t=${ts}`, { headers: BASE_HDR });
  const data = await res.json() as { searchResult: Array<{ id: string }> };
  return data?.searchResult?.[0]?.id ?? null;
}

async function getEpisodeId(internalId: string, provider: string, season: number, episode: number): Promise<string> {
  try {
    const ts = Math.floor(Date.now() / 1000);
    const res = await fetch(`${MAIN_URL}${POST_PATH[provider] ?? POST_PATH.nf}?id=${internalId}&t=${ts}`, { headers: BASE_HDR });
    const data = await res.json() as { status?: string; episodes?: Array<{ id: string; s: string; ep: string } | null> | null };
    if (data?.status === 'n') return internalId;
    const ep = (data?.episodes ?? []).find(e => e && (parseInt(e.s.replace(/\D/g,''))||1)===season && (parseInt(e.ep.replace(/\D/g,''))||1)===episode);
    return ep?.id ?? internalId;
  } catch { return internalId; }
}

async function getPlaylistM3u8(provider: string, id: string, title: string): Promise<string | null> {
  const ts = Math.floor(Date.now() / 1000);
  // Optional token from play.php (step 2 is dead, but step 1 still works)
  let h = '';
  if (provider === 'nf') {
    try {
      const r = await fetch(`${MAIN_URL}/play.php`, { method:'POST', headers:{...BASE_HDR,'Content-Type':'application/x-www-form-urlencoded'}, body:`id=${id}` });
      const j = await r.json() as { h?: string };
      h = j.h ?? '';
    } catch {}
  }
  const url = `${NEW_URL}${PLAYLIST_PATH[provider] ?? PLAYLIST_PATH.nf}?id=${id}&t=${encodeURIComponent(title)}${h?`&h=${encodeURIComponent(h)}`:''}&tm=${ts}`;
  const res = await fetch(url, { headers: BASE_HDR });
  const playlist = await res.json() as Array<{ sources: Array<{ file: string; label: string }> }>;
  const sources = playlist?.[0]?.sources ?? [];
  const best = [...sources].sort((a,b)=>(parseInt(b.label)||0)-(parseInt(a.label)||0))[0];
  if (!best?.file) return null;
  let m3u8 = best.file.startsWith('http') ? best.file : `${NEW_URL}${best.file}`;
  // Substitute real session token — playlist always returns in=unknown::kp
  if (h) m3u8 = m3u8.replace(/[?&]in=[^&]+/, '?' + h);
  return m3u8;
}

// ── ISO 639-2 (3-letter) → ISO 639-1 (2-letter) ─────────────────────────────
// NetMirror manifests use 3-letter codes (eng, hin, kor…)
const ISO3TO2: Record<string, string> = {
  eng:'en', hin:'hi', kor:'ko', jpn:'ja', spa:'es', fra:'fr', ara:'ar',
  zho:'zh', por:'pt', deu:'de', ita:'it', rus:'ru', tur:'tr', ben:'bn',
  tam:'ta', tel:'te', mal:'ml', kan:'kn', pan:'pa', urd:'ur', tha:'th',
  ind:'id', vie:'vi', pol:'pl', nld:'nl', swe:'sv',
};

function langName(code2: string): string {
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code2) ?? code2; }
  catch { return code2; }
}

// ── Parse HLS master manifest for #EXT-X-MEDIA:TYPE=AUDIO tracks ────────────
interface AudioTrack { code: string; name: string }

function parseAudioTracks(m3u8: string): AudioTrack[] {
  const seen = new Set<string>();
  const tracks: AudioTrack[] = [];

  for (const line of m3u8.split('\n')) {
    if (!line.includes('TYPE=AUDIO')) continue;

    const langMatch = line.match(/LANGUAGE="([^"]+)"/i);
    const nameMatch = line.match(/\bNAME="([^"]+)"/i);

    const rawCode  = langMatch?.[1]?.toLowerCase() ?? '';
    const rawName  = nameMatch?.[1] ?? '';

    // Map 3→2 letter; fall back to raw if already 2-letter or unknown
    const code2 = rawCode.length === 3 ? (ISO3TO2[rawCode] ?? rawCode) : rawCode.split('-')[0];

    if (!code2 || seen.has(code2)) continue;
    seen.add(code2);

    tracks.push({ code: code2, name: rawName || langName(code2) });
  }

  return tracks;
}

// ── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1800'); // 10-min CDN cache

  const q = req.query as Record<string,string>;
  const provider = q.provider ?? 'nf';
  const type     = q.type  ?? 'movie';
  const season   = parseInt(q.season  ?? '1') || 1;
  const episode  = parseInt(q.episode ?? '1') || 1;
  const title    = decodeURIComponent(q.title ?? '');

  if (!title) return res.status(400).json({ error: 'Missing title' });

  try {
    const internalId = await searchTitle(title, provider);
    if (!internalId) return res.json({ langs: [] });

    const episodeId = type === 'tv'
      ? await getEpisodeId(internalId, provider, season, episode)
      : internalId;

    const m3u8Url = await getPlaylistM3u8(provider, episodeId, title);
    if (!m3u8Url) return res.json({ langs: [] });

    // Fetch the master manifest with correct headers
    const m3u8Res = await fetch(m3u8Url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Android 10) AppleWebKit/537.36 Chrome/122 Mobile Safari/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'identity',
        'Referer': 'https://net52.cc/',
        'Cookie': 'hd=on',
      },
    });

    if (!m3u8Res.ok) return res.json({ langs: [] });

    const m3u8Text = await m3u8Res.text();
    const tracks = parseAudioTracks(m3u8Text);
    return res.json({ langs: tracks });

  } catch (err) {
    console.error('[nm/langs]', err);
    return res.status(500).json({ error: String(err), langs: [] });
  }
}
