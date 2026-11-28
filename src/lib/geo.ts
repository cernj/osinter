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
