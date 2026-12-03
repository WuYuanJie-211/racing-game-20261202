/* Thunder Basin 8 — ai.js
   Opponents follow a precomputed racing line (offset toward the inside
   of each corner), brake to corner speed sqrt(grip * radius) * 0.9,
   run a +/-6% rubber band, steer clear of the car ahead, and recover
   for 1.5 s after a wall hit. */
'use strict';

TB.aiDrive = function (c, dt) {
  if (c.recover > 0) c.recover -= dt;
  var L = TB.track.length;
  /* racing line: look ahead, offset toward the corner's inside */
  var ahead = TB.track.pointAtS(c.s + 260, 0);
  var curv = ahead.curv;
  var lineOff = TB.clamp(-curv * 2600, -58, 58);
  var target = TB.track.pointAtS(c.s + 300, lineOff);
  c.ai.targetS = c.s + 300;
  /* corner speed from the tightest curvature in the next 500 units */
  var worst = 0;
  for (var d = 60; d <= 500; d += 60) {
    var pt = TB.track.pointAtS(c.s + d, 0);
    var a = Math.abs(pt.curv);
    if (a > worst) worst = a;
  }
  var radius = worst > 0.0001 ? 1 / worst : 99999;
  /* Corner speed from the steering limit, not from grip alone: the car
     can only follow radius R at speed v if v <= R * turnRate(v), with
     turnRate(v) = lerp(2.9, 1.0, v/520). Solving gives the formula
     below (x0.92 safety margin). The old sqrt(grip*R) estimate let the
     car enter a R~300 bend at 500 u/s and run off the outside. */
  var cornerV = (2.9 * radius) / (1 + 1.9 * radius / 520) * 0.92;
  cornerV = TB.clamp(cornerV, 150, 520);
  /* rubber band: +/-6% around the player's pace */
  var band = 1;
  if (TB.player && c !== TB.player) {
    var gap = TB.player.progress - c.progress;
    band = TB.clamp(1 + gap / 6000, 0.94, 1.06);
  }
  var targetV = Math.min(520 * c.skill * band, cornerV);
  if (c.recover > 0) targetV = Math.min(targetV, 200);
  /* car ahead? lift / steer around */
  var avoid = 0;
  for (var i = 0; i < TB.cars.length; i++) {
    var o = TB.cars[i];
    if (o === c) continue;
    var ds = o.s - c.s;
    if (ds < -L / 2) ds += L; if (ds > L / 2) ds -= L;
    if (ds > 0 && ds < 190 && Math.abs(o.lat - c.lat) < 60) {
      avoid = o.lat > c.lat ? -46 : 46;
      if (ds < 90) targetV = Math.min(targetV, o.v + 20);
    }
  }
  target = TB.track.pointAtS(c.s + 300, TB.clamp(lineOff + avoid, -70, 70));
  /* steering toward the target point */
  var dx = target.x - c.x, dy = target.y - c.y;
  var want = Math.atan2(dy, dx);
  var err = TB.wrapAngle(want - c.angle);
  var steer = TB.clamp(err * 2.4, -1, 1);
  c.input.left = steer < -0.08;
  c.input.right = steer > 0.08;
  c.input.hb = Math.abs(err) > 0.9 && Math.abs(c.v) > 240;
  /* throttle / brake */
  if (c.v < targetV - 8) { c.input.up = true; c.input.down = false; }
  else if (c.v > targetV + 25) { c.input.up = false; c.input.down = true; }
  else { c.input.up = c.v < targetV; c.input.down = false; }
  if (Math.abs(err) > 1.2) { c.input.up = false; c.input.down = true; }
  c.handbrake = c.input.hb;
};
