// Orbital elements for all active satellites, from CelesTrak GP data (CSV, so
// 6-digit catalogue numbers work). CelesTrak asks clients to download once per
// update and to stop on any non-200 answer, so the result is cached here and at
// the CDN, and a failure starts a back-off instead of a retry loop.
import type { APIRoute } from 'astro';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const prerender = false;

const URL_GP = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv';
const UA = 'overhead-tracker/0.1 (personal, non-commercial)';
const TTL_MS = 2 * 60 * 60 * 1000;
const BACKOFF_MS = 60 * 60 * 1000;

const COLS = [
  'OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE',
  'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT',
] as const;
const TEXT = new Set(['OBJECT_NAME', 'OBJECT_ID', 'EPOCH']);

// The raw CSV is also kept on disk so that a server restart (or a dev-server
// module reload) does not trigger another download.
const DISK = join(tmpdir(), 'overhead-gp-active.csv');

let cache: { body: string; at: number } | null = null;
let blockedUntil = 0;

async function fromDisk(): Promise<{ body: string; at: number } | null> {
  try {
    const [info, csv] = await Promise.all([stat(DISK), readFile(DISK, 'utf8')]);
    return { body: toCompact(csv, info.mtime), at: info.mtimeMs };
  } catch {
    return null;
  }
}

function toCompact(csv: string, fetched = new Date()): string {
  const lines = csv.trim().split(/\r?\n/);
  const head = lines[0].split(',');
  const idx = COLS.map((c) => head.indexOf(c));
  if (idx.includes(-1)) throw new Error('unexpected GP column layout');
  const rows = [];
  for (const line of lines.slice(1)) {
    const f = line.split(',');
    if (f.length !== head.length) continue; // a name containing a comma; skip rather than misparse
    rows.push(idx.map((i, k) => (TEXT.has(COLS[k]) ? f[i] : Number(f[i]))));
  }
  return JSON.stringify({ fetched: fetched.toISOString(), cols: COLS, rows });
}

const json = (body: string, status = 200, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'Content-Type': 'application/json', ...extra } });

export const GET: APIRoute = async () => {
  const now = Date.now();
  cache ??= await fromDisk();
  const fresh = cache && now - cache.at < TTL_MS;
  if (!fresh && now >= blockedUntil) {
    try {
      const res = await fetch(URL_GP, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`CelesTrak answered ${res.status}`);
      const csv = await res.text();
      cache = { body: toCompact(csv), at: now };
      await writeFile(DISK, csv).catch(() => {});
    } catch (err) {
      // Serve the previous copy, if any, and leave CelesTrak alone for an hour.
      blockedUntil = now + BACKOFF_MS;
      console.error('[gp]', err);
    }
  }
  if (!cache) return json(JSON.stringify({ error: 'Orbit data is unavailable right now.' }), 503);
  return json(cache.body, 200, {
    'Cache-Control': 'public, max-age=1800, s-maxage=7200, stale-while-revalidate=86400',
  });
};
