// Geographic map: aircraft with trails, satellite ground points, and for the
// selected object its route or ground track and visibility footprint.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapAircraft { id: string; lat: number; lon: number; track: number; label: string; trail: [number, number][] }
export interface MapSat { id: number; lat: number; lon: number; label: string }
export interface MapState {
  obs: { lat: number; lon: number };
  radiusKm: number;
  aircraft: MapAircraft[];
  sats: MapSat[];
  selected: { kind: 'ac' | 'sat'; id: string } | null;
  /** Lines for the selected object: a route or a ground track. */
  path: [number, number][] | null;
  /** Area from which the selected satellite is above the horizon. */
  footprint: [number, number][] | null;
}

let map: L.Map | null = null;
let onPick: (kind: 'ac' | 'sat', id: string) => void = () => {};
let home: L.CircleMarker;
let range: L.Circle;
let pathLine: L.Polyline;
let footLine: L.Polyline;
let trailLine: L.Polyline;
const acMarkers = new Map<string, L.Marker>();
const satMarkers = new Map<number, L.CircleMarker>();
let centredOn = '';

const planeIcon = (track: number, selected: boolean) =>
  L.divIcon({
    className: 'plane-icon',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<svg viewBox="-11 -11 22 22" width="22" height="22" style="transform:rotate(${track.toFixed(0)}deg)"><path d="M0,-9 L6,7 L0,3.5 L-6,7 Z" fill="#ffb84d" stroke="${selected ? '#fff' : '#3b2a08'}" stroke-width="${selected ? 2 : 1}"/></svg>`,
  });

/** Break a line wherever it crosses the antimeridian so it does not streak across the map. */
function unwrap(points: [number, number][]): [number, number][][] {
  const parts: [number, number][][] = [[]];
  for (let i = 0; i < points.length; i++) {
    if (i > 0 && Math.abs(points[i][1] - points[i - 1][1]) > 180) parts.push([]);
    parts[parts.length - 1].push(points[i]);
  }
  return parts;
}

export function initMap(el: HTMLElement, pick: (kind: 'ac' | 'sat', id: string) => void) {
  if (map) return;
  onPick = pick;
  map = L.map(el, { preferCanvas: true, worldCopyJump: true, zoomControl: true, attributionControl: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 14,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  range = L.circle([0, 0], { radius: 1, color: '#ffb84d', weight: 1, dashArray: '4 5', fill: false, interactive: false });
  footLine = L.polyline([], { color: '#67d4ff', weight: 1, dashArray: '3 6', interactive: false }).addTo(map);
  pathLine = L.polyline([], { color: '#67d4ff', weight: 2, opacity: 0.9, interactive: false }).addTo(map);
  trailLine = L.polyline([], { color: '#ffb84d', weight: 2, opacity: 0.8, interactive: false }).addTo(map);
  home = L.circleMarker([0, 0], { radius: 6, color: '#fff', weight: 2, fillColor: '#ff5d73', fillOpacity: 1, interactive: false });
  map.setView([20, 0], 2);
}

/** Call after the map's container becomes visible or changes size. */
export function refreshMapSize() {
  map?.invalidateSize();
}

export function updateMap(s: MapState) {
  if (!map) return;
  const here: L.LatLngExpression = [s.obs.lat, s.obs.lon];
  home.setLatLng(here);
  range.setLatLng(here).setRadius(s.radiusKm * 1000);
  // The marker and range ring only appear once a location is known.
  if (!map.hasLayer(home)) { range.addTo(map); home.addTo(map); }

  // Re-centre only when the location or radius changes, never while the user is exploring.
  const key = `${s.obs.lat},${s.obs.lon},${s.radiusKm}`;
  if (key !== centredOn) {
    centredOn = key;
    map.fitBounds(range.getBounds(), { padding: [10, 10] });
  }

  const seenAc = new Set<string>();
  let selectedTrail: [number, number][] = [];
  for (const a of s.aircraft) {
    seenAc.add(a.id);
    const sel = s.selected?.kind === 'ac' && s.selected.id === a.id;
    if (sel) selectedTrail = [...a.trail, [a.lat, a.lon]];
    let m = acMarkers.get(a.id);
    if (!m) {
      m = L.marker([a.lat, a.lon], { icon: planeIcon(a.track, sel), keyboard: false }).addTo(map);
      m.on('click', () => onPick('ac', a.id));
      m.bindTooltip(a.label, { direction: 'top', offset: [0, -8] });
      acMarkers.set(a.id, m);
    }
    m.setLatLng([a.lat, a.lon]);
    const state = `${a.track.toFixed(0)}|${sel}`;
    if ((m as any)._state !== state) { (m as any)._state = state; m.setIcon(planeIcon(a.track, sel)); }
    m.setZIndexOffset(sel ? 1000 : 0);
  }
  for (const [id, m] of acMarkers) if (!seenAc.has(id)) { m.remove(); acMarkers.delete(id); }

  const seenSat = new Set<number>();
  for (const v of s.sats) {
    seenSat.add(v.id);
    const sel = s.selected?.kind === 'sat' && s.selected.id === String(v.id);
    let m = satMarkers.get(v.id);
    if (!m) {
      m = L.circleMarker([v.lat, v.lon], { radius: 4, weight: 1, color: '#0b1220', fillColor: '#67d4ff', fillOpacity: 0.95 }).addTo(map);
      m.on('click', () => onPick('sat', String(v.id)));
      m.bindTooltip(v.label, { direction: 'top' });
      satMarkers.set(v.id, m);
    }
    m.setLatLng([v.lat, v.lon]);
    m.setStyle({ radius: sel ? 7 : 4, color: sel ? '#fff' : '#0b1220', weight: sel ? 2 : 1 });
    if (sel) m.bringToFront();
  }
  for (const [id, m] of satMarkers) if (!seenSat.has(id)) { m.remove(); satMarkers.delete(id); }

  pathLine.setLatLngs(s.path ? unwrap(s.path) : []);
  pathLine.setStyle({ color: s.selected?.kind === 'ac' ? '#ffb84d' : '#67d4ff', dashArray: s.selected?.kind === 'ac' ? '6 6' : undefined });
  footLine.setLatLngs(s.footprint ? unwrap(s.footprint) : []);
  trailLine.setLatLngs(selectedTrail);
}

/** Zoom so that the selected object's path and the observer are both in view. */
export function showPath(points: [number, number][], obs: { lat: number; lon: number }) {
  if (!map || !points.length) return;
  map.fitBounds(L.latLngBounds([...points, [obs.lat, obs.lon]]), { padding: [20, 20], maxZoom: 9 });
}

export function recentre() {
  centredOn = '';
}
