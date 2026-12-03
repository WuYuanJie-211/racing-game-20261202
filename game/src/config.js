// Sunset GP — shared constants and helpers.
// Original top-down 2D racing game. No external assets, no network.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const ROAD_HALF = 58;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
// Pixels per second -> km/h display scale.
export const KMH_PER_PXS = 0.5;

export const COLORS = {
  grass: '#2e5d33',
  grassDark: '#27522c',
  grassWarm: '#3d6e37',
  road: '#3a3f46',
  roadDark: '#31363d',
  curbRed: '#d23b2e',
  curbWhite: '#f5f5f5',
  lineYellow: '#f7c948',
  player: '#ffd21f',
  boost: '#37e0ff',
  sunOrange: '#ff9a3d',
  hudBg: 'rgba(12, 12, 18, 0.62)',
  hudText: '#ffffff',
  hudAccent: '#ffd21f',
};

// Deterministic seeded random generator (mulberry32).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Format seconds as M:SS.cc
export function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + s.toFixed(2).padStart(5, '0');
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return n + 'th';
}
