import { describe, expect, it } from 'vitest';
import { bearingDeg, compass, destination, elevationDeg, haversineKm, routeLooksWrong } from '../src/lib/geo';
import { owner, purpose, sector } from '../src/lib/codes';
import { parseGp, view, elevationOf } from '../src/lib/sats';

const PRG = [50.1008, 14.26];
const LHR = [51.4706, -0.46194];
const JFK = [40.6398, -73.7789];

describe('geo', () => {
  it('measures Prague to Heathrow', () => {
    expect(haversineKm(PRG[0], PRG[1], LHR[0], LHR[1])).toBeGreaterThan(1030);
    expect(haversineKm(PRG[0], PRG[1], LHR[0], LHR[1])).toBeLessThan(1060);
  });
  it('gives bearings and compass points', () => {
    expect(bearingDeg(50, 14, 51, 14)).toBeCloseTo(0, 5);
    expect(bearingDeg(50, 14, 50, 15)).toBeGreaterThan(89);
    expect(compass(0)).toBe('N');
    expect(compass(225)).toBe('SW');
    expect(compass(359)).toBe('N');
  });
  it('round-trips destination against distance and bearing', () => {
    const [la, lo] = destination(50, 14, 70, 25);
    expect(haversineKm(50, 14, la, lo)).toBeCloseTo(25, 3);
    expect(bearingDeg(50, 14, la, lo)).toBeCloseTo(70, 2);
  });
  it('computes elevation angle', () => {
    expect(elevationDeg(0, 10000)).toBe(90);
    expect(elevationDeg(10, 10000)).toBeCloseTo(45, 0);
    expect(elevationDeg(300, 10000)).toBeLessThan(1);
  });
  it('flags implausible routes', () => {
    // over Ireland on London to New York: plausible
    expect(routeLooksWrong(53, -8, LHR[0], LHR[1], JFK[0], JFK[1])).toBe(false);
    // over Prague on London to New York: not plausible
    expect(routeLooksWrong(PRG[0], PRG[1], LHR[0], LHR[1], JFK[0], JFK[1])).toBe(true);
  });
});

describe('codes', () => {
  it('decodes owners and purposes', () => {
    expect(owner('PRC')).toMatchObject({ name: 'China', flag: '🇨🇳' });
    expect(owner('ITSO').flag).toBe('');
    expect(owner('XYZ').name).toBe('XYZ');
    expect(purpose('COM/MET-RO')).toBe('Communications + Weather (radio occultation)');
    expect(purpose('SIG?')).toBe('Signals intelligence (uncertain)');
    expect(sector('BD')).toBe('Commercial + Defence');
  });
});

describe('satellites', () => {
  // ISS element set, CelesTrak GP data, epoch 2026-11-27T21:52:19Z
  const gp = {
    fetched: '',
    cols: ['OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE',
      'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'],
    rows: [['ISS (ZARYA)', '1998-067A', '2026-11-27T21:52:19.802784', 15.49635013, 0.00073877, 51.6314, 209.852,
      72.3375, 287.842, 25544, 6.3767091e-5, 3.14e-5, 0]],
  };
  const [iss] = parseGp(gp);
  const when = new Date('2026-11-27T22:00:00Z');

  it('parses the element set', () => {
    expect(iss.id).toBe(25544);
    expect(iss.periodMin).toBeGreaterThan(92);
    expect(iss.periodMin).toBeLessThan(94);
  });
  it('puts the ISS in a physically sensible place', () => {
    const v = view(iss, { lat: 50.08, lon: 14.43 }, when)!;
    expect(v.altKm).toBeGreaterThan(400);
    expect(v.altKm).toBeLessThan(440);
    expect(v.speedKms).toBeGreaterThan(7.6);
    expect(v.speedKms).toBeLessThan(7.7);
    expect(Math.abs(v.lat)).toBeLessThanOrEqual(51.7);
    expect(v.el).toBeCloseTo(elevationOf(iss, { lat: 50.08, lon: 14.43 }, when)!, 6);
  });
  it('sees a satellite at the zenith from its own ground point', () => {
    const v = view(iss, { lat: 0, lon: 0 }, when)!;
    const above = view(iss, { lat: v.lat, lon: v.lon }, when)!;
    expect(above.el).toBeGreaterThan(89);
    expect(above.rangeKm).toBeCloseTo(above.altKm, 0);
  });
});

import { closestApproach, footprint, greatCircle } from '../src/lib/geo';
import { groundTrack, orbitRing, passInfo, regime, sunDirection, sunElevation } from '../src/lib/sats';

describe('map geometry', () => {
  it('interpolates a great circle between its end points', () => {
    const gc = greatCircle(51.47, -0.46, 40.64, -73.78, 32);
    expect(gc).toHaveLength(33);
    expect(gc[0][0]).toBeCloseTo(51.47, 5);
    expect(gc[32][1]).toBeCloseTo(-73.78, 5);
    expect(Math.max(...gc.map((p) => p[0]))).toBeGreaterThan(52); // the route bulges north
  });
  it('predicts the closest pass of an aircraft', () => {
    // 20 km due west of the observer, flying east at 720 km/h: overhead in 100 s
    const [la, lo] = destination(50, 14, 270, 20);
    const c = closestApproach(50, 14, la, lo, 90, 720)!;
    expect(c.inS).toBeGreaterThan(95);
    expect(c.inS).toBeLessThan(105);
    expect(c.km).toBeLessThan(0.5);
    expect(closestApproach(50, 14, la, lo, 270, 720)).toBeNull(); // flying away
  });
  it('sizes the visibility footprint of the ISS', () => {
    const f = footprint(0, 0, 420);
    expect(haversineKm(0, 0, f[0][0], f[0][1])).toBeGreaterThan(2200);
    expect(haversineKm(0, 0, f[0][0], f[0][1])).toBeLessThan(2350);
  });
});

describe('orbit helpers', () => {
  const gp = {
    fetched: '',
    cols: ['OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE',
      'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'],
    rows: [['ISS (ZARYA)', '1998-067A', '2026-11-27T21:52:19.802784', 15.49635013, 0.00073877, 51.6314, 209.852,
      72.3375, 287.842, 25544, 6.3767091e-5, 3.14e-5, 0]],
  };
  const [iss] = parseGp(gp);
  const when = new Date('2026-11-27T22:00:00Z');

  it('classifies the orbit and its heights', () => {
    expect(regime(iss)).toBe('Low Earth orbit (LEO)');
    expect(iss.perigeeKm).toBeGreaterThan(400);
    expect(iss.apogeeKm).toBeLessThan(440);
  });
  it('draws a ground track bounded by the inclination and a closed orbit ring', () => {
    const track = groundTrack(iss, when, 95, 60);
    expect(track.length).toBeGreaterThan(90);
    expect(Math.max(...track.map((p) => Math.abs(p[0])))).toBeLessThan(51.9);
    const ring = orbitRing(iss, when, 90);
    const [a, b] = [ring[0], ring[ring.length - 1]];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(60);
    expect(Math.hypot(...ring[10])).toBeGreaterThan(6770);
  });
  it('reports pass timing from directly below the satellite', () => {
    const v = view(iss, { lat: 0, lon: 0 }, when)!;
    const p = passInfo(iss, { lat: v.lat, lon: v.lon }, when, 30);
    expect(p.peakEl).toBeGreaterThan(85);
    expect(p.leavesInS).toBeGreaterThan(60);
    expect(p.leavesInS).toBeLessThan(200);
  });
  it('places the Sun correctly', () => {
    // Late November: Sun about 21 degrees south of the equator
    const s = sunDirection(when);
    expect((Math.asin(s[2]) * 180) / Math.PI).toBeCloseTo(-21.2, 0);
    // Prague at 22:00 UTC is in darkness, and at 11:00 UTC the Sun is up but low
    expect(sunElevation({ lat: 50.08, lon: 14.43 }, when)).toBeLessThan(-30);
    const noon = sunElevation({ lat: 50.08, lon: 14.43 }, new Date('2026-11-27T11:00:00Z'));
    expect(noon).toBeGreaterThan(15);
    expect(noon).toBeLessThan(20);
  });
});

import { csvToGp } from '../src/lib/gp';

describe('orbit data parsing', () => {
  const head = 'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT';
  const row = 'CALSPHERE 1,1964-063C,2026-11-27T22:05:33.046368,13.76779202,.00277661,90.2245,75.5783,155.0551,275.7901,0,U,900,999,9395,.38846051E-3,.392E-5,0';
  it('turns CelesTrak CSV into propagatable satellites, including 6-digit catalogue numbers', () => {
    const gp = csvToGp(`${head}\r\n${row}\r\n${row.replace(',900,', ',101520,')}\r\n`);
    expect(gp.rows).toHaveLength(2);
    const sats = parseGp(gp);
    expect(sats.map((s) => s.id)).toEqual([900, 101520]);
    expect(view(sats[1], { lat: 50, lon: 14 }, new Date('2026-11-28T00:00:00Z'))!.altKm).toBeGreaterThan(900);
  });
  it('rejects something that is not GP data', () => {
    expect(() => csvToGp('<html>blocked</html>')).toThrow();
    expect(() => csvToGp(head)).toThrow();
  });
});
