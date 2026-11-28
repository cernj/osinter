import { bearingDeg, compass, destination, elevationDeg, haversineKm, routeLooksWrong } from '../lib/geo';
import { CONSTELLATION_ARTICLES, LAUNCH_SITES, owner, purpose, sector } from '../lib/codes';
import { elevationOf, parseGp, view, type Sat, type SatView } from '../lib/sats';

// ---------- types ----------

interface Aircraft {
  hex: string; flight?: string; r?: string; t?: string; desc?: string; ownOp?: string;
  alt_baro?: number | 'ground'; alt_geom?: number; gs?: number; track?: number;
  baro_rate?: number; geom_rate?: number; squawk?: string; emergency?: string;
  category?: string; lat: number; lon: number; seen_pos?: number; dbFlags?: number;
}
interface AcView {
  ac: Aircraft; lat: number; lon: number; distKm: number; bearing: number; el: number; altM: number | null;
}
interface Airport { iata_code: string; icao_code: string; name: string; municipality: string; country_name: string; latitude: number; longitude: number }
interface Route { origin: Airport; destination: Airport; airline?: { name: string } }
interface AcInfo { type?: string; icao_type?: string; manufacturer?: string; registration?: string; registered_owner?: string; registered_owner_country_name?: string }
interface Photo { src: string; link: string; photographer: string }
interface Wiki { title: string; extract: string; url: string; image?: string; scope: 'satellite' | 'constellation' }
type Meta = [owner: string, launch: string, site: string, cat: string, cls: string, state: string, programme: string, comment: string];
interface Settings { lat: number | null; lon: number | null; radiusKm: number; minEl: number; intervalS: number; hideStarlink: boolean }

// ---------- state ----------

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const KEY = 'overhead.settings.v1';
const settings: Settings = {
  lat: null, lon: null, radiusKm: 40, minEl: 30, intervalS: 20, hideStarlink: false,
  ...JSON.parse(localStorage.getItem(KEY) ?? '{}'),
};
const save = () => localStorage.setItem(KEY, JSON.stringify(settings));

let aircraft: Aircraft[] = [];
let aircraftAt = 0;
let acStatus = '';
let acViews: AcView[] = [];
let quota: { remaining: number; limit: number | null } | null = null;

let catalogue: Sat[] = [];
let satMeta: Record<string, Meta> = {};
let satStatus = 'Loading orbits…';
const candidates = new Map<number, Sat>();
let sweepPos = 0;
let satViews: SatView[] = [];

let selected: { kind: 'ac' | 'sat'; id: string } | null = null;

const routes = new Map<string, Route | null>(JSON.parse(sessionStorage.getItem('overhead.routes') ?? '[]'));
const routeQueue: string[] = [];
const acInfo = new Map<string, AcInfo | null>();
const photos = new Map<string, Photo | null>();
const wiki = new Map<number, Wiki | null>();

// ---------- helpers ----------

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const nf = (n: number, d = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
const safeUrl = (u: unknown) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
const callsign = (a: Aircraft) => (a.flight ?? '').trim();
const observer = () => ({ lat: settings.lat!, lon: settings.lon! });
const hasLocation = () => settings.lat !== null && settings.lon !== null;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

// ---------- aircraft ----------

async function pollAircraft() {
  if (!hasLocation() || document.hidden) return;
  try {
    // Only a position rounded to two decimals (about 1 km) leaves the browser.
    const res = await fetch(`/api/aircraft?lat=${settings.lat!.toFixed(2)}&lon=${settings.lon!.toFixed(2)}&km=${settings.radiusKm}`);
    const data = await res.json();
    if (!res.ok) {
      acStatus = data.error ?? 'Aircraft feed error.';
      if (res.status === 429) acStatus += ' Aircraft updates resume when the quota resets (00:00 UTC).';
      return;
    }
    aircraft = (data.ac as Aircraft[]).filter((a) => a.alt_baro !== 'ground' && !/^C/.test(a.category ?? ''));
    aircraftAt = Date.now();
    quota = data.quota;
    acStatus = '';
    for (const a of aircraft) {
      const cs = callsign(a);
      if (cs && !routes.has(cs) && !routeQueue.includes(cs)) routeQueue.push(cs);
    }
  } catch {
    acStatus = 'Aircraft feed unreachable.';
  }
}

function computeAircraft(now: number) {
  const { lat, lon } = observer();
  const age = Math.min(90, (now - aircraftAt) / 1000);
  acViews = aircraft.map((ac) => {
    // Dead reckoning between polls so the picture moves smoothly.
    let pLat = ac.lat;
    let pLon = ac.lon;
    if (ac.gs && ac.track !== undefined) {
      const km = (ac.gs * 1.852 * (age + (ac.seen_pos ?? 0))) / 3600;
      [pLat, pLon] = destination(ac.lat, ac.lon, ac.track, km);
    }
    const altFt = ac.alt_geom ?? (typeof ac.alt_baro === 'number' ? ac.alt_baro : null);
    const altM = altFt === null ? null : altFt * 0.3048;
    const distKm = haversineKm(lat, lon, pLat, pLon);
    return { ac, lat: pLat, lon: pLon, distKm, bearing: bearingDeg(lat, lon, pLat, pLon), el: elevationDeg(distKm, altM ?? 0), altM };
  });
  acViews = acViews.filter((v) => v.distKm <= settings.radiusKm * 1.1).sort((a, b) => b.el - a.el);
}

async function drainRouteQueue() {
  const cs = routeQueue.shift();
  if (!cs) return;
  const data = await getJson<{ response: { flightroute?: Route } }>(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`);
  routes.set(cs, data?.response?.flightroute ?? null);
  sessionStorage.setItem('overhead.routes', JSON.stringify([...routes].slice(-300)));
}

function routeFor(v: AcView): { route: Route; doubtful: boolean } | null {
  const r = routes.get(callsign(v.ac));
  if (!r?.origin || !r.destination) return null;
  const doubtful = routeLooksWrong(v.lat, v.lon, r.origin.latitude, r.origin.longitude, r.destination.latitude, r.destination.longitude);
  return { route: r, doubtful };
}

// ---------- satellites ----------

async function loadSatellites() {
  const [gp, meta] = await Promise.all([
    getJson<{ fetched: string; cols: string[]; rows: (string | number)[][] }>('/api/gp'),
    getJson<{ sats: Record<string, Meta> }>('/data/satmeta.json'),
  ]);
  satMeta = meta?.sats ?? {};
  if (!gp?.rows) {
    satStatus = 'Orbit data is unavailable right now.';
    return;
  }
  catalogue = parseGp(gp);
  satStatus = '';
  if (hasLocation()) sweep(true);
}

/** Refresh the set of satellites near or above the elevation threshold. */
function sweep(full: boolean) {
  if (!catalogue.length || !hasLocation()) return;
  const now = new Date();
  const obs = observer();
  // A low satellite climbs a few degrees in the ten seconds between two visits.
  const threshold = settings.minEl - 12;
  const n = full ? catalogue.length : Math.ceil(catalogue.length / 10);
  if (full) candidates.clear();
  for (let i = 0; i < n; i++) {
    const sat = catalogue[(sweepPos + i) % catalogue.length];
    const el = elevationOf(sat, obs, now);
    if (el !== null && el >= threshold) candidates.set(sat.id, sat);
    else candidates.delete(sat.id);
  }
  sweepPos = (sweepPos + n) % catalogue.length;
}

function computeSatellites(now: number) {
  const when = new Date(now);
  const obs = observer();
  satViews = [];
  for (const sat of candidates.values()) {
    if (settings.hideStarlink && sat.name.startsWith('STARLINK')) continue;
    const v = view(sat, obs, when);
    if (v && v.el >= settings.minEl) satViews.push(v);
  }
  satViews.sort((a, b) => b.el - a.el);
}

async function loadWiki(sat: Sat) {
  if (wiki.has(sat.id)) return;
  wiki.set(sat.id, null);
  const api = 'https://www.wikidata.org/w/api.php?format=json&origin=*';
  let title: string | undefined;
  let scope: Wiki['scope'] = 'satellite';
  const found = await getJson<any>(`${api}&action=query&list=search&srsearch=${encodeURIComponent(`haswbstatement:P377=${sat.id}`)}`);
  const qid = found?.query?.search?.[0]?.title;
  if (qid) {
    const ent = await getJson<any>(`${api}&action=wbgetentities&ids=${qid}&props=sitelinks&sitefilter=enwiki`);
    title = ent?.entities?.[qid]?.sitelinks?.enwiki?.title;
  }
  if (!title) {
    title = CONSTELLATION_ARTICLES.find(([re]) => re.test(sat.name))?.[1];
    scope = 'constellation';
  }
  if (!title) return;
  const sum = await getJson<any>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  if (!sum?.extract) return;
  wiki.set(sat.id, {
    title: sum.title, extract: sum.extract, scope,
    url: safeUrl(sum.content_urls?.desktop?.page), image: safeUrl(sum.thumbnail?.source) || undefined,
  });
  if (selected?.kind === 'sat' && selected.id === String(sat.id)) renderDetailStatic();
}

async function loadAircraftExtras(hex: string) {
  if (!acInfo.has(hex)) {
    acInfo.set(hex, null);
    const d = await getJson<{ response: { aircraft?: AcInfo } }>(`https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(hex)}`);
    acInfo.set(hex, d?.response?.aircraft ?? null);
  }
  if (!photos.has(hex)) {
    photos.set(hex, null);
    // Planespotters terms: fetch in the browser, credit the photographer, link back, never store the image.
    const d = await getJson<any>(`https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(hex)}`);
    const p = d?.photos?.[0];
    const src = safeUrl(p?.thumbnail_large?.src) || safeUrl(p?.thumbnail?.src);
    if (src && safeUrl(p.link)) photos.set(hex, { src, link: p.link, photographer: String(p.photographer ?? '') });
  }
  if (selected?.kind === 'ac' && selected.id === hex) renderDetailStatic();
}

// ---------- rendering ----------

function renderStatus() {
  const parts: string[] = [];
  if (!hasLocation()) parts.push('Set your location to start.');
  else {
    parts.push(`${nf(settings.lat!, 2)}°, ${nf(settings.lon!, 2)}°`);
    if (acStatus) parts.push(acStatus);
    else if (aircraftAt) parts.push(`aircraft updated ${Math.round((Date.now() - aircraftAt) / 1000)} s ago`);
    if (quota) parts.push(`adsb.lol quota ${quota.remaining}${quota.limit ? `/${quota.limit}` : ''} left today`);
    if (satStatus) parts.push(satStatus);
    if (document.hidden) parts.push('paused');
  }
  $('status').textContent = parts.join(' · ');
}

const isSel = (kind: 'ac' | 'sat', id: string | number) => selected?.kind === kind && selected.id === String(id);

function renderAircraftList() {
  $('ac-count').textContent = hasLocation() ? `${acViews.length} within ${settings.radiusKm} km` : '';
  if (!hasLocation()) return;
  if (!acViews.length) {
    $('ac-list').innerHTML = `<p class="empty">${esc(acStatus || (aircraftAt ? 'No aircraft in range right now.' : 'Loading aircraft…'))}</p>`;
    return;
  }
  const head = `<div class="row head"><span>Flight</span><span>Probable route</span><span class="num">Altitude</span><span class="num">Position</span><span class="num">Speed</span></div>`;
  $('ac-list').innerHTML = head + acViews.map((v) => {
    const a = v.ac;
    const rt = routeFor(v);
    const routeTxt = rt
      ? `${esc(rt.route.origin.iata_code || rt.route.origin.icao_code)} → ${esc(rt.route.destination.iata_code || rt.route.destination.icao_code)}${rt.doubtful ? '<span class="badge warn" title="The aircraft is far from the direct path of this route">doubtful</span>' : ''}`
      : routes.has(callsign(a)) || !callsign(a) ? '<span class="sub">unknown</span>' : '<span class="sub">…</span>';
    const routeSub = rt ? `${esc(rt.route.origin.municipality)} → ${esc(rt.route.destination.municipality)}` : '';
    const vr = a.baro_rate ?? a.geom_rate ?? 0;
    const trend = vr > 300 ? ' ↑' : vr < -300 ? ' ↓' : '';
    return `<button type="button" class="row${isSel('ac', a.hex) ? ' sel' : ''}" data-kind="ac" data-id="${esc(a.hex)}">
      <span><span class="name">${esc(callsign(a) || a.r || a.hex.toUpperCase())}${(a.dbFlags ?? 0) & 1 ? '<span class="badge mil">MIL</span>' : ''}${a.emergency && a.emergency !== 'none' ? `<span class="badge warn">${esc(a.emergency)}</span>` : ''}${v.el >= 60 ? '<span class="badge over">overhead</span>' : ''}</span>
        <span class="sub">${esc([a.t, a.r].filter(Boolean).join(' · ') || 'type unknown')}</span></span>
      <span><span class="name">${routeTxt}</span><span class="sub">${routeSub}</span></span>
      <span class="num">${v.altM === null ? 'n/a' : `${nf(v.altM)} m${trend}`}<small>${v.altM === null ? '' : `${nf(v.altM / 0.3048)} ft`}</small></span>
      <span class="num">${nf(v.distKm, 1)} km ${compass(v.bearing)}<small>${nf(v.el)}° up</small></span>
      <span class="num">${a.gs === undefined ? 'n/a' : `${nf(a.gs * 1.852)} km/h`}<small>${a.track === undefined ? '' : `→ ${compass(a.track)} ${nf(a.track)}°`}</small></span>
    </button>`;
  }).join('');
}

function renderSatelliteList() {
  $('sat-count').textContent = hasLocation() && catalogue.length ? `${satViews.length} above ${settings.minEl}° of ${nf(catalogue.length)} tracked` : '';
  if (!hasLocation()) return;
  if (!satViews.length) {
    $('sat-list').innerHTML = `<p class="empty">${esc(satStatus || 'No satellites above the threshold right now.')}</p>`;
    return;
  }
  const head = `<div class="row head"><span>Satellite</span><span>Purpose</span><span class="num">Altitude</span><span class="num">Position</span><span class="num">Speed</span></div>`;
  $('sat-list').innerHTML = head + satViews.slice(0, 150).map((v) => {
    const m = satMeta[v.sat.id];
    const o = owner(m?.[0]);
    return `<button type="button" class="row${isSel('sat', v.sat.id) ? ' sel' : ''}" data-kind="sat" data-id="${v.sat.id}">
      <span><span class="name">${esc(v.sat.name)}${v.el >= 80 ? '<span class="badge over">overhead</span>' : ''}</span>
        <span class="sub">${o.flag} ${esc(o.name)}</span></span>
      <span><span class="name" style="font-weight:400">${esc(purpose(m?.[3]) || 'Not catalogued')}</span><span class="sub">${esc(sector(m?.[4]))}</span></span>
      <span class="num">${nf(v.altKm)} km<small>${nf(v.rangeKm)} km away</small></span>
      <span class="num">${nf(v.el)}° up<small>${compass(v.az)} ${nf(v.az)}°</small></span>
      <span class="num">${nf(v.speedKms, 2)} km/s<small>→ ${compass(v.heading)}</small></span>
    </button>`;
  }).join('') + (satViews.length > 150 ? `<p class="empty">${satViews.length - 150} more not shown. Raise the elevation threshold to narrow the list.</p>` : '');
}

function domeXY(az: number, el: number): [number, number] {
  const r = ((90 - Math.max(0, el)) / 90) * 170;
  const a = (az * Math.PI) / 180;
  return [200 - r * Math.sin(a), 200 - r * Math.cos(a)]; // east on the left, as seen looking up
}

function renderDome() {
  let out = '';
  let label = '';
  for (const v of satViews) {
    const [x, y] = domeXY(v.az, v.el);
    const sel = isSel('sat', v.sat.id);
    out += `<circle class="obj sat${sel ? ' sel' : ''}" data-kind="sat" data-id="${v.sat.id}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${sel ? 5 : 3}"><title>${esc(v.sat.name)}</title></circle>`;
    if (sel) label = `<text class="obj-lbl" x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(v.sat.name)}</text>`;
  }
  for (const v of acViews) {
    const [x, y] = domeXY(v.bearing, v.el);
    const sel = isSel('ac', v.ac.hex);
    const rot = -(v.ac.track ?? 0); // mirrored because east is on the left
    out += `<path class="obj ac${sel ? ' sel' : ''}" data-kind="ac" data-id="${esc(v.ac.hex)}" d="M0,-8 L5.5,6 L0,3 L-5.5,6 Z" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(0)})"><title>${esc(callsign(v.ac) || v.ac.hex)}</title></path>`;
    if (sel) label = `<text class="obj-lbl" x="${(x + 10).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(callsign(v.ac) || v.ac.hex)}</text>`;
  }
  $('dome-objects').innerHTML = out + label;
}

const fact = (k: string, v: string) => (v ? `<dt>${esc(k)}</dt><dd>${v}</dd>` : '');

function renderDetailStatic() {
  const box = $('detail');
  if (!selected) { box.hidden = true; return; }
  box.hidden = false;
  let html = '';
  if (selected.kind === 'ac') {
    const v = acViews.find((x) => x.ac.hex === selected!.id);
    const a = v?.ac;
    const info = acInfo.get(selected.id);
    const photo = photos.get(selected.id);
    const rt = v ? routeFor(v) : null;
    if (photo) {
      html += `<figure><a href="${esc(photo.link)}" target="_blank" rel="noopener"><img src="${esc(photo.src)}" alt="Photo of this aircraft" /></a>
        <figcaption>Photo © ${esc(photo.photographer)} via <a href="${esc(photo.link)}" target="_blank" rel="noopener">Planespotters.net</a></figcaption></figure>`;
    }
    html += `<h3>${esc((a && callsign(a)) || info?.registration || selected.id.toUpperCase())}</h3>
      <p class="sub">${esc(info?.registered_owner || a?.ownOp || rt?.route.airline?.name || 'Operator unknown')}</p>`;
    if (rt) {
      const ap = (p: Airport) => `<b>${esc(p.iata_code || p.icao_code)}</b><span>${esc(p.municipality)}, ${esc(p.country_name)}<br>${esc(p.name)}</span>`;
      html += `<div class="route"><div>${ap(rt.route.origin)}</div><div>→</div><div class="to">${ap(rt.route.destination)}</div></div>
        <p class="note${rt.doubtful ? ' warn' : ''}">${rt.doubtful
          ? 'This route does not fit the aircraft position. The callsign has probably been reused for another flight.'
          : 'Route inferred from the callsign, not broadcast by the aircraft.'}</p>`;
    } else {
      html += `<p class="note">No route is known for this callsign.</p>`;
    }
    html += `<dl class="facts static">
      ${fact('Type', esc([info?.manufacturer, info?.type].filter(Boolean).join(' ') || a?.desc || a?.t || ''))}
      ${fact('Registration', esc(info?.registration || a?.r || ''))}
      ${fact('Registered in', esc(info?.registered_owner_country_name || ''))}
      ${fact('ICAO hex', esc(selected.id.toUpperCase()))}
      ${fact('Category', (a?.dbFlags ?? 0) & 1 ? 'Military' : '')}
    </dl>
    <p class="links"><a href="https://adsb.lol/?icao=${esc(selected.id)}" target="_blank" rel="noopener">Track on adsb.lol</a></p>`;
  } else {
    const id = Number(selected.id);
    const sat = catalogue.find((s) => s.id === id);
    if (!sat) { box.hidden = true; return; }
    const m = satMeta[id];
    const o = owner(m?.[0]);
    const w = wiki.get(id);
    if (w?.image) {
      html += `<figure><a href="${esc(w.url)}" target="_blank" rel="noopener"><img src="${esc(w.image)}" alt="${esc(w.title)}" /></a>
        <figcaption>${w.scope === 'constellation' ? 'Image of the constellation or satellite type' : 'Image'} from Wikipedia: ${esc(w.title)}</figcaption></figure>`;
    }
    const years = m?.[1] ? (Date.now() - Date.parse(m[1])) / 3.156e10 : null;
    html += `<h3>${esc(sat.name)}</h3>
      <p class="sub">${o.flag} ${esc(o.name)}${purpose(m?.[3]) ? ` · ${esc(purpose(m?.[3]))}` : ''}</p>`;
    if (w) html += `<p class="about">${esc(w.extract.length > 420 ? `${w.extract.slice(0, 420).replace(/\s+\S*$/, '')}…` : w.extract)} <a href="${esc(w.url)}" target="_blank" rel="noopener">Wikipedia</a></p>`;
    html += `<dl class="facts static">
      ${fact('Owner', `${o.flag} ${esc(o.name)}`)}
      ${fact('Purpose', esc(purpose(m?.[3])))}
      ${fact('Sector', esc(sector(m?.[4])))}
      ${fact('Programme', esc(m?.[6] ?? ''))}
      ${fact('Note', esc(m?.[7] ?? ''))}
      ${fact('UN registry state', esc(m?.[5] ? m[5].replace(/^\[(.*)\]$/, '$1 (not registered)') : ''))}
      ${fact('Launched', m?.[1] ? `${esc(m[1])}${years !== null ? ` (${nf(years, 1)} years ago)` : ''}` : '')}
      ${fact('Launch site', esc(m?.[2] ? LAUNCH_SITES[m[2]] ?? m[2] : ''))}
      ${fact('Orbit', `${nf(sat.incl, 1)}° inclination, ${nf(sat.periodMin, 1)} min period`)}
      ${fact('Catalogue', `NORAD ${id} · ${esc(sat.intl)}`)}
    </dl>
    <p class="links"><a href="https://celestrak.org/satcat/table-satcat.php?CATNR=${id}" target="_blank" rel="noopener">CelesTrak record</a></p>`;
  }
  $('detail-static').innerHTML = html;
  renderDetailLive();
}

function renderDetailLive() {
  if (!selected) return;
  let html = '';
  if (selected.kind === 'ac') {
    const v = acViews.find((x) => x.ac.hex === selected!.id);
    if (!v) html = fact('Status', 'Out of range');
    else {
      const a = v.ac;
      const vr = a.baro_rate ?? a.geom_rate;
      html = fact('Altitude', v.altM === null ? 'n/a' : `${nf(v.altM)} m (${nf(v.altM / 0.3048)} ft)`)
        + fact('Speed', a.gs === undefined ? '' : `${nf(a.gs * 1.852)} km/h (${nf(a.gs)} kt)`)
        + fact('Heading', a.track === undefined ? '' : `${compass(a.track)} ${nf(a.track)}°`)
        + fact('Vertical rate', vr === undefined ? '' : `${vr > 0 ? '+' : ''}${nf(vr * 0.00508, 1)} m/s`)
        + fact('From you', `${nf(v.distKm, 1)} km to the ${compass(v.bearing)}, ${nf(v.el)}° above the horizon`)
        + fact('Squawk', esc(a.squawk ?? ''));
    }
  } else {
    const v = satViews.find((x) => x.sat.id === Number(selected!.id));
    if (!v) html = fact('Status', `Below ${settings.minEl}° or filtered out`);
    else {
      html = fact('Altitude', `${nf(v.altKm)} km`)
        + fact('Speed', `${nf(v.speedKms, 2)} km/s (${nf(v.speedKms * 3600)} km/h)`)
        + fact('Heading', `${compass(v.heading)} ${nf(v.heading)}°`)
        + fact('From you', `${nf(v.rangeKm)} km away, ${nf(v.el)}° up to the ${compass(v.az)}`)
        + fact('Over', `${nf(Math.abs(v.lat), 1)}° ${v.lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(v.lon), 1)}° ${v.lon >= 0 ? 'E' : 'W'}`);
    }
  }
  $('detail-live').innerHTML = html;
}

function select(kind: 'ac' | 'sat', id: string) {
  selected = selected?.kind === kind && selected.id === id ? null : { kind, id };
  if (selected?.kind === 'ac') void loadAircraftExtras(id);
  if (selected?.kind === 'sat') {
    const sat = catalogue.find((s) => s.id === Number(id));
    if (sat) void loadWiki(sat);
  }
  renderDetailStatic();
  render();
}

let lastRouteCount = -1;
function render() {
  renderStatus();
  if (!hasLocation()) return;
  renderAircraftList();
  renderSatelliteList();
  renderDome();
  renderDetailLive();
  if (selected?.kind === 'ac' && routes.size !== lastRouteCount) { lastRouteCount = routes.size; renderDetailStatic(); }
}

// ---------- loop and controls ----------

function tick() {
  if (document.hidden || !hasLocation()) { renderStatus(); return; }
  const now = Date.now();
  sweep(false);
  computeAircraft(now);
  computeSatellites(now);
  render();
}

let pollTimer: number | undefined;
function restartPolling() {
  clearInterval(pollTimer);
  pollTimer = window.setInterval(pollAircraft, settings.intervalS * 1000);
  void pollAircraft().then(tick);
}

function setLocation(lat: number, lon: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    $('status').textContent = 'That is not a valid latitude and longitude.';
    return;
  }
  settings.lat = Math.round(lat * 1000) / 1000;
  settings.lon = Math.round(lon * 1000) / 1000;
  save();
  $<HTMLInputElement>('lat').value = String(settings.lat);
  $<HTMLInputElement>('lon').value = String(settings.lon);
  aircraft = [];
  aircraftAt = 0;
  sweep(true);
  restartPolling();
}

function init() {
  const num = (v: string) => Number(v.replace(',', '.'));
  if (hasLocation()) {
    $<HTMLInputElement>('lat').value = String(settings.lat);
    $<HTMLInputElement>('lon').value = String(settings.lon);
  }
  $<HTMLSelectElement>('radius').value = String(settings.radiusKm);
  $<HTMLSelectElement>('minel').value = String(settings.minEl);
  $<HTMLSelectElement>('interval').value = String(settings.intervalS);
  $<HTMLInputElement>('starlink').checked = settings.hideStarlink;

  $('locate').addEventListener('click', () => {
    if (!navigator.geolocation) { $('status').textContent = 'This browser cannot share a location. Enter coordinates instead.'; return; }
    $('status').textContent = 'Asking the browser for your location…';
    navigator.geolocation.getCurrentPosition(
      (p) => setLocation(p.coords.latitude, p.coords.longitude),
      () => { $('status').textContent = 'Location was not shared. Enter coordinates instead.'; },
      { maximumAge: 600000, timeout: 15000 },
    );
  });
  $('controls').addEventListener('submit', (e) => {
    e.preventDefault();
    setLocation(num($<HTMLInputElement>('lat').value), num($<HTMLInputElement>('lon').value));
  });
  $('radius').addEventListener('change', (e) => { settings.radiusKm = Number((e.target as HTMLSelectElement).value); save(); restartPolling(); });
  $('minel').addEventListener('change', (e) => { settings.minEl = Number((e.target as HTMLSelectElement).value); save(); sweep(true); tick(); });
  $('interval').addEventListener('change', (e) => { settings.intervalS = Number((e.target as HTMLSelectElement).value); save(); restartPolling(); });
  $('starlink').addEventListener('change', (e) => { settings.hideStarlink = (e.target as HTMLInputElement).checked; save(); tick(); });

  // The lists are redrawn every second, so a mouse click can straddle a redraw
  // and never fire. Select on pointerdown; keep click for keyboard activation.
  const pick = (e: Event) => {
    const el = (e.target as Element).closest<HTMLElement | SVGElement>('[data-kind]');
    if (el?.dataset.kind && el.dataset.id) select(el.dataset.kind as 'ac' | 'sat', el.dataset.id);
  };
  document.addEventListener('pointerdown', (e) => { if (e.button === 0) pick(e); });
  document.addEventListener('click', (e) => { if (e.detail === 0) pick(e); });
  // A photo that fails to load is removed together with its caption.
  document.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) e.target.closest('figure')?.remove();
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { void pollAircraft().then(tick); } });

  setInterval(tick, 1000);
  setInterval(drainRouteQueue, 400);
  void loadSatellites().then(tick);
  if (hasLocation()) restartPolling();
  renderStatus();
}

init();
