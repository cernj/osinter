// Satellite positions relative to an observer, computed in the browser with SGP4.
import {
  json2satrec, propagate, gstime, eciToEcf, eciToGeodetic, ecfToLookAngles,
  degreesLat, degreesLong, type SatRec,
} from 'satellite.js';
import { bearingDeg } from './geo';

export interface Sat {
  id: number;
  name: string;
  intl: string;
  epoch: string;
  incl: number;
  ecc: number;
  periodMin: number;
  perigeeKm: number;
  apogeeKm: number;
  rec: SatRec;
}

export interface SatView {
  sat: Sat;
  az: number;
  el: number;
  rangeKm: number;
  altKm: number;
  lat: number;
  lon: number;
  speedKms: number;
  heading: number;
  sunlit: boolean;
}

export interface Observer { lat: number; lon: number }

interface GpPayload { fetched: string; cols: string[]; rows: (string | number)[][] }

export function parseGp(payload: GpPayload): Sat[] {
  const c = Object.fromEntries(payload.cols.map((name, i) => [name, i]));
  const out: Sat[] = [];
  for (const r of payload.rows) {
    try {
      const rec = json2satrec({
        OBJECT_NAME: r[c.OBJECT_NAME] as string,
        OBJECT_ID: r[c.OBJECT_ID] as string,
        EPOCH: r[c.EPOCH] as string,
        MEAN_MOTION: r[c.MEAN_MOTION],
        ECCENTRICITY: r[c.ECCENTRICITY],
        INCLINATION: r[c.INCLINATION],
        RA_OF_ASC_NODE: r[c.RA_OF_ASC_NODE],
        ARG_OF_PERICENTER: r[c.ARG_OF_PERICENTER],
        MEAN_ANOMALY: r[c.MEAN_ANOMALY],
        NORAD_CAT_ID: r[c.NORAD_CAT_ID],
        ELEMENT_SET_NO: 999,
        BSTAR: r[c.BSTAR],
        MEAN_MOTION_DOT: r[c.MEAN_MOTION_DOT],
        MEAN_MOTION_DDOT: r[c.MEAN_MOTION_DDOT],
      });
      out.push({
        id: Number(r[c.NORAD_CAT_ID]),
        name: String(r[c.OBJECT_NAME]),
        intl: String(r[c.OBJECT_ID]),
        epoch: String(r[c.EPOCH]),
        incl: Number(r[c.INCLINATION]),
        ecc: Number(r[c.ECCENTRICITY]),
        periodMin: 1440 / Number(r[c.MEAN_MOTION]),
        ...apsides(Number(r[c.MEAN_MOTION]), Number(r[c.ECCENTRICITY])),
        rec,
      });
    } catch {
      // one malformed element set must not take down the catalogue
    }
  }
  return out;
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

const MU = 398600.4418; // km^3/s^2
const RE = 6378.137; // km

function apsides(revsPerDay: number, ecc: number): { perigeeKm: number; apogeeKm: number } {
  const n = (revsPerDay * 2 * Math.PI) / 86400;
  const a = Math.cbrt(MU / (n * n));
  return { perigeeKm: a * (1 - ecc) - RE, apogeeKm: a * (1 + ecc) - RE };
}

/** Plain-language orbit class from the element set. */
export function regime(sat: Sat): string {
  if (Math.abs(sat.periodMin - 1436) < 30 && sat.ecc < 0.02) {
    return sat.incl < 5 ? 'Geostationary (GEO)' : 'Geosynchronous, inclined';
  }
  if (sat.ecc > 0.25) return 'Highly elliptical (HEO)';
  if (sat.apogeeKm < 2000) return sat.incl > 96 && sat.incl < 104 ? 'Low Earth orbit, sun-synchronous' : 'Low Earth orbit (LEO)';
  if (sat.apogeeKm < 35000) return 'Medium Earth orbit (MEO)';
  return 'High Earth orbit';
}

/** Unit vector towards the Sun in the inertial frame (low precision, good to about 0.01 degrees). */
export function sunDirection(when: Date): [number, number, number] {
  const n = when.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const g = toRad((357.528 + 0.9856003 * n) % 360);
  const lambda = toRad((280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360);
  const eps = toRad(23.439 - 0.0000004 * n);
  return [Math.cos(lambda), Math.cos(eps) * Math.sin(lambda), Math.sin(eps) * Math.sin(lambda)];
}

/** Sun elevation above the observer's horizon, in degrees. */
export function sunElevation(obs: Observer, when: Date): number {
  const [x, y, z] = sunDirection(when);
  const g = gstime(when);
  const ex = x * Math.cos(g) + y * Math.sin(g);
  const ey = -x * Math.sin(g) + y * Math.cos(g);
  const la = toRad(obs.lat);
  const lo = toRad(obs.lon);
  return toDeg(Math.asin(Math.cos(la) * Math.cos(lo) * ex + Math.cos(la) * Math.sin(lo) * ey + Math.sin(la) * z));
}

/** True when the satellite is outside the Earth's shadow (cylindrical shadow model). */
function inSunlight(p: { x: number; y: number; z: number }, sun: [number, number, number]): boolean {
  const along = p.x * sun[0] + p.y * sun[1] + p.z * sun[2];
  if (along > 0) return true;
  return Math.hypot(p.x - along * sun[0], p.y - along * sun[1], p.z - along * sun[2]) > RE;
}


/** Elevation plus Earth-fixed position: the cheap test used to sweep the whole catalogue. */
export function locate(sat: Sat, obs: Observer, when: Date): { el: number; x: number; y: number; z: number } | null {
  const pv = propagate(sat.rec, when);
  if (!pv?.position) return null;
  const ecf = eciToEcf(pv.position, gstime(when));
  const look = ecfToLookAngles({ latitude: toRad(obs.lat), longitude: toRad(obs.lon), height: 0 }, ecf);
  return { el: toDeg(look.elevation), x: ecf.x, y: ecf.y, z: ecf.z };
}

export function elevationOf(sat: Sat, obs: Observer, when: Date): number | null {
  return locate(sat, obs, when)?.el ?? null;
}

/** Sub-satellite points over a time span, for drawing a ground track. */
export function groundTrack(sat: Sat, from: Date, minutes: number, stepS = 30): [number, number][] {
  const out: [number, number][] = [];
  for (let t = 0; t <= minutes * 60; t += stepS) {
    const when = new Date(from.getTime() + t * 1000);
    const pv = propagate(sat.rec, when);
    if (!pv?.position) continue;
    const g = eciToGeodetic(pv.position, gstime(when));
    out.push([degreesLat(g.latitude), degreesLong(g.longitude)]);
  }
  return out;
}

/**
 * One revolution of the orbit as it lies in space right now, expressed in
 * Earth-fixed coordinates (km) so it can be drawn around a globe.
 */
export function orbitRing(sat: Sat, when: Date, points = 180): [number, number, number][] {
  const g = gstime(when);
  const out: [number, number, number][] = [];
  for (let i = 0; i <= points; i++) {
    const pv = propagate(sat.rec, new Date(when.getTime() + (i / points) * sat.periodMin * 60000));
    if (!pv?.position) continue;
    const e = eciToEcf(pv.position, g);
    out.push([e.x, e.y, e.z]);
  }
  return out;
}

export interface PassInfo { leavesInS: number | null; peakEl: number; peakInS: number }

/** How long the satellite stays above `minEl` and how high it gets, looking up to 40 minutes ahead. */
export function passInfo(sat: Sat, obs: Observer, when: Date, minEl: number): PassInfo {
  let peakEl = -90;
  let peakInS = 0;
  for (let t = 0; t <= 2400; t += 10) {
    const el = elevationOf(sat, obs, new Date(when.getTime() + t * 1000));
    if (el === null) break;
    if (el > peakEl) { peakEl = el; peakInS = t; }
    if (el < minEl && t > 0) return { leavesInS: t, peakEl, peakInS };
  }
  return { leavesInS: null, peakEl, peakInS };
}

export function view(sat: Sat, obs: Observer, when: Date): SatView | null {
  const pv = propagate(sat.rec, when);
  if (!pv?.position || !pv.velocity) return null;
  const gmst = gstime(when);
  const look = ecfToLookAngles(
    { latitude: toRad(obs.lat), longitude: toRad(obs.lon), height: 0 },
    eciToEcf(pv.position, gmst),
  );
  const geo = eciToGeodetic(pv.position, gmst);
  const lat = degreesLat(geo.latitude);
  const lon = degreesLong(geo.longitude);

  // Direction of travel over the ground: bearing to the sub-satellite point 10 s later.
  let heading = 0;
  const later = new Date(when.getTime() + 10000);
  const pv2 = propagate(sat.rec, later);
  if (pv2?.position) {
    const g2 = eciToGeodetic(pv2.position, gstime(later));
    heading = bearingDeg(lat, lon, degreesLat(g2.latitude), degreesLong(g2.longitude));
  }
  const v = pv.velocity;
  return {
    sat,
    az: (toDeg(look.azimuth) + 360) % 360,
    el: toDeg(look.elevation),
    rangeKm: look.rangeSat,
    altKm: geo.height,
    lat,
    lon,
    speedKms: Math.hypot(v.x, v.y, v.z),
    heading,
    sunlit: inSunlight(pv.position, sunDirection(when)),
  };
}
