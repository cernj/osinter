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
