// Orbit view: the Earth seen from space, tilted so that the observer's sky
// points up the screen. Every tracked satellite is a faint dot at its true
// altitude; those above the observer are bright; the selected one shows its orbit.
import { feature } from 'topojson-client';
import land110 from 'world-atlas/land-110m.json';

const RE = 6378.137;
type Vec = [number, number, number];

export interface GlobeSat { id: number; name: string; p: Vec }
export interface GlobeState {
  obs: { lat: number; lon: number };
  /** Earth-fixed positions (km) of the whole catalogue, three numbers per satellite. */
  cloud: Float32Array;
  overhead: GlobeSat[];
  selectedId: number | null;
  ring: Vec[] | null;
  selectedPos: Vec | null;
}

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D;
let onPick: (id: string) => void = () => {};
let last: GlobeState | null = null;
let yaw = 0;
let pitch = 0.95; // radians away from looking straight down at the observer
let span = 1.6; // half-height of the view in Earth radii
let coast: Vec[][] = [];
let hit: { x: number; y: number; id: number }[] = [];

const rad = (d: number) => (d * Math.PI) / 180;
const toEcef = (lat: number, lon: number, r = RE): Vec => [
  r * Math.cos(rad(lat)) * Math.cos(rad(lon)), r * Math.cos(rad(lat)) * Math.sin(rad(lon)), r * Math.sin(rad(lat)),
];

function loadCoast() {
  const geo = feature(land110 as any, (land110 as any).objects.land) as any;
  const polys: number[][][][] = geo.features
    ? geo.features.flatMap((f: any) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
    : geo.geometry.type === 'Polygon' ? [geo.geometry.coordinates] : geo.geometry.coordinates;
  coast = polys.flatMap((poly) => poly.map((ring) => ring.map(([lon, lat]) => toEcef(lat, lon))));
}

/** Projection for the current observer and view angles: Earth-fixed km -> [screen x, screen y, depth]. */
function projector(obs: { lat: number; lon: number }, w: number, h: number) {
  const cl = Math.cos(rad(obs.lon)), sl = Math.sin(rad(obs.lon));
  const cp = Math.cos(rad(obs.lat)), sp = Math.sin(rad(obs.lat));
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ct = Math.cos(pitch), st = Math.sin(pitch);
  const scale = Math.min(w, h) / 2 / (span * RE);
  // Shift the Earth down a little so the sky above the observer has room.
  const ox = w / 2, oy = h / 2 + Math.min(w, h) * 0.18;
  return (p: Vec): Vec => {
    const x1 = p[0] * cl + p[1] * sl;
    const e = -p[0] * sl + p[1] * cl;
    const n = -x1 * sp + p[2] * cp;
    const u = x1 * cp + p[2] * sp;
    const e2 = e * cy - n * sy;
    const n2 = e * sy + n * cy;
    const sY = n2 * ct + u * st;
    const depth = -n2 * st + u * ct;
    return [ox + e2 * scale, oy - sY * scale, depth];
  };
}

/** A point is hidden when it is behind the Earth's disc. */
const hidden = (q: Vec, cx: number, cy: number, r: number) => q[2] < 0 && Math.hypot(q[0] - cx, q[1] - cy) < r;

export function initGlobe(el: HTMLCanvasElement, pick: (id: string) => void) {
  if (canvas) return;
  canvas = el;
  ctx = el.getContext('2d')!;
  onPick = pick;
  loadCoast();

  let drag: { x: number; y: number; moved: boolean } | null = null;
  el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    yaw += dx * 0.008;
    pitch = Math.max(0, Math.min(Math.PI / 2, pitch + dy * 0.008));
    drag.x = e.clientX; drag.y = e.clientY;
    if (last) drawGlobe(last);
  });
  el.addEventListener('pointerup', (e) => {
    const wasClick = drag && !drag.moved;
    drag = null;
    if (!wasClick) return;
    const box = el.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    let best: { d: number; id: number } | null = null;
    for (const p of hit) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 12 && (!best || d < best.d)) best = { d, id: p.id };
    }
    if (best) onPick(String(best.id));
  });
  el.addEventListener('wheel', (e) => { e.preventDefault(); setSpan(span * (e.deltaY > 0 ? 1.15 : 0.87)); }, { passive: false });
}

export function setSpan(v: number) {
  span = Math.max(1.15, Math.min(9, v));
  if (last) drawGlobe(last);
}

export function resetGlobeView() {
  yaw = 0; pitch = 0.95;
  if (last) drawGlobe(last);
}

export function drawGlobe(s: GlobeState) {
  if (!canvas) return;
  last = s;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const proj = projector(s.obs, w, h);
  const [cx, cy] = proj([0, 0, 0]);
  const r = (Math.min(w, h) / 2 / (span * RE)) * RE;

  // Earth
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#16335c'); grad.addColorStop(1, '#0a1a33');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2c4a7a'; ctx.lineWidth = 1; ctx.stroke();

  // Coastlines on the near side
  ctx.strokeStyle = '#4f7fb8'; ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const ring of coast) {
    let pen = false;
    for (const pt of ring) {
      const q = proj(pt);
      if (q[2] < 0) { pen = false; continue; }
      if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
      pen = true;
    }
  }
  ctx.stroke();

  // Whole catalogue, faint
  ctx.fillStyle = 'rgba(160, 190, 230, 0.45)';
  for (let i = 0; i < s.cloud.length; i += 3) {
    if (s.cloud[i] === 0 && s.cloud[i + 1] === 0 && s.cloud[i + 2] === 0) continue;
    const q = proj([s.cloud[i], s.cloud[i + 1], s.cloud[i + 2]]);
    if (q[0] < 0 || q[0] > w || q[1] < 0 || q[1] > h || hidden(q, cx, cy, r)) continue;
    ctx.fillRect(q[0] - 0.6, q[1] - 0.6, 1.3, 1.3);
  }

  // Orbit of the selected satellite: solid in front, faint behind the Earth
  if (s.ring && s.ring.length > 1) {
    for (const behind of [true, false]) {
      ctx.strokeStyle = behind ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = behind ? 1 : 1.5;
      ctx.beginPath();
      let pen = false;
      for (const pt of s.ring) {
        const q = proj(pt);
        if (hidden(q, cx, cy, r) !== behind) { pen = false; continue; }
        if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
        pen = true;
      }
      ctx.stroke();
    }
  }

  // Observer and the direction straight up
  const here = toEcef(s.obs.lat, s.obs.lon);
  const hq = proj(here);
  const up = proj(toEcef(s.obs.lat, s.obs.lon, RE + Math.max(1500, (span - 1) * RE * 0.9)));
  ctx.strokeStyle = 'rgba(255,93,115,0.6)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(hq[0], hq[1]); ctx.lineTo(up[0], up[1]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ff5d73'; ctx.beginPath(); ctx.arc(hq[0], hq[1], 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#8b98b3'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('straight up', up[0], up[1] - 5);

  // Satellites above the observer, each with a line down to its ground point
  hit = [];
  let labelAt: { x: number; y: number; text: string } | null = null;
  const drawSat = (id: number, name: string, p: Vec, selected: boolean) => {
    const q = proj(p);
    if (hidden(q, cx, cy, r)) return;
    // A satellite outside the frame would only add a stray line across the picture.
    if (!selected && (q[0] < 0 || q[0] > w || q[1] < 0 || q[1] > h)) return;
    const len = Math.hypot(p[0], p[1], p[2]);
    const g = proj([(p[0] / len) * RE, (p[1] / len) * RE, (p[2] / len) * RE]);
    ctx.strokeStyle = selected ? 'rgba(255,255,255,0.7)' : 'rgba(103,212,255,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    ctx.fillStyle = '#67d4ff';
    ctx.beginPath(); ctx.arc(q[0], q[1], selected ? 5 : 2.6, 0, Math.PI * 2); ctx.fill();
    if (selected) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); labelAt = { x: q[0], y: q[1], text: name }; }
    hit.push({ x: q[0], y: q[1], id });
  };
  for (const v of s.overhead) if (v.id !== s.selectedId) drawSat(v.id, v.name, v.p, false);
  const sel = s.overhead.find((v) => v.id === s.selectedId);
  if (sel) drawSat(sel.id, sel.name, sel.p, true);
  else if (s.selectedId !== null && s.selectedPos) drawSat(s.selectedId, '', s.selectedPos, true);

  if (labelAt) {
    const l = labelAt as { x: number; y: number; text: string };
    ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.lineWidth = 3; ctx.strokeStyle = '#070b14'; ctx.strokeText(l.text, l.x + 9, l.y + 4);
    ctx.fillStyle = '#e6ecf7'; ctx.fillText(l.text, l.x + 9, l.y + 4);
  }
}
