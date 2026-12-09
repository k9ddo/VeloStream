import type { VercelRequest, VercelResponse } from '@vercel/node';

// ── Allow-list of upstream hosts ─────────────────────────────────────────────
const ALLOWED_HOSTS = [
  'net22.cc', 'net52.cc',
  'imgcdn.kim', 'img.nfmirrorcdn.top',
  'subscdn.top',          // subtitle files
  'freecdn1.top',         // audio segments
  'freecdn4.top',         // video segments (incl. s21.freecdn4.top etc.)
  'freecdn2.top',
  'freecdn3.top',
  'freecdn5.top',
  'freecdn6.top',
  'nfmirrorcdn.top',
];

function isAllowed(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return ALLOWED_HOSTS.some(a => h === a || h.endsWith('.' + a));
  } catch {
    return false;
  }
}

// ── Resolve a possibly-relative URL against a base ───────────────────────────
function resolve(href: string, base: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith('//')) return 'https:' + href;
  const baseObj = new URL(base);
  if (href.startsWith('/')) return `${baseObj.origin}${href}`;
  // relative path
  const dir = base.substring(0, base.lastIndexOf('/') + 1);
  return dir + href;
}

// ── Check if a URI string has a valid, non-empty hostname ───────────────────
function hasValidHost(uri: string): boolean {
  try {
    const h = new URL(uri).hostname;
    return h.length > 0 && h !== 'localhost';
  } catch {
    return false;
  }
}

// ── Rewrite an M3U8 manifest so every segment/key goes through our proxy ─────
function rewriteM3u8(content: string, originalUrl: string): string {
  return content.split('\n').map(line => {
    const t = line.trim();

    // Rewrite URI= attributes inside tags (e.g. #EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA)
    if (t.startsWith('#')) {
      // Drop entire #EXT-X-MEDIA audio lines whose URI is malformed (e.g. https:///files/...)
      // — hls.js spams ERR_NAME_NOT_RESOLVED for these
      if (t.startsWith('#EXT-X-MEDIA')) {
        const uriMatch = t.match(/URI="([^"]+)"/);
        if (uriMatch) {
          const rawUri = uriMatch[1];
          const abs = resolve(rawUri, originalUrl);
          if (!hasValidHost(abs)) return ''; // drop malformed audio track line
          if (!isAllowed(abs)) return '';    // drop audio track from unknown CDN
        }
      }
      return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
        const abs = resolve(uri, originalUrl);
        if (!hasValidHost(abs)) return `URI=""`; // strip malformed URIs
        return isAllowed(abs)
          ? `URI="/api/nm/proxy?url=${encodeURIComponent(abs)}"`
          : `URI="${uri}"`;
      });
    }

    // Non-comment, non-empty lines are segment URLs
    if (t && !t.startsWith('#')) {
      const abs = resolve(t, originalUrl);
      return isAllowed(abs)
        ? `/api/nm/proxy?url=${encodeURIComponent(abs)}`
        : line;
    }

    return line;
  }).join('\n');
}

// ── Main handler ─────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { url } = req.query as Record<string, string>;

  // CORS pre-flight
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!url) return res.status(400).send('Missing url parameter');
  if (!isAllowed(url)) return res.status(403).send('Host not allowed');

  try {
    const upstream = await fetch(url, {
      headers: {
        'User-Agent':       'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36',
        'Accept':           '*/*',
        'Accept-Language':  'en-US,en;q=0.9',
        'Accept-Encoding':  'identity',          // avoid compressed binary for text rewriting
        'Origin':           'https://net52.cc',
        'Referer':          'https://net52.cc/',
        'Cookie':           'hd=on',
      },
    });

    if (!upstream.ok) {
      console.error(`[nm/proxy] upstream ${upstream.status} for ${url}`);
      return res.status(upstream.status ?? 502).send(`Upstream error: ${upstream.status}`);
    }

    const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
    const isM3u8 = contentType.includes('mpegurl') || /\.m3u8?(\?|$)/i.test(url);

    // Pass relevant upstream headers downstream
    const passthroughHeaders = ['content-length', 'content-type', 'cache-control'];
    for (const h of passthroughHeaders) {
      const v = upstream.headers.get(h);
      if (v) res.setHeader(h, v);
    }

    // For M3U8 text manifests: rewrite segment/key URLs
    if (isM3u8) {
      const text = await upstream.text();
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.removeHeader('content-length'); // length changes after rewrite
      return res.send(rewriteM3u8(text, url));
    }

    // Binary pass-through (TS segments, AAC, images, etc.)
    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.send(buf);

  } catch (err) {
    console.error('[nm/proxy]', err);
    return res.status(502).send(`Proxy error: ${err instanceof Error ? err.message : String(err)}`);
  }
}
