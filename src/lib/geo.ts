// Observer-centred geometry. Distances in km, angles in degrees.

const R = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial great-circle bearing from point 1 to point 2, 0 = north, clockwise. */
export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Elevation angle above the horizon of an object at height `altM` whose ground
 * point is `groundKm` away, on a spherical Earth, observer at sea level.
 */
export function elevationDeg(groundKm: number, altM: number): number {
  const c = groundKm / R;
  const ratio = R / (R + Math.max(0, altM) / 1000);
  if (c < 1e-9) return 90;
  return deg(Math.atan2(Math.cos(c) - ratio, Math.sin(c)));
}

/** Point reached after travelling `km` from (lat, lon) on a given bearing. */
export function destination(lat: number, lon: number, bearing: number, km: number): [number, number] {
  const d = km / R;
  const b = rad(bearing);
  const la1 = rad(lat);
  const la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(b));
  const lo2 =
    rad(lon) + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2));
  return [deg(la2), ((deg(lo2) + 540) % 360) - 180];
}

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export function compass(bearing: number): string {
  return POINTS[Math.round((((bearing % 360) + 360) % 360) / 22.5) % 16];
}

/**
 * A callsign-derived route is only a guess. If the aircraft is far off the
 * direct path between the two airports, the guess is probably wrong.
 */
export function routeLooksWrong(
  acLat: number, acLon: number,
  oLat: number, oLon: number,
  dLat: number, dLon: number,
): boolean {
  const direct = haversineKm(oLat, oLon, dLat, dLon);
  const via = haversineKm(oLat, oLon, acLat, acLon) + haversineKm(acLat, acLon, dLat, dLon);
  return via - direct > Math.max(250, direct * 0.35);
}

/** Points along the great circle between two places, for drawing a route. */
export function greatCircle(lat1: number, lon1: number, lat2: number, lon2: number, n = 64): [number, number][] {
  const v = (la: number, lo: number) => [Math.cos(rad(la)) * Math.cos(rad(lo)), Math.cos(rad(la)) * Math.sin(rad(lo)), Math.sin(rad(la))];
  const a = v(lat1, lon1);
  const b = v(lat2, lon2);
  const omega = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (omega < 1e-9) return [[lat1, lon1]];
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k1 = Math.sin((1 - t) * omega) / Math.sin(omega);
    const k2 = Math.sin(t * omega) / Math.sin(omega);
    const p = [k1 * a[0] + k2 * b[0], k1 * a[1] + k2 * b[1], k1 * a[2] + k2 * b[2]];
    out.push([deg(Math.atan2(p[2], Math.hypot(p[0], p[1]))), deg(Math.atan2(p[1], p[0]))]);
  }
  return out;
}

/**
 * When and how close a straight-flying aircraft will pass the observer.
 * Returns null when it is already moving away or not moving.
 */
export function closestApproach(
  obsLat: number, obsLon: number, acLat: number, acLon: number, track: number, speedKmh: number,
): { inS: number; km: number } | null {
  if (!(speedKmh > 30)) return null;
  const dist = haversineKm(obsLat, obsLon, acLat, acLon);
  const brg = rad(bearingDeg(obsLat, obsLon, acLat, acLon));
  const rx = dist * Math.sin(brg);
  const ry = dist * Math.cos(brg);
  const v = speedKmh / 3600;
  const vx = v * Math.sin(rad(track));
  const vy = v * Math.cos(rad(track));
  const t = -(rx * vx + ry * vy) / (v * v);
  if (t <= 0) return null;
  return { inS: t, km: Math.hypot(rx + vx * t, ry + vy * t) };
}

/** Outline of the area on the ground from which an object at `altKm` is above the horizon. */
export function footprint(lat: number, lon: number, altKm: number, n = 90): [number, number][] {
  const radiusKm = R * Math.acos(R / (R + altKm));
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push(destination(lat, lon, (i * 360) / n, radiusKm));
  return out;
}
