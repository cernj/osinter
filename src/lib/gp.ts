// CelesTrak GP data (CSV) -> the compact payload the app works with.
// Shared by the server endpoint and the browser fallback.

export const GP_URL = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv';

export const GP_COLS = [
  'OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE',
  'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT',
] as const;
const TEXT = new Set<string>(['OBJECT_NAME', 'OBJECT_ID', 'EPOCH']);

export interface GpPayload { fetched: string; cols: readonly string[]; rows: (string | number)[][] }

export function csvToGp(csv: string, fetched = new Date()): GpPayload {
  const lines = csv.trim().split(/\r?\n/);
  const head = lines[0].split(',');
  const idx = GP_COLS.map((c) => head.indexOf(c));
  if (idx.includes(-1)) throw new Error('unexpected GP column layout');
  const rows: (string | number)[][] = [];
  for (const line of lines.slice(1)) {
    const f = line.split(',');
    if (f.length !== head.length) continue; // a name containing a comma; skip rather than misparse
    rows.push(idx.map((i, k) => (TEXT.has(GP_COLS[k]) ? f[i] : Number(f[i]))));
  }
  if (!rows.length) throw new Error('GP data contained no rows');
  return { fetched: fetched.toISOString(), cols: GP_COLS, rows };
}
