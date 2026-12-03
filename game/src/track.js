// Sunset GP — Sunset Loop track.
// Closed Catmull-Rom spline through 12 control points: long main straight,
// fast sweep, hairpin, S-bends. Checkpoint + boost-pad data included.
import { ROAD_HALF } from './config.js';

export const CONTROL_POINTS = [
  [320, 1350],
  [950, 1380],
  [1600, 1360],
  [2100, 1250],
  [2320, 900],
  [2200, 480],
  [1750, 330],
  [1300, 420],
  [1050, 650],
  [700, 300],
  [380, 420],
  [260, 850],
];

const SEGMENTS_PER_SPAN = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline: points, tangents, normals, arc lengths.
export function buildTrack() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < SEGMENTS_PER_SPAN; j++) {
      pts.push(catmullRom(p0, p1, p2, p3, j / SEGMENTS_PER_SPAN));
    }
  }
  const count = pts.length;
  const tangents = [];
  const normals = [];
  const cum = [0];
  for (let i = 0; i < count; i++) {
    const a = pts[(i + 1) % count];
    const b = pts[(i - 1 + count) % count];
    let tx = a[0] - b[0];
    let ty = a[1] - b[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    tangents.push([tx, ty]);
    normals.push([-ty, tx]);
    if (i > 0) {
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
  }
  const closing = Math.hypot(pts[0][0] - pts[count - 1][0], pts[0][1] - pts[count - 1][1]);
  const length = cum[count - 1] + closing;
  // Two mid-lap checkpoints: a lap only counts after both are passed.
  const checkpoints = [
    { s: length / 3, bit: 1 },
    { s: (2 * length) / 3, bit: 2 },
  ];
  // Two boost pads on the straights.
  const boostPads = [{ s: length * 0.14 }, { s: length * 0.62 }];
  return { points: pts, tangents, normals, cum, length, count, checkpoints, boostPads, roadHalf: ROAD_HALF };
}

// Track point at arc distance s (wraps around the loop).
export function pointAt(track, s) {
  const L = track.length;
  s = ((s % L) + L) % L;
  let lo = 0;
  let hi = track.count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.cum[mid] <= s) lo = mid;
    else hi = mid - 1;
  }
  const i = lo;
  const j = (i + 1) % track.count;
  const segLen = track.cum[j] > track.cum[i] ? track.cum[j] - track.cum[i] : L - track.cum[i];
  const f = segLen > 0 ? (s - track.cum[i]) / segLen : 0;
  const x = track.points[i][0] + (track.points[j][0] - track.points[i][0]) * f;
  const y = track.points[i][1] + (track.points[j][1] - track.points[i][1]) * f;
  return {
    x,
    y,
    angle: Math.atan2(track.tangents[i][1], track.tangents[i][0]),
    index: i,
    normal: track.normals[i],
    tangent: track.tangents[i],
  };
}

// Nearest centerline sample to (x, y): coarse scan then local refine.
export function nearestOnTrack(track, x, y) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < track.count; i += 4) {
    const dx = track.points[i][0] - x;
    const dy = track.points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  for (let k = -6; k <= 6; k++) {
    const i = (best + k + track.count) % track.count;
    const dx = track.points[i][0] - x;
    const dy = track.points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return {
    index: best,
    s: track.cum[best],
    dist: Math.sqrt(bestD),
    normal: track.normals[best],
    tangent: track.tangents[best],
  };
}
