// Code tables for satellite metadata.
// Owner codes: CelesTrak SATCAT sources list (https://celestrak.org/satcat/sources.php).
// Category and class codes: GCAT payload catalogue (https://planet4589.org/space/gcat/).

/** code -> [display name, ISO 3166 alpha-2 for the flag, or '' when not a single state] */
export const OWNERS: Record<string, [string, string]> = {
  AB: ['Arabsat', ''], ABS: ['Asia Broadcast Satellite', ''], AC: ['AsiaSat', ''],
  ALG: ['Algeria', 'DZ'], ANG: ['Angola', 'AO'], ARGN: ['Argentina', 'AR'], ARM: ['Armenia', 'AM'],
  ASRA: ['Austria', 'AT'], AUS: ['Australia', 'AU'], AZER: ['Azerbaijan', 'AZ'], BEL: ['Belgium', 'BE'],
  BELA: ['Belarus', 'BY'], BERM: ['Bermuda', 'BM'], BGD: ['Bangladesh', 'BD'], BHR: ['Bahrain', 'BH'],
  BHUT: ['Bhutan', 'BT'], BOL: ['Bolivia', 'BO'], BRAZ: ['Brazil', 'BR'], BUL: ['Bulgaria', 'BG'],
  BWA: ['Botswana', 'BW'], CA: ['Canada', 'CA'], CHBZ: ['China / Brazil', ''], CHTU: ['China / Türkiye', ''],
  CHLE: ['Chile', 'CL'], CIS: ['Russia / CIS (former USSR)', 'RU'], COL: ['Colombia', 'CO'],
  CRI: ['Costa Rica', 'CR'], CZCH: ['Czech Republic', 'CZ'], DEN: ['Denmark', 'DK'], DJI: ['Djibouti', 'DJ'],
  ECU: ['Ecuador', 'EC'], EGYP: ['Egypt', 'EG'], ESA: ['European Space Agency', 'EU'],
  ESRO: ['European Space Research Organization', 'EU'], EST: ['Estonia', 'EE'], ETH: ['Ethiopia', 'ET'],
  EUME: ['EUMETSAT', 'EU'], EUTE: ['Eutelsat', ''], FGER: ['France / Germany', ''], FIN: ['Finland', 'FI'],
  FR: ['France', 'FR'], FRIT: ['France / Italy', ''], GER: ['Germany', 'DE'], GHA: ['Ghana', 'GH'],
  GLOB: ['Globalstar', ''], GREC: ['Greece', 'GR'], GRSA: ['Greece / Saudi Arabia', ''],
  GUAT: ['Guatemala', 'GT'], HRV: ['Croatia', 'HR'], HUN: ['Hungary', 'HU'], IM: ['Inmarsat', ''],
  IND: ['India', 'IN'], INDO: ['Indonesia', 'ID'], IRAN: ['Iran', 'IR'], IRAQ: ['Iraq', 'IQ'],
  IRID: ['Iridium', ''], IRL: ['Ireland', 'IE'], ISRA: ['Israel', 'IL'], ISRO: ['India (ISRO)', 'IN'],
  ISS: ['International Space Station', ''], IT: ['Italy', 'IT'], ITSO: ['Intelsat', ''], JPN: ['Japan', 'JP'],
  KAZ: ['Kazakhstan', 'KZ'], KEN: ['Kenya', 'KE'], LAOS: ['Laos', 'LA'], LKA: ['Sri Lanka', 'LK'],
  LTU: ['Lithuania', 'LT'], LUXE: ['Luxembourg', 'LU'], MA: ['Morocco', 'MA'], MALA: ['Malaysia', 'MY'],
  MCO: ['Monaco', 'MC'], MDA: ['Moldova', 'MD'], MEX: ['Mexico', 'MX'], MMR: ['Myanmar', 'MM'],
  MNE: ['Montenegro', 'ME'], MNG: ['Mongolia', 'MN'], MUS: ['Mauritius', 'MU'], NATO: ['NATO', ''],
  NETH: ['Netherlands', 'NL'], NICO: ['New ICO', ''], NIG: ['Nigeria', 'NG'], NKOR: ['North Korea', 'KP'],
  NOR: ['Norway', 'NO'], NPL: ['Nepal', 'NP'], NZ: ['New Zealand', 'NZ'], O3B: ['O3b Networks', ''],
  ORB: ['ORBCOMM', ''], PAKI: ['Pakistan', 'PK'], PERU: ['Peru', 'PE'], POL: ['Poland', 'PL'],
  POR: ['Portugal', 'PT'], PRC: ['China', 'CN'], PRY: ['Paraguay', 'PY'], PRES: ['China / ESA', ''],
  QAT: ['Qatar', 'QA'], RASC: ['RascomStar-QAF', ''], ROC: ['Taiwan', 'TW'], ROM: ['Romania', 'RO'],
  RP: ['Philippines', 'PH'], RWA: ['Rwanda', 'RW'], SAFR: ['South Africa', 'ZA'], SAUD: ['Saudi Arabia', 'SA'],
  SDN: ['Sudan', 'SD'], SEAL: ['Sea Launch', ''], SEN: ['Senegal', 'SN'], SES: ['SES', ''],
  SGJP: ['Singapore / Japan', ''], SING: ['Singapore', 'SG'], SKOR: ['South Korea', 'KR'],
  SLB: ['Solomon Islands', 'SB'], SPN: ['Spain', 'ES'], STCT: ['Singapore / Taiwan', ''],
  SVN: ['Slovenia', 'SI'], SWED: ['Sweden', 'SE'], SWTZ: ['Switzerland', 'CH'], TBD: ['To be determined', ''],
  THAI: ['Thailand', 'TH'], TMMC: ['Turkmenistan / Monaco', ''], TUN: ['Tunisia', 'TN'],
  TURK: ['Türkiye', 'TR'], UAE: ['United Arab Emirates', 'AE'], UK: ['United Kingdom', 'GB'],
  UKR: ['Ukraine', 'UA'], UNK: ['Unknown', ''], URY: ['Uruguay', 'UY'], US: ['United States', 'US'],
  USBZ: ['United States / Brazil', ''], VAT: ['Vatican City', 'VA'], VENZ: ['Venezuela', 'VE'],
  VTNM: ['Vietnam', 'VN'], ZWE: ['Zimbabwe', 'ZW'],
};

export function flagEmoji(iso2: string): string {
  if (!/^[A-Z]{2}$/.test(iso2)) return '';
  return String.fromCodePoint(...[...iso2].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function owner(code: string | undefined): { name: string; flag: string; code: string } {
  if (!code) return { name: 'Unknown', flag: '', code: '' };
  const o = OWNERS[code];
  return o ? { name: o[0], flag: flagEmoji(o[1]), code } : { name: code, flag: '', code };
}

export const LAUNCH_SITES: Record<string, string> = {
  AFETR: 'Cape Canaveral / Kennedy, USA', AFWTR: 'Vandenberg, USA', PLMSC: 'Plesetsk, Russia',
  TYMSC: 'Baikonur, Kazakhstan', FRGUI: 'Kourou, French Guiana', JSC: 'Jiuquan, China',
  TAISC: 'Taiyuan, China', VOSTO: 'Vostochny, Russia', XICLF: 'Xichang, China', WSC: 'Wenchang, China',
  SRILR: 'Sriharikota, India', RLLB: 'Mahia (Rocket Lab), New Zealand', TANSC: 'Tanegashima, Japan',
  YSLA: 'Yellow Sea launch area, China', DLS: 'Dombarovsky (Yasny), Russia', STARB: 'Starbase, USA',
  SEAL: 'Sea Launch platform', ERAS: 'Eastern Range airspace, USA', NSC: 'Naro, South Korea',
  WLPIS: 'Wallops Island, USA', KSCUT: 'Uchinoura, Japan', SCSLA: 'South China Sea launch area',
  KODAK: 'Kodiak, USA', WRAS: 'Western Range airspace, USA', KYMSC: 'Kapustin Yar, Russia',
  ANDSP: 'Andøya, Norway', SEMLS: 'Semnan, Iran', HGSTR: 'Hammaguir, Algeria', YAVNE: 'Palmachim, Israel',
  SMTS: 'Shahrud, Iran', WOMRA: 'Woomera, Australia', KWAJ: 'Kwajalein, Marshall Islands',
  YUN: 'Sohae, North Korea', JJSLA: 'Jeju sea launch area, South Korea',
};

const CATEGORY: Record<string, string> = {
  COM: 'Communications', IMG: 'Earth imaging (optical)', 'IMG-R': 'Earth imaging (radar)',
  NAV: 'Navigation', SIG: 'Signals intelligence', MET: 'Weather', 'MET-RO': 'Weather (radio occultation)',
  SCI: 'Science', AST: 'Astronomy', PLAN: 'Planetary exploration', TECH: 'Technology demonstration',
  EOSCI: 'Earth science', GEOD: 'Geodesy', CAL: 'Calibration', SS: 'Crewed spaceflight',
  EW: 'Missile early warning', BIO: 'Biology', MGRAV: 'Microgravity research', EDU: 'Education',
  RV: 'Re-entry vehicle', TARG: 'Target', WEAPON: 'Weapon', MISC: 'Miscellaneous',
};

/** GCAT category such as "COM/MET-RO" or "SIG?" -> readable purpose. */
export function purpose(cat: string | undefined): string {
  if (!cat || cat === '-') return '';
  const uncertain = cat.includes('?');
  const parts = cat.replace(/[?*]/g, '').split('/').map((p) => CATEGORY[p] ?? p);
  return parts.join(' + ') + (uncertain ? ' (uncertain)' : '');
}

const CLASS: Record<string, string> = { A: 'Amateur / academic', B: 'Commercial', C: 'Civil government', D: 'Defence' };
export function sector(cls: string | undefined): string {
  if (!cls || cls === '-') return '';
  return [...cls].map((c) => CLASS[c] ?? c).join(' + ');
}

/** Constellations without a per-satellite encyclopedia entry: name prefix -> English Wikipedia title. */
export const CONSTELLATION_ARTICLES: [RegExp, string][] = [
  [/^STARLINK/, 'Starlink'], [/^ONEWEB/, 'Eutelsat OneWeb'], [/^IRIDIUM/, 'Iridium satellite constellation'],
  [/^GLOBALSTAR/, 'Globalstar'], [/^(GPS|NAVSTAR)/, 'Global Positioning System'],
  [/^(GSAT0|GALILEO)/, 'Galileo (satellite navigation)'], [/^BEIDOU/, 'BeiDou'],
  [/^(QIANFAN|G60)/, 'Qianfan'], [/^KUIPER/, 'Project Kuiper'], [/^(FLOCK|DOVE|SKYSAT)/, 'Planet Labs'],
  [/^LEMUR/, 'Spire Global'], [/^YAOGAN/, 'Yaogan'], [/^ORBCOMM/, 'Orbcomm'], [/^O3B/, 'O3b'],
  [/^(ISS|POISK|NAUKA|ZARYA)/, 'International Space Station'], [/^(CSS|TIANHE|WENTIAN|MENGTIAN)/, 'Tiangong space station'],
  [/^ICEYE/, 'ICEYE'], [/^(HAWK|HAWKEYE)/, 'HawkEye 360'], [/^JILIN/, 'Jilin-1'], [/^(GUOWANG|HULIANWANG)/, 'Guowang'],
];
