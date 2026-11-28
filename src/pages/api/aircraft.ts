// Aircraft around a point. Proxies adsb.lol (no CORS, and an optional API key
// must stay server-side) or a local readsb / tar1090 receiver.
import type { APIRoute } from 'astro';
import { haversineKm } from '../../lib/geo';

export const prerender = false;

const env = (k: string): string | undefined => process.env[k] || (import.meta.env[k] as string | undefined);
const CACHE_MS = 8000;
const cache = new Map<string, { at: number; body: string }>();

const KEEP = [
  'hex', 'flight', 'r', 't', 'desc', 'ownOp', 'alt_baro', 'alt_geom', 'gs', 'track', 'baro_rate', 'geom_rate',
  'squawk', 'emergency', 'category', 'lat', 'lon', 'seen_pos', 'seen', 'dbFlags', 'type',
  'ias', 'tas', 'mach', 'wd', 'ws', 'oat', 'nav_altitude_mcp', 'nav_qnh', 'nav_modes', 'rssi',
] as const;

const json = (body: unknown, status = 200) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export const GET: APIRoute = async ({ url }) => {
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const km = Number(url.searchParams.get('km') ?? 40);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return json({ error: 'lat and lon are required' }, 400);
  }
  if (!Number.isFinite(km) || km <= 0 || km > 400) return json({ error: 'km must be between 1 and 400' }, 400);

  // Two decimals is about 1 km: enough here, and the exact position never leaves the browser.
  const la = Math.round(lat * 100) / 100;
  const lo = Math.round(lon * 100) / 100;
  const key = `${la},${lo},${Math.round(km)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return json(hit.body);

  const feed = env('ADSB_FEED_URL');
  const headers: Record<string, string> = { Accept: 'application/json' };
  let target: string;
  if (feed) {
    target = feed;
  } else {
    const nm = Math.min(250, Math.max(1, Math.ceil(km / 1.852)));
    target = `https://api.adsb.lol/v2/point/${la}/${lo}/${nm}`;
    const apiKey = env('ADSBLOL_API_KEY');
    if (apiKey) headers['x-api-key'] = apiKey;
  }

  let res: Response;
  try {
    res = await fetch(target, { headers, signal: AbortSignal.timeout(10000) });
  } catch {
    return json({ error: 'The aircraft feed did not answer.' }, 502);
  }
  if (res.status === 429) {
    return json({ error: 'Daily request limit reached.', retryAfter: Number(res.headers.get('retry-after')) || null }, 429);
  }
  if (!res.ok) return json({ error: `The aircraft feed answered ${res.status}.` }, 502);

  const data = (await res.json()) as { ac?: any[]; aircraft?: any[]; now?: number };
  const list = data.ac ?? data.aircraft ?? [];
  const ac = [];
  for (const a of list) {
    if (typeof a.lat !== 'number' || typeof a.lon !== 'number') continue;
    if (feed && haversineKm(la, lo, a.lat, a.lon) > km) continue;
    const slim: Record<string, unknown> = {};
    for (const k of KEEP) if (a[k] !== undefined) slim[k] = a[k];
    ac.push(slim);
  }
  const remaining = res.headers.get('x-ratelimit-remaining');
  const limit = res.headers.get('x-ratelimit-limit');
  const body = JSON.stringify({
    now: Date.now(),
    source: feed ? 'local receiver' : 'adsb.lol',
    quota: remaining === null ? null : { remaining: Number(remaining), limit: parseInt(limit ?? '', 10) || null },
    ac,
  });
  cache.set(key, { at: Date.now(), body });
  if (cache.size > 50) cache.delete(cache.keys().next().value!);
  return json(body);
};
