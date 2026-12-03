/* Thunder Basin 8 — car.js
   Chunky 70s rally coupe physics. Fixed-step only.
   Top speed 520 u/s (187 km/h). Accel 380 u/s^2 below 60% speed, 200
   above; brake 980; drag -(0.9 + 0.0007 v^2); off-track drag x2.6 and
   grip x0.5. Steering 2.9 rad/s slow -> 1.0 at top speed, scaled by
   min(1, v/90). Lateral grip 11/s normal, 6 off-track, 3 handbrake. */
'use strict';

TB.makeCar = function (idx, isPlayer, color, name, skill) {
  return {
    idx: idx, isPlayer: isPlayer, color: color, name: name, skill: skill || 1,
    x: 0, y: 0, angle: 0, v: 0, vx: 0, vy: 0,
    s: 0, lap: 1, hint: 0, lat: 0, offTrack: false,
    drift: 0, handbrake: false, steerVis: 0,
    lapStart: 0, lapTimes: [], bestLap: null,
    progress: 0, rank: idx + 1,
    recover: 0,               /* seconds left of post-wall recovery (AI) */
    wallCooldown: 0,
    input: { up: false, down: false, left: false, right: false, hb: false },
    ai: { steer: 0, throttle: 1, brake: false, targetS: 0 }
  };
};

TB.placeCar = function (car, s, off) {
  var pt = TB.track.pointAtS(s, off);
  car.x = pt.x; car.y = pt.y; car.angle = pt.angle;
  car.v = 0; car.vx = 0; car.vy = 0; car.s = ((s % TB.track.length) + TB.track.length) % TB.track.length;
  car.hint = TB.track.indexAtS(car.s);
  car.lat = off; car.drift = 0;
  car.totalS = car.s;   /* monotonic arc distance, never wraps (ranking) */
};

TB.resetRace = function () {
  TB.cars = [];
  TB.player = TB.makeCar(0, true, TB.C.cream, 'YOU', 1);
  TB.cars.push(TB.player);
  for (var i = 0; i < 5; i++) {
    TB.cars.push(TB.makeCar(i + 1, false, TB.AI_COLORS[i], TB.AI_NAMES[i], 0.86 + i * 0.035));
  }
  /* staggered grid behind the finish line */
  var L = TB.track.length;
  for (var j = 0; j < TB.cars.length; j++) {
    var row = Math.floor(j / 2), col = j % 2;
    TB.placeCar(TB.cars[j], L - 60 - row * 95, col === 0 ? -42 : 42);
    TB.cars[j].lap = 1; TB.cars[j].lapStart = 0; TB.cars[j].lapTimes = [];
  }
  TB.raceTime = 0; TB.lapTimes = [];
  TB.finalLapShown = false; TB.lastCount = 99;
  TB.playerRank = 1; TB.finishedRank = 0; TB.results = null;
  TB.skids = []; TB.dust = []; TB.speedLines = [];
  TB.message = null; TB.hitStop = 0; TB.shake = 0; TB.flash = 0;
  TB.cam.x = TB.player.x; TB.cam.y = TB.player.y - 200; TB.cam.vx = 0; TB.cam.vy = 0;
};

TB.playerDrive = function (c, dt) {
  var inp = TB.inputState;
  c.input.up = inp.up; c.input.down = inp.down;
  c.input.left = inp.left; c.input.right = inp.right;
  c.input.hb = inp.hb;
  c.handbrake = inp.hb;
};

TB.carStep = function (c, dt) {
  var inp = c.input;
  var speed = c.v;
  var absV = Math.abs(speed);
  /* --- longitudinal --- */
  var accel = 0;
  if (inp.up) accel = absV < 312 ? 380 : 200;
  if (inp.down) {
    if (speed > 5) accel = -980;                 /* brake */
    else accel = -220;                           /* reverse once stopped */
  }
  if (c.handbrake) accel -= 120;                 /* handbrake drag */
  var drag = -(0.9 + 0.0007 * speed * speed) * Math.sign(speed || 1);
  if (c.offTrack) drag *= 2.6;
  speed += (accel + drag) * dt;
  if (!inp.up && !inp.down) {
    /* coast: drag already applied; extra rolling stop */
    if (absV < 4 && !inp.down) speed = 0;
  }
  speed = TB.clamp(speed, -140, 520);
  c.v = speed;
  /* --- steering --- */
  var steerIn = (inp.left ? -1 : 0) + (inp.right ? 1 : 0);
  /* c.input is authoritative: playerDrive copies the keyboard into it,
     aiDrive writes it for autopilot/AI — never override it here. */
  var spdScale = Math.min(1, absV / 90);
  var maxTurn = TB.lerp(2.9, 1.0, TB.clamp(absV / 520, 0, 1)) * spdScale;
  var yaw = maxTurn * (c.handbrake ? 1.35 : 1);
  var dir = speed >= 0 ? 1 : -1;
  c.angle += steerIn * yaw * dir * dt;
  c.steerVis = TB.lerp(c.steerVis, steerIn, Math.min(1, dt * 10));
  /* --- velocity: forward + lateral grip --- */
  var fx = Math.cos(c.angle), fy = Math.sin(c.angle);
  var fwd = c.vx * fx + c.vy * fy;
  var latX = c.vx - fwd * fx, latY = c.vy - fwd * fy;
  var grip = c.handbrake ? 3.0 : (c.offTrack ? 6 : 11);
  var decay = Math.exp(-grip * dt);
  latX *= decay; latY *= decay;
  c.vx = fwd * fx + latX;
  c.vy = fwd * fy + latY;
  /* keep forward speed honest with v */
  var fwdNow = c.vx * fx + c.vy * fy;
  if (Math.abs(fwdNow - speed) > 1) {
    c.vx += (speed - fwdNow) * fx;
    c.vy += (speed - fwdNow) * fy;
  }
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  /* --- track position / off-track --- */
  var near = TB.track.nearest(c.x, c.y, c.hint);
  c.hint = near.i; c.lat = near.lat;
  c.offTrack = Math.abs(near.lat) > near.hw;
  /* progress along the line: unwrap s so it keeps increasing */
  var ds = near.s - c.s;
  if (ds > TB.track.length / 2) ds -= TB.track.length;
  if (ds < -TB.track.length / 2) ds += TB.track.length;
  if (Math.abs(ds) < 400) { c.s += ds; c.totalS = (c.totalS || 0) + ds; }
  c.s = ((c.s % TB.track.length) + TB.track.length) % TB.track.length;
  c.progress = c.totalS;
  /* drift amount: angle vs velocity heading */
  var velA = Math.atan2(c.vy, c.vx);
  c.drift = Math.abs(c.v) > 60 ? Math.abs(TB.wrapAngle(c.angle - velA)) : 0;
  /* --- wall: clamp to road edge, lose speed, hit-stop + shake --- */
  if (c.wallCooldown > 0) c.wallCooldown -= dt;
  if (Math.abs(near.lat) > near.hw + 6 && c.wallCooldown <= 0) {
    var over = Math.abs(near.lat) - near.hw;
    var p = TB.track.pts[near.i];
    var side = near.lat > 0 ? 1 : -1;
    c.x = p.x + p.nx * side * (near.hw + 2);
    c.y = p.y + p.ny * side * (near.hw + 2);
    c.vx *= 0.55; c.vy *= 0.55; c.v *= 0.55;
    c.wallCooldown = 0.6;
    if (c.isPlayer) {
      if (Math.abs(c.v) > 300) TB.hitStop = 0.04;
      TB.shake = 6;
      TB.audio.thud();
    }
    if (!c.isPlayer) c.recover = Math.max(c.recover, 1.5);
  }
  /* --- skid marks + dust --- */
  var sliding = c.drift > 0.22 && Math.abs(c.v) > 120;
  if (sliding || c.handbrake) {
    TB.addSkid(c);
    if (TB.dust.length < 60 && TB.rng() < 0.6) TB.addDust(c);
  } else if (c.offTrack && Math.abs(c.v) > 150 && TB.rng() < 0.3) {
    if (TB.dust.length < 60) TB.addDust(c);
  }
  /* speed lines above 82% of top speed */
  if (Math.abs(c.v) > 426 && c.isPlayer && TB.rng() < 0.5) {
    TB.speedLines.push({ x: c.x + (TB.rng() - 0.5) * 900, y: c.y + (TB.rng() - 0.5) * 600, life: 0.25, a: c.angle });
  }
};

TB.addSkid = function (c) {
  var bx = Math.cos(c.angle + Math.PI / 2), by = Math.sin(c.angle + Math.PI / 2);
  for (var k = -1; k <= 1; k += 2) {
    var wx = c.x - Math.cos(c.angle) * 14 + bx * 13 * k;
    var wy = c.y - Math.sin(c.angle) * 14 + by * 13 * k;
    TB.skids.push({ x: wx, y: wy, px: c.x, py: c.y, life: 5, k: k, a: c.angle });
  }
  if (TB.skids.length > 900) TB.skids.splice(0, TB.skids.length - 900);
};

TB.addDust = function (c) {
  var bx = Math.cos(c.angle + Math.PI / 2), by = Math.sin(c.angle + Math.PI / 2);
  TB.dust.push({
    x: c.x - Math.cos(c.angle) * 20 + bx * (TB.rng() - 0.5) * 30,
    y: c.y - Math.sin(c.angle) * 20 + by * (TB.rng() - 0.5) * 30,
    vx: (TB.rng() - 0.5) * 60, vy: (TB.rng() - 0.5) * 60,
    r: 6 + TB.rng() * 10, life: 0.7 + TB.rng() * 0.5, max: 1.2
  });
};

/* Pre-seed skid marks behind a car (drift demo). */
TB.seedSkids = function (c, n) {
  for (var i = 0; i < n; i++) {
    var back = 30 + i * 9;
    var px = c.x - Math.cos(c.angle) * back, py = c.y - Math.sin(c.angle) * back;
    var bx = Math.cos(c.angle + Math.PI / 2), by = Math.sin(c.angle + Math.PI / 2);
    var sway = Math.sin(i * 0.55) * 14;
    TB.skids.push({ x: px + bx * (13 + sway * 0.3), y: py + by * (13 + sway * 0.3), px: px, py: py, life: 5, k: 1, a: c.angle });
    TB.skids.push({ x: px - bx * 13, y: py - by * 13, px: px, py: py, life: 5, k: -1, a: c.angle });
    if (i % 3 === 0) TB.dust.push({ x: px + (TB.rng() - 0.5) * 26, y: py + (TB.rng() - 0.5) * 26, vx: 0, vy: 0, r: 9 + TB.rng() * 9, life: 0.9, max: 1.2 });
  }
};

TB.updateParticles = function (dt) {
  for (var i = TB.skids.length - 1; i >= 0; i--) {
    TB.skids[i].life -= dt;
    if (TB.skids[i].life <= 0) TB.skids.splice(i, 1);
  }
  for (var j = TB.dust.length - 1; j >= 0; j--) {
    var d = TB.dust[j];
    d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += dt * 14;
    if (d.life <= 0) TB.dust.splice(j, 1);
  }
  for (var k = TB.speedLines.length - 1; k >= 0; k--) {
    TB.speedLines[k].life -= dt;
    if (TB.speedLines[k].life <= 0) TB.speedLines.splice(k, 1);
  }
  if (TB.flash > 0) TB.flash -= dt;
};
