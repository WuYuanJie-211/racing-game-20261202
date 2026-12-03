/* Thunder Basin 8 — boot.js
   One namespace (TB), fixed 60 Hz simulation with an accumulator, camera
   spring, deterministic demo modes. No Date.now inside the simulation:
   demo runs are a fixed number of fixed steps from a seeded RNG, so the
   same demo flag always renders the same pixels. */
'use strict';
var TB = {};

TB.W = 1600; TB.H = 900;
TB.DT = 1 / 60;
TB.TOTAL_LAPS = 3;
TB.NUM_CARS = 6;

/* ---- utils ---- */
TB.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
TB.lerp = function (a, b, t) { return a + (b - a) * t; };
TB.wrapAngle = function (a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
TB.angleLerp = function (a, b, t) { return a + TB.wrapAngle(b - a) * t; };
/* mulberry32 — the only RNG in the simulation. */
TB.mulberry32 = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
TB.fmtTime = function (sec) {
  if (sec == null || !isFinite(sec)) return '--:--.--';
  var m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
};
TB.fmtKmh = function (v) { return Math.round(Math.abs(v) * 0.36); };

/* ---- palette (flat fills only, one soft vignette) ---- */
TB.C = {
  sand: '#E3A85F', sandShadow: '#C4874A', bush: '#8E9A57',
  asphalt: '#332C44', bridge: '#272237', kerbCream: '#F7E9CC', kerbRed: '#D9453C',
  ink: '#1B1526', mint: '#4FE3B4', magenta: '#FF3D7F', gold: '#F2B33D',
  cream: '#F7E9CC', wood: '#8A5A33', woodDark: '#6E4525',
  panel: 'rgba(27,21,38,0.55)'
};
TB.AI_COLORS = ['#FF3D7F', '#F2B33D', '#6C7BA8', '#7C8C4A', '#EFE9E0'];
TB.AI_NAMES = ['ROSA', 'DUSTY', 'SLATE', 'SAGE', 'GHOST'];

/* ---- state ---- */
TB.state = 'title';            /* title | countdown | racing | paused | finished */
TB.paused = false;
TB.time = 0;                   /* sim seconds, fixed-step only */
TB.raceTime = 0;
TB.countdown = 0;
TB.message = null;             /* {text, sub, until, color} */
TB.muted = false;
TB.zoom = 1.0;
TB.camDrag = { x: 0, y: 0 };   /* mouse-drag look offset, springs back */
TB.demo = null;                /* 'finish' | 'crossing' | 'drift' | 'results' */
TB.demoDone = false;
TB.seed = 7;
TB.rng = TB.mulberry32(7);
TB.cam = { x: 0, y: -400, vx: 0, vy: 0 };
TB.shake = 0;                  /* px, decays */
TB.hitStop = 0;                /* seconds of freeze after a hard wall hit */
TB.flash = 0;                  /* white flash timer (finish) */
TB.finishedRank = 0;
TB.results = null;             /* {total, best, laps[], rank} */
TB.titleT = 0;

TB.canvas = null;
TB.ctx = null;

TB.query = function () {
  var q = {};
  var s = window.location.search.replace(/^\?/, '');
  if (!s) return q;
  var parts = s.split('&');
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split('=');
    q[decodeURIComponent(kv[0])] = kv.length > 1 ? decodeURIComponent(kv[1]) : '';
  }
  return q;
};

TB.showMessage = function (text, sub, dur, color) {
  TB.message = { text: text, sub: sub || '', until: TB.time + dur, color: color || TB.C.cream };
};

/* Camera: critically damped spring (k=42, zeta=0.92) toward
   player pos + 0.35 * velocity, clamped to 180 px of lookahead,
   plus any drag offset. North-up, never rotates. */
TB.updateCamera = function (dt) {
  var p = TB.player;
  if (!p) return;
  var lx = TB.clamp(p.vx * 0.35, -180, 180);
  var ly = TB.clamp(p.vy * 0.35, -180, 180);
  var tx = p.x + lx + TB.camDrag.x;
  var ty = p.y + ly + TB.camDrag.y;
  var k = 42, z = 0.92;
  var damp = 2 * z * Math.sqrt(k);
  TB.cam.vx += ((tx - TB.cam.x) * k - TB.cam.vx * damp) * dt;
  TB.cam.vy += ((ty - TB.cam.y) * k - TB.cam.vy * damp) * dt;
  TB.cam.x += TB.cam.vx * dt;
  TB.cam.y += TB.cam.vy * dt;
  /* drag offset springs back to zero on release */
  if (!TB.dragging) {
    TB.camDrag.x *= Math.pow(0.001, dt);
    TB.camDrag.y *= Math.pow(0.001, dt);
    if (Math.abs(TB.camDrag.x) < 0.5) TB.camDrag.x = 0;
    if (Math.abs(TB.camDrag.y) < 0.5) TB.camDrag.y = 0;
  }
  if (TB.shake > 0) TB.shake = Math.max(0, TB.shake - dt * 30);
};

/* One fixed simulation step. */
TB.step = function () {
  TB.time += TB.DT;
  if (TB.state === 'countdown') {
    TB.countdown -= TB.DT;
    if (TB.countdown <= 0) { TB.state = 'racing'; TB.showMessage('GO!', '', 0.9, TB.C.mint); TB.audio.beep(880, 0.25); }
    return;
  }
  if (TB.state !== 'racing') return;
  TB.raceTime += TB.DT;
  for (var i = 0; i < TB.cars.length; i++) {
    var c = TB.cars[i];
    if (c === TB.player && TB.demo) TB.aiDrive(c, TB.DT);   /* demo: autopilot */
    else if (c !== TB.player) TB.aiDrive(c, TB.DT);
    else TB.playerDrive(c, TB.DT);
    TB.carStep(c, TB.DT);
  }
  TB.updateRace(TB.DT);
  TB.updateParticles(TB.DT);
  TB.updateCamera(TB.DT);
};

/* Main loop: fixed-step accumulator, render every frame. */
TB.acc = 0; TB.lastT = 0;
TB.frame = function (t) {
  requestAnimationFrame(TB.frame);
  if (!TB.lastT) TB.lastT = t;
  var dt = Math.min(0.1, (t - TB.lastT) / 1000);
  TB.lastT = t;
  if (TB.hitStop > 0) { TB.hitStop -= dt; TB.render(); return; }
  if (!TB.paused && !TB.demoDone) {
    TB.acc += dt;
    var n = 0;
    while (TB.acc >= TB.DT && n < 5) { TB.step(); TB.acc -= TB.DT; n++; }
    if (n === 5) TB.acc = 0;
  } else if (TB.state === 'title') {
    TB.updateCamera(dt);
  }
  if (TB.state === 'title') TB.titleT += dt;
  TB.render();
};

TB.fit = function () {
  var cv = TB.canvas;
  var scale = Math.min(window.innerWidth / TB.W, window.innerHeight / TB.H);
  cv.style.width = Math.floor(TB.W * scale) + 'px';
  cv.style.height = Math.floor(TB.H * scale) + 'px';
};

TB.startRace = function () {
  TB.resetRace();
  TB.state = 'countdown';
  TB.countdown = 3.0;
  TB.showMessage('3', '', 0.8, TB.C.cream);
  TB.audio.unlock();
};

TB.togglePause = function () {
  if (TB.state === 'racing' || TB.state === 'countdown') {
    TB.paused = !TB.paused;
  }
};

/* Deterministic demo setup: place cars, run 90 fixed steps, freeze. */
TB.setupDemo = function (mode) {
  TB.demo = mode;
  TB.resetRace();
  TB.state = 'racing';
  var L = TB.track.length;
  if (mode === 'finish') {
    /* Player starts 700 before the line at 489 u/s; the 90 fixed steps
       carry him across it (lap 2 -> 3, FINAL LAP banner fires for real).
       AI start staggered so they end 60 / 110 behind him. */
    var p = TB.player;
    TB.placeCar(p, L - 700, 0); p.lap = 2; p.v = 489; p.angle = TB.track.angleAt(L - 700);
    p.bestLap = 34.10; p.lapStart = 0;
    TB.placeCar(TB.cars[1], L - 750, 30); TB.cars[1].lap = 2; TB.cars[1].v = 470;
    TB.placeCar(TB.cars[2], L - 800, -40); TB.cars[2].lap = 2; TB.cars[2].v = 470;
    TB.placeCar(TB.cars[3], L - 950, 20); TB.cars[3].lap = 2; TB.cars[3].v = 460;
    TB.placeCar(TB.cars[4], L - 1110, -30); TB.cars[4].lap = 2; TB.cars[4].v = 460;
    TB.placeCar(TB.cars[5], L - 1390, 0); TB.cars[5].lap = 2; TB.cars[5].v = 450;
    TB.raceTime = 112.3;
    TB.lapTimes = [38.50, 42.60];
    TB.cam.x = p.x; TB.cam.y = p.y; TB.cam.vx = 0; TB.cam.vy = 0;
    for (var fi = 0; fi < 110; fi++) TB.step();
    /* freeze the cover frame: 176 km/h, player low-centre so the gantry
       clears the top-centre timer; the two chasers re-posed 60 / 110
       behind the line, still on lap 2, player P1 */
    p.v = 489;
    TB.placeCar(TB.cars[1], L - 5, 30); TB.cars[1].v = 470; TB.cars[1].lap = 2;
    TB.cars[1].angle = TB.track.angleAt(L - 5);
    TB.placeCar(TB.cars[2], L - 55, -40); TB.cars[2].v = 460; TB.cars[2].lap = 2;
    TB.cars[2].angle = TB.track.angleAt(L - 55);
    TB.playerRank = 1; TB.cars[1].rank = 2; TB.cars[2].rank = 3;
    if (TB.message) TB.message.sub = 'P1 — hold it';
    TB.cam.x = p.x; TB.cam.y = p.y - 180; TB.cam.vx = 0; TB.cam.vy = 0;
    TB.demoDone = true;
    return;
  } else if (mode === 'crossing') {
    TB.zoom = 0.85;
    var sBridge = TB.track.sAtT(Math.PI / 2);
    var sUnder = TB.track.sAtT(3 * Math.PI / 2);
    TB.placeCar(TB.player, sBridge - 600, 0);
    TB.player.v = 430; TB.player.angle = TB.track.angleAt(sBridge - 600);
    TB.player.bestLap = 34.10;
    TB.placeCar(TB.cars[1], sUnder - 550, 0); TB.cars[1].v = 380;
    TB.placeCar(TB.cars[2], sBridge - 900, 40); TB.cars[2].v = 400;
    TB.placeCar(TB.cars[3], sBridge + 200, -30); TB.cars[3].v = 380;
    TB.placeCar(TB.cars[4], sUnder + 300, 20); TB.cars[4].v = 380;
    TB.placeCar(TB.cars[5], sUnder - 1200, 0); TB.cars[5].v = 380;
    TB.player.lap = 2; TB.raceTime = 61.4;
    TB.cam.x = TB.player.x; TB.cam.y = TB.player.y; TB.cam.vx = 0; TB.cam.vy = 0;
  } else if (mode === 'drift') {
    var sApex = TB.track.sAtT(Math.PI);
    TB.placeCar(TB.player, sApex - 60, -20);
    TB.player.v = 367; TB.player.angle = TB.track.angleAt(sApex - 60) + 0.55;
    TB.player.drift = 0.55; TB.player.handbrake = true;
    TB.placeCar(TB.cars[1], sApex + 90, 30); TB.cars[1].v = 350;
    TB.placeCar(TB.cars[2], sApex - 260, -40); TB.cars[2].v = 340;
    TB.placeCar(TB.cars[3], sApex + 700, 0); TB.cars[3].v = 340;
    TB.placeCar(TB.cars[4], sApex - 900, 20); TB.cars[4].v = 340;
    TB.placeCar(TB.cars[5], sApex + 1400, -20); TB.cars[5].v = 340;
    TB.player.lap = 2; TB.raceTime = 48.7; TB.player.bestLap = 34.10;
    TB.cam.x = TB.player.x; TB.cam.y = TB.player.y; TB.cam.vx = 0; TB.cam.vy = 0;
    for (var di = 0; di < 30; di++) TB.step();
    /* re-pose the drift at the apex for the frame: 132 km/h, sideways */
    var dp = TB.player;
    TB.placeCar(dp, sApex + 120, -20);
    dp.v = 367; dp.angle = TB.track.angleAt(sApex + 120) + 0.5; dp.drift = 0.5;
    dp.lap = 2;
    TB.seedSkids(dp, 26);
    TB.playerRank = 2;
    TB.cam.x = dp.x; TB.cam.y = dp.y; TB.cam.vx = 0; TB.cam.vy = 0;
    TB.demoDone = true;
    return;
  } else if (mode === 'results') {
    TB.placeCar(TB.player, 8, 0); TB.player.lap = 3; TB.player.v = 120;
    TB.placeCar(TB.cars[1], L - 60, 30);
    TB.placeCar(TB.cars[2], L - 110, -40);
    TB.finishRace(1, [38.50, 43.82, 34.10], 116.42, 34.10);
    TB.cam.x = TB.player.x; TB.cam.y = TB.player.y; TB.cam.vx = 0; TB.cam.vy = 0;
    TB.demoDone = true;
    return;
  }
  for (var i = 0; i < 90; i++) TB.step();
  TB.demoDone = true;
  /* NOTE: do NOT set TB.paused — the HUD would draw a PAUSED overlay.
     demoDone alone freezes the simulation; rendering continues. */
};

TB.init = function () {
  TB.canvas = document.getElementById('game');
  TB.ctx = TB.canvas.getContext('2d');
  TB.buildTrack();
  TB.buildDecor();
  TB.audio.init();
  var q = TB.query();
  if (q.seed) TB.seed = parseInt(q.seed, 10) || 7;
  TB.rng = TB.mulberry32(TB.seed);
  TB.resetRace();
  TB.fit();
  window.addEventListener('resize', TB.fit);
  if (q.demo) {
    TB.setupDemo(q.demo);
  } else {
    /* title screen: camera slowly orbits the crossing for a backdrop */
    TB.cam.x = 0; TB.cam.y = -300;
  }
  requestAnimationFrame(TB.frame);
};
