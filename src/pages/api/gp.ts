// Orbital elements for all active satellites, from CelesTrak GP data (CSV, so
// 6-digit catalogue numbers work). CelesTrak asks clients to download once per
// update and to stop on any non-200 answer, so the result is cached here and at
// the CDN, and a failure starts a back-off instead of a retry loop.
import type { APIRoute } from 'astro';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { csvToGp, GP_URL } from '../../lib/gp';

export const prerender = false;

const UA = 'overhead-tracker/0.1 (personal, non-commercial)';
const TTL_MS = 2 * 60 * 60 * 1000;
const BACKOFF_MS = 60 * 60 * 1000;

// The raw CSV is also kept on disk so that a server restart (or a dev-server
// module reload) does not trigger another download.
const DISK = join(tmpdir(), 'overhead-gp-active.csv');

let cache: { body: string; at: number } | null = null;
let blockedUntil = 0;
let lastError = '';

async function fromDisk(): Promise<{ body: string; at: number } | null> {
  try {
    const [info, csv] = await Promise.all([stat(DISK), readFile(DISK, 'utf8')]);
    return { body: toCompact(csv, info.mtime), at: info.mtimeMs };
  } catch {
    return null;
  }
}

const toCompact = (csv: string, fetched = new Date()) => JSON.stringify(csvToGp(csv, fetched));

const json = (body: string, status = 200, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'Content-Type': 'application/json', ...extra } });

export const GET: APIRoute = async () => {
  const now = Date.now();
  cache ??= await fromDisk();
  const fresh = cache && now - cache.at < TTL_MS;
  if (!fresh && now >= blockedUntil) {
    try {
      const res = await fetch(GP_URL, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`CelesTrak answered ${res.status}`);
      const csv = await res.text();
      cache = { body: toCompact(csv), at: now };
      await writeFile(DISK, csv).catch(() => {});
    } catch (err) {
      // Serve the previous copy, if any, and leave CelesTrak alone for an hour.
      blockedUntil = now + BACKOFF_MS;
      lastError = err instanceof Error ? err.message : String(err);
      console.error('[gp]', err);
    }
  }
  // No copy at all: say why, so the browser can fall back to fetching the data itself.
  if (!cache) return json(JSON.stringify({ error: 'Orbit data is unavailable right now.', detail: lastError }), 503, { 'Cache-Control': 'no-store' });
  return json(cache.body, 200, {
    'Cache-Control': 'public, max-age=1800, s-maxage=7200, stale-while-revalidate=86400',
  });
};
