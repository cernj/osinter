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
  periodMin: number;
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
        periodMin: 1440 / Number(r[c.MEAN_MOTION]),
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

/** Elevation only: the cheap test used to sweep the whole catalogue. */
export function elevationOf(sat: Sat, obs: Observer, when: Date): number | null {
  const pv = propagate(sat.rec, when);
  if (!pv?.position) return null;
  const look = ecfToLookAngles(
    { latitude: toRad(obs.lat), longitude: toRad(obs.lon), height: 0 },
    eciToEcf(pv.position, gstime(when)),
  );
  return toDeg(look.elevation);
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
  };
}
