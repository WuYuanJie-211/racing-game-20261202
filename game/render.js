/* Thunder Basin 8 — render.js
   North-up camera, flat fills, one soft vignette. Draw order:
   sand -> dunes -> bushes -> road -> kerbs -> bridge shadow -> bridge
   deck -> gantry -> skids/dust -> cars (under-bridge first, bridge
   cars last) -> speed lines -> vignette. HUD is drawn separately. */
'use strict';

TB.render = function () {
  var ctx = TB.ctx, W = TB.W, H = TB.H;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = TB.C.sand;
  ctx.fillRect(0, 0, W, H);
  var z = TB.zoom;
  var shx = 0, shy = 0;
  if (TB.shake > 0) {
    shx = Math.sin(TB.time * 91.7) * TB.shake;
    shy = Math.cos(TB.time * 83.3) * TB.shake;
  }
  ctx.setTransform(z, 0, 0, z, W / 2 - (TB.cam.x + shx) * z, H / 2 - (TB.cam.y + shy) * z);
  var vw = W / z, vh = H / z;
  var vx0 = TB.cam.x - vw / 2 - 80, vy0 = TB.cam.y - vh / 2 - 80;
  var vx1 = TB.cam.x + vw / 2 + 80, vy1 = TB.cam.y + vh / 2 + 80;
  /* sand dunes (soft shadow blobs, 0.55 alpha) */
  ctx.fillStyle = TB.C.sandShadow;
  ctx.globalAlpha = 0.55;
  for (var i = 0; i < TB.decor.dunes.length; i++) {
    var d = TB.decor.dunes[i];
    if (d.x + d.rx < vx0 || d.x - d.rx > vx1 || d.y + d.ry < vy0 || d.y - d.ry > vy1) continue;
    ctx.save();
    ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  /* bushes */
  ctx.fillStyle = TB.C.bush;
  for (var b = 0; b < TB.decor.bushes.length; b++) {
    var bu = TB.decor.bushes[b];
    if (bu.x < vx0 || bu.x > vx1 || bu.y < vy0 || bu.y > vy1) continue;
    ctx.beginPath(); ctx.arc(bu.x, bu.y, bu.r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bu.x + bu.r * 0.7, bu.y - bu.r * 0.4, bu.r * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  TB.drawRoad(ctx);
  TB.drawLandmarks(ctx);
  TB.drawBridgeShadow(ctx);
  /* under-bridge cars first so the deck covers them */
  TB.drawCars(ctx, false);
  TB.drawBridge(ctx);
  TB.drawGantry(ctx);
  TB.drawCars(ctx, true);
  TB.drawSkidsDust(ctx);
  TB.drawSpeedLines(ctx);
  /* vignette: one soft layer */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.85);
  vg.addColorStop(0, 'rgba(27,21,38,0)');
  vg.addColorStop(1, 'rgba(27,21,38,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  if (TB.flash > 0) {
    ctx.fillStyle = 'rgba(247,233,204,' + TB.clamp(TB.flash * 2, 0, 0.7) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  TB.drawHUD(ctx);
};

TB.drawRoad = function (ctx) {
  var pts = TB.track.pts, N = TB.track.N;
  /* asphalt ribbon with varying half-width (pinch islands) */
  ctx.beginPath();
  for (var i = 0; i <= N; i++) {
    var p = pts[i % N];
    var hw = TB.track.halfWidthAt(p.t);
    var x = p.x + p.nx * hw, y = p.y + p.ny * hw;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (var j = N; j >= 0; j--) {
    var q = pts[j % N];
    var hw2 = TB.track.halfWidthAt(q.t);
    ctx.lineTo(q.x - q.nx * hw2, q.y - q.ny * hw2);
  }
  ctx.closePath();
  ctx.fillStyle = TB.C.asphalt;
  ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = TB.C.ink; ctx.stroke();
  /* centre dashed line */
  ctx.beginPath();
  ctx.setLineDash([46, 54]);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(247,233,204,0.5)';
  for (var k = 0; k <= N; k++) {
    var r = pts[k % N];
    if (k === 0) ctx.moveTo(r.x, r.y); else ctx.lineTo(r.x, r.y);
  }
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  /* kerbs: alternating cream/red 20-unit blocks along both edges */
  var L = TB.track.length;
  for (var s = 0; s < L; s += 20) {
    var pt = TB.track.pointAtS(s, 0);
    var block = Math.floor(s / 20) % 2 === 0;
    ctx.fillStyle = block ? TB.C.kerbCream : TB.C.kerbRed;
    for (var side = -1; side <= 1; side += 2) {
      var hw3 = pt.hw;
      ctx.save();
      ctx.translate(pt.x + pt.nx * side * (hw3 + 8), pt.y + pt.ny * side * (hw3 + 8));
      ctx.rotate(pt.angle);
      ctx.fillRect(-10, -8, 20, 16);
      ctx.restore();
    }
  }
  /* ink edge lines */
  ctx.beginPath();
  for (var m = 0; m <= N; m++) {
    var p2 = pts[m % N];
    var hw4 = TB.track.halfWidthAt(p2.t);
    var x2 = p2.x + p2.nx * hw4, y2 = p2.y + p2.ny * hw4;
    if (m === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
  }
  ctx.closePath();
  ctx.lineWidth = 5; ctx.strokeStyle = TB.C.ink; ctx.stroke();
};

TB.drawBridgeShadow = function (ctx) {
  var s0 = TB.track.sAtT(Math.PI / 2);
  var L = TB.track.length;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = TB.C.ink;
  for (var s = s0 - 330; s <= s0 + 330; s += 24) {
    var pt = TB.track.pointAtS(((s % L) + L) % L, 0);
    ctx.save();
    ctx.translate(pt.x + 34, pt.y + 46);
    ctx.rotate(pt.angle);
    ctx.fillRect(-12, -pt.hw - 8, 24, pt.hw * 2 + 16);
    ctx.restore();
  }
  ctx.restore();
};

/* onBridge=true draws only cars on the bridge branch; false the rest. */
TB.drawCars = function (ctx, onBridge) {
  if (!TB.cars) return;
  for (var i = 0; i < TB.cars.length; i++) {
    var c = TB.cars[i];
    var near = TB.track.pts[c.hint];
    var isB = near && TB.track.isBridge(near.t) && TB.track.isNearCrossing(c.x, c.y);
    if (isB !== onBridge) continue;
    TB.drawCar(ctx, c);
  }
};

TB.drawSkidsDust = function (ctx) {
  /* skid marks: 0.28 alpha, fade over 5 s */
  ctx.strokeStyle = '#14101C';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (var i = 0; i < TB.skids.length; i++) {
    var sk = TB.skids[i];
    ctx.globalAlpha = 0.28 * TB.clamp(sk.life / 5, 0, 1);
    ctx.beginPath();
    ctx.moveTo(sk.x, sk.y);
    ctx.lineTo(sk.x - Math.cos(sk.a) * 26, sk.y - Math.sin(sk.a) * 26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  /* dust: gold, capped at 60 */
  for (var j = 0; j < TB.dust.length; j++) {
    var d = TB.dust[j];
    ctx.globalAlpha = TB.clamp(d.life / d.max, 0, 0.55);
    ctx.fillStyle = TB.C.gold;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
};

TB.drawSpeedLines = function (ctx) {
  ctx.strokeStyle = 'rgba(247,233,204,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (var i = 0; i < TB.speedLines.length; i++) {
    var sl = TB.speedLines[i];
    ctx.moveTo(sl.x, sl.y);
    ctx.lineTo(sl.x - Math.cos(sl.a) * 90, sl.y - Math.sin(sl.a) * 90);
  }
  ctx.stroke();
};
