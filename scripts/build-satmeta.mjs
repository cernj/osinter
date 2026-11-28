// Builds public/data/satmeta.json: one compact record per on-orbit payload.
// Sources: CelesTrak SATCAT (owner, launch date and site) and GCAT psatcat
// (purpose category, sector, UN registry state, programme, comment).
// Run rarely (the SATCAT changes once or twice a day at most): `npm run data`.
// Local copies can be passed instead of downloading:
//   node scripts/build-satmeta.mjs path/to/satcat.csv path/to/psatcat.tsv
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const UA = 'overhead-tracker/0.1 (personal, non-commercial)';
const SATCAT_URL = 'https://celestrak.org/pub/satcat.csv';
const GCAT_URL = 'https://planet4589.org/space/gcat/tsv/cat/psatcat.tsv';

async function load(path, url) {
  if (path) return readFile(path, 'utf8');
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}; not retrying`);
  return res.text();
}

const [satcatPath, gcatPath] = process.argv.slice(2);
const [satcat, gcat] = await Promise.all([load(satcatPath, SATCAT_URL), load(gcatPath, GCAT_URL)]);

// GCAT: #JCAT Piece Name LDate ... Program(8) ... Class(12) Category(13) ... UNState(17) ... Comment(27)
const g = new Map();
let gcatUpdated = '';
for (const line of gcat.split('\n')) {
  if (line.startsWith('# Updated')) gcatUpdated = line.slice(10).trim();
  if (!line || line.startsWith('#')) continue;
  const f = line.split('\t').map((s) => s.trim());
  const m = /^S0*(\d+)$/.exec(f[0]);
  if (!m) continue;
  const clean = (s) => (s && s !== '-' ? s : '');
  g.set(Number(m[1]), [clean(f[13]), clean(f[12]), clean(f[17]), clean(f[8]), clean(f[27])]);
}

// SATCAT CSV has no quoted commas in the columns used here, but names can be quoted.
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const lines = satcat.split('\n').filter(Boolean);
const head = parseCsvLine(lines[0]);
const col = (n) => head.indexOf(n);
const [iId, iType, iOwner, iLaunch, iSite, iDecay] =
  ['NORAD_CAT_ID', 'OBJECT_TYPE', 'OWNER', 'LAUNCH_DATE', 'LAUNCH_SITE', 'DECAY_DATE'].map(col);

const sats = {};
let n = 0;
for (const line of lines.slice(1)) {
  const f = parseCsvLine(line);
  if (f[iDecay] || f[iType] !== 'PAY') continue;
  const id = Number(f[iId]);
  const [cat, cls, state, program, comment] = g.get(id) ?? ['', '', '', '', ''];
  sats[id] = [f[iOwner], f[iLaunch], f[iSite], cat, cls, state, program, comment];
  n++;
}

await mkdir('public/data', { recursive: true });
await writeFile(
  'public/data/satmeta.json',
  JSON.stringify({
    generated: new Date().toISOString(),
    gcatUpdated,
    fields: ['owner', 'launchDate', 'launchSite', 'category', 'class', 'unState', 'programme', 'comment'],
    sats,
  }),
);
console.log(`satmeta.json: ${n} payloads, ${[...Object.values(sats)].filter((s) => s[3]).length} with a GCAT purpose`);
