/* Thunder Basin 8 — track.js
   Gerono lemniscate centreline, 512 samples. The two branches cross at
   the origin (~62 deg); the t ~ pi/2 branch rides the wooden bridge,
   the t ~ 3pi/2 branch passes underneath. */
'use strict';

TB.buildTrack = function () {
  var N = 512;
  var pts = [];
  for (var i = 0; i < N; i++) {
    var t = (i / N) * Math.PI * 2;
    var x = 1480 * Math.cos(t);
    var y = 900 * Math.sin(t) * Math.cos(t) * (1 + 0.16 * Math.cos(2 * t));
    pts.push({ x: x, y: y, t: t });
  }
  /* tangents + cumulative arc length */
  var cum = [0];
  for (var j = 0; j < N; j++) {
    var a = pts[j], b = pts[(j + 1) % N];
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    cum.push(cum[j] + d);
  }
  var length = cum[N];
  for (var k = 0; k < N; k++) {
    var p0 = pts[(k - 1 + N) % N], p1 = pts[(k + 1) % N];
    var tx = p1.x - p0.x, ty = p1.y - p0.y;
    var tl = Math.sqrt(tx * tx + ty * ty) || 1;
    pts[k].tx = tx / tl; pts[k].ty = ty / tl;
    pts[k].nx = -pts[k].ty; pts[k].ny = pts[k].tx;
    pts[k].s = cum[k];
  }
  /* curvature via angle change of tangent over arc length */
  for (var m = 0; m < N; m++) {
    var a0 = Math.atan2(pts[(m - 1 + N) % N].ty, pts[(m - 1 + N) % N].tx);
    var a1 = Math.atan2(pts[(m + 1) % N].ty, pts[(m + 1) % N].tx);
    var ds = cum[Math.min(m + 1, N)] - cum[Math.max(m - 1, 0)];
    if (m === 0) ds = cum[1] + (length - cum[N - 1]);
    if (m === N - 1) ds = (length - cum[N - 2]) + cum[1];
    pts[m].curv = TB.wrapAngle(a1 - a0) / Math.max(ds, 1);
  }
  TB.track = {
    pts: pts, N: N, length: length,
    halfWidth: 104,           /* road 208 wide, ~5.8 car widths */
    /* Two pinch islands (t ~ 0.15pi and 1.35pi) narrow the road to 140. */
    halfWidthAt: function (t) {
      var pinch = function (tc) {
        var d = Math.abs(TB.wrapAngle(t - tc));
        if (d > 0.35) return 0;
        var f = 1 - d / 0.35;
        return f * f * 34;    /* 104 -> 70 */
      };
      return 104 - pinch(0.15 * Math.PI) - pinch(1.35 * Math.PI);
    },
    indexAtS: function (s) {
      s = ((s % length) + length) % length;
      /* binary search on cumulative s */
      var lo = 0, hi = N - 1;
      while (lo < hi) {
        var mid = (lo + hi + 1) >> 1;
        if (cum[mid] <= s) lo = mid; else hi = mid - 1;
      }
      return lo;
    },
    pointAtS: function (s, off) {
      var i = this.indexAtS(s);
      var p = pts[i];
      var o = off || 0;
      return { x: p.x + p.nx * o, y: p.y + p.ny * o, nx: p.nx, ny: p.ny, angle: Math.atan2(p.ty, p.tx), t: p.t, curv: p.curv, hw: this.halfWidthAt(p.t) };
    },
    angleAt: function (s) { return this.pointAtS(s, 0).angle; },
    sAtT: function (t) {
      var best = 0, bd = 1e9;
      for (var i = 0; i < N; i++) {
        var d = Math.abs(TB.wrapAngle(pts[i].t - t));
        if (d < bd) { bd = d; best = i; }
      }
      return pts[best].s;
    },
    /* Nearest centreline sample, seeded by a hint index and searched
       locally; falls back to a full scan (used on placement/reset). */
    nearest: function (x, y, hint) {
      var bestI = 0, bestD = 1e18;
      var scan = function (i) {
        var dx = x - pts[i].x, dy = y - pts[i].y;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; bestI = i; }
      };
      if (hint != null) {
        for (var k = -48; k <= 48; k++) scan((hint + k + N) % N);
        /* if the local window is far away, do the full scan */
        if (bestD > 400 * 400) for (var j = 0; j < N; j++) scan(j);
      } else {
        for (var j2 = 0; j2 < N; j2++) scan(j2);
      }
      var p = pts[bestI];
      var rx = x - p.x, ry = y - p.y;
      var along = rx * p.tx + ry * p.ty;
      var lat = rx * p.nx + ry * p.ny;
      var s = p.s + along;
      s = ((s % length) + length) % length;
      return { i: bestI, s: s, lat: lat, along: along, dist: Math.sqrt(bestD), p: p, hw: this.halfWidthAt(p.t) };
    },
    /* True when the sample's branch is the bridge branch (near t=pi/2)
       and close to the crossing, i.e. this stretch is elevated. */
    isBridge: function (t) {
      var d = Math.abs(TB.wrapAngle(t - Math.PI / 2));
      return d < 0.55;
    },
    isNearCrossing: function (x, y) { return Math.abs(x) < 420 && Math.abs(y) < 320; }
  };
};

/* Static decoration, seeded so every run looks the same. */
TB.buildDecor = function () {
  var rng = TB.mulberry32(20261202);
  TB.decor = { dunes: [], bushes: [], billboards: [] };
  /* dune blobs: soft sand-shadow ellipses, 0.55 alpha at draw time */
  for (var i = 0; i < 26; i++) {
    var a = rng() * Math.PI * 2, r = 700 + rng() * 1500;
    TB.decor.dunes.push({
      x: Math.cos(a) * r * 1.15, y: Math.sin(a) * r * 0.62,
      rx: 220 + rng() * 420, ry: 90 + rng() * 160, rot: rng() * Math.PI
    });
  }
  /* 900 bush seed points, kept off the asphalt */
  var tries = 0;
  while (TB.decor.bushes.length < 900 && tries < 20000) {
    tries++;
    var bx = (rng() * 2 - 1) * 1750, by = (rng() * 2 - 1) * 1050;
    var near = TB.track.nearest(bx, by, null);
    if (near.dist < near.hw + 46) continue;
    TB.decor.bushes.push({ x: bx, y: by, r: 5 + rng() * 9, a: rng() * Math.PI * 2 });
  }
  /* roadside billboards, off-track, facing the road */
  var billDefs = [
    { s: 900, off: 190, text: 'DUNE COLA', c1: '#D9453C', c2: '#F7E9CC' },
    { s: 3300, off: -230, text: 'BASIN OIL', c1: '#1B1526', c2: '#F2B33D' },
    { s: 5100, off: 195, text: '8TH GEAR', c1: '#4FE3B4', c2: '#1B1526' },
    { s: 6600, off: -195, text: 'DUNE COLA', c1: '#D9453C', c2: '#F7E9CC' }
  ];
  for (var b = 0; b < billDefs.length; b++) {
    var pt = TB.track.pointAtS(billDefs[b].s, billDefs[b].off);
    TB.decor.billboards.push({ x: pt.x, y: pt.y, angle: pt.angle, text: billDefs[b].text, c1: billDefs[b].c1, c2: billDefs[b].c2 });
  }
};
