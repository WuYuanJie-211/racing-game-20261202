/* Thunder Basin 8 — hud.js
   Internal canvas 1600x900, all HUD inside a 28 px safe margin, nothing
   in the central 60%. Fonts: Bungee (bundled woff2) with system fallback. */
'use strict';

TB.FONT = '"Bungee", "Arial Black", sans-serif';
TB.FONT_MONO = '"Bungee", "Courier New", monospace';

TB.textShadow = function (ctx, text, x, y, font, fill, align, baseline) {
  ctx.font = font;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = baseline || 'alphabetic';
  ctx.fillStyle = TB.C.ink;
  ctx.fillText(text, x + 3, y + 3);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
};

/* Dark rounded panel (same ink/alpha as the minimap panel) behind HUD text
   that can sit over the road, so dashes can't strike through the digits. */
TB.roundPanel = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  ctx.fillStyle = TB.C.panel;
  ctx.fill();
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 2;
  ctx.stroke();
};

TB.drawHUD = function (ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (TB.state === 'title') { TB.drawTitle(ctx); return; }
  var p = TB.player;
  if (!p) return;
  /* --- top-left: lap --- */
  ctx.save();
  TB.textShadow(ctx, 'LAP', 28, 48, '400 18px ' + TB.FONT, TB.C.cream);
  TB.textShadow(ctx, Math.min(p.lap, 3) + '/3', 28, 104, '400 56px ' + TB.FONT, TB.C.cream);
  /* lap progress bar + three lap dots */
  ctx.fillStyle = 'rgba(27,21,38,0.6)';
  ctx.fillRect(28, 118, 200, 6);
  var frac = TB.clamp((p.lap - 1 + p.s / TB.track.length) / 3, 0, 1);
  ctx.fillStyle = TB.C.mint;
  ctx.fillRect(28, 118, 200 * frac, 6);
  for (var d = 0; d < 3; d++) {
    ctx.beginPath();
    ctx.arc(38 + d * 26, 140, 6, 0, Math.PI * 2);
    ctx.fillStyle = d < p.lap ? TB.C.mint : 'rgba(247,233,204,0.4)';
    ctx.fill();
  }
  ctx.restore();
  /* --- top-centre: timer --- */
  var lastLap = TB.player.lap === TB.TOTAL_LAPS;
  var timeColor = lastLap ? TB.C.magenta : TB.C.cream;
  var timeStr = TB.fmtTime(TB.state === 'finished' ? TB.results.total : TB.raceTime);
  var bestStr = 'BEST ' + TB.fmtTime(p.bestLap);
  ctx.font = '400 30px ' + TB.FONT_MONO;
  var timeW = ctx.measureText(timeStr).width;
  ctx.font = '400 16px ' + TB.FONT;
  var bestW = ctx.measureText(bestStr).width;
  var timerW = Math.ceil(Math.max(timeW, bestW)) + 36;
  TB.roundPanel(ctx, 800 - timerW / 2, 18, timerW, 84, 12);
  TB.textShadow(ctx, timeStr, 800, 56, '400 30px ' + TB.FONT_MONO, timeColor, 'center');
  TB.textShadow(ctx, bestStr, 800, 82, '400 16px ' + TB.FONT, TB.C.cream, 'center');
  /* --- bottom-left: position --- */
  var posColor = TB.playerRank === 1 ? TB.C.gold : TB.C.cream;
  var arrow = TB.playerRank === 1 ? '▲' : (TB.playerRank <= 3 ? '▲' : '▼');
  TB.textShadow(ctx, 'P' + TB.playerRank + '/6', 28, 856, '400 44px ' + TB.FONT, posColor);
  TB.textShadow(ctx, arrow, 190, 856, '400 30px ' + TB.FONT, posColor);
  /* --- bottom-right: speed --- */
  var kmh = TB.fmtKmh(p.v);
  TB.textShadow(ctx, String(kmh), 1572, 856, '400 96px ' + TB.FONT, TB.C.cream, 'right');
  TB.textShadow(ctx, 'KM/H', 1572, 768, '400 18px ' + TB.FONT, TB.C.cream, 'right');
  /* grip bar: 8 segments */
  var gripFrac = TB.clamp(Math.abs(p.v) / 520, 0, 1);
  var filled = Math.round(gripFrac * 8);
  for (var g = 0; g < 8; g++) {
    ctx.fillStyle = g < filled ? TB.C.mint : 'rgba(247,233,204,0.25)';
    ctx.fillRect(1572 - 200 + g * 26, 872, 20, 10);
  }
  /* --- top-right: minimap 220x150 --- */
  TB.drawMinimap(ctx);
  /* --- centre message (y 790), fades over 1.4 s --- */
  if (TB.message && TB.time < TB.message.until) {
    var remain = TB.message.until - TB.time;
    var alpha = TB.clamp(remain / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '400 34px ' + TB.FONT;
    var msgW = ctx.measureText(TB.message.text).width;
    var subW = 0;
    if (TB.message.sub) { ctx.font = '400 18px ' + TB.FONT; subW = ctx.measureText(TB.message.sub).width; }
    var msgPanelW = Math.ceil(Math.max(msgW, subW)) + 36;
    TB.roundPanel(ctx, 800 - msgPanelW / 2, 748, msgPanelW, 96, 12);
    TB.textShadow(ctx, TB.message.text, 800, 790, '400 34px ' + TB.FONT, TB.message.color, 'center');
    if (TB.message.sub) TB.textShadow(ctx, TB.message.sub, 800, 824, '400 18px ' + TB.FONT, TB.C.cream, 'center');
    ctx.restore();
  }
  /* countdown */
  if (TB.state === 'countdown') {
    var n = Math.ceil(TB.countdown);
    TB.textShadow(ctx, n > 0 ? String(n) : 'GO!', 800, 480, '400 120px ' + TB.FONT, TB.C.mint, 'center', 'middle');
  }
  if (TB.paused && TB.state !== 'finished') {
    ctx.fillStyle = 'rgba(27,21,38,0.55)';
    ctx.fillRect(0, 0, 1600, 900);
    TB.textShadow(ctx, 'PAUSED', 800, 450, '400 64px ' + TB.FONT, TB.C.cream, 'center', 'middle');
    TB.textShadow(ctx, 'ESC TO RESUME — R TO RESTART', 800, 510, '400 20px ' + TB.FONT, TB.C.cream, 'center', 'middle');
  }
  /* mute button */
  ctx.save();
  ctx.fillStyle = TB.C.panel;
  ctx.fillRect(1520, 190, 52, 40);
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 2; ctx.strokeRect(1520, 190, 52, 40);
  ctx.fillStyle = TB.C.cream;
  ctx.font = '400 22px ' + TB.FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(TB.muted ? '✕' : '♪', 1546, 211);
  ctx.restore();
  if (TB.state === 'finished') TB.drawResults(ctx);
};

TB.drawMinimap = function (ctx) {
  var ox = 1600 - 28 - 220, oy = 24, w = 220, h = 150;
  ctx.save();
  ctx.fillStyle = TB.C.panel;
  ctx.fillRect(ox, oy, w, h);
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, w, h);
  var pts = TB.track.pts;
  var sx = w / 3100, sy = h / 1300;
  var cx = ox + w / 2, cy = oy + h / 2;
  var mapX = function (x) { return cx + x * sx; };
  var mapY = function (y) { return cy + y * sy; };
  /* full figure-eight in mint, finish gap in cream */
  ctx.strokeStyle = TB.C.mint; ctx.lineWidth = 3;
  ctx.beginPath();
  for (var i = 0; i <= pts.length; i++) {
    var p = pts[i % pts.length];
    if (i === 0) ctx.moveTo(mapX(p.x), mapY(p.y)); else ctx.lineTo(mapX(p.x), mapY(p.y));
  }
  ctx.closePath(); ctx.stroke();
  var f0 = TB.track.pointAtS(0, 0);
  ctx.strokeStyle = TB.C.cream; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(mapX(f0.x) - 6, mapY(f0.y)); ctx.lineTo(mapX(f0.x) + 6, mapY(f0.y));
  ctx.stroke();
  /* opponents: 4 px magenta dots; player: 6 px mint dot with ring */
  for (var j = 0; j < TB.cars.length; j++) {
    var c = TB.cars[j];
    if (c.isPlayer) continue;
    ctx.fillStyle = TB.C.magenta;
    ctx.beginPath(); ctx.arc(mapX(c.x), mapY(c.y), 4, 0, Math.PI * 2); ctx.fill();
  }
  var pl = TB.player;
  ctx.fillStyle = TB.C.mint;
  ctx.beginPath(); ctx.arc(mapX(pl.x), mapY(pl.y), 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = TB.C.cream; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mapX(pl.x), mapY(pl.y), 9, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
};

TB.drawTitle = function (ctx) {
  ctx.fillStyle = 'rgba(27,21,38,0.35)';
  ctx.fillRect(0, 0, 1600, 900);
  TB.textShadow(ctx, 'THUNDER', 800, 300, '400 96px ' + TB.FONT, TB.C.cream, 'center', 'middle');
  TB.textShadow(ctx, 'BASIN 8', 800, 400, '400 96px ' + TB.FONT, TB.C.mint, 'center', 'middle');
  TB.textShadow(ctx, 'FIGURE-EIGHT DESERT RACING — 3 LAPS, 6 CARS', 800, 480, '400 22px ' + TB.FONT, TB.C.gold, 'center', 'middle');
  var blink = (Math.sin(TB.titleT * 4) > 0) ? 1 : 0.35;
  ctx.save();
  ctx.globalAlpha = blink;
  TB.textShadow(ctx, 'CLICK OR PRESS ENTER TO RACE', 800, 580, '400 30px ' + TB.FONT, TB.C.cream, 'center', 'middle');
  ctx.restore();
  TB.textShadow(ctx, 'W / UP ACCELERATE   S / DOWN BRAKE   SPACE DRIFT   R RESTART   ESC PAUSE', 800, 660, '400 16px ' + TB.FONT, TB.C.cream, 'center', 'middle');
  TB.textShadow(ctx, 'MOUSE WHEEL ZOOM — DRAG TO PEEK AHEAD', 800, 694, '400 16px ' + TB.FONT, TB.C.cream, 'center', 'middle');
};

TB.drawResults = function (ctx) {
  var r = TB.results;
  if (!r) return;
  ctx.fillStyle = 'rgba(27,21,38,0.35)';
  ctx.fillRect(0, 0, 1600, 900);
  var cx = 800, top = 190;
  ctx.fillStyle = TB.C.panel;
  ctx.fillRect(cx - 330, top, 660, 480);
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 3; ctx.strokeRect(cx - 330, top, 660, 480);
  /* waving checkered flag strip */
  for (var i = 0; i < 12; i++) {
    var wave = Math.sin(TB.time * 6 + i * 0.7) * 5;
    ctx.fillStyle = i % 2 === 0 ? '#1B1526' : '#F7E9CC';
    ctx.fillRect(cx - 300 + i * 50, top + 18 + wave, 50, 22);
  }
  var ord = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  TB.textShadow(ctx, 'FINISH — ' + ord[r.rank - 1] + ' of 6', cx, top + 96, '400 40px ' + TB.FONT, r.rank === 1 ? TB.C.gold : TB.C.cream, 'center');
  TB.textShadow(ctx, 'TOTAL  ' + TB.fmtTime(r.total), cx, top + 168, '400 30px ' + TB.FONT, TB.C.mint, 'center');
  TB.textShadow(ctx, 'BEST LAP  ' + TB.fmtTime(r.best), cx, top + 212, '400 22px ' + TB.FONT, TB.C.cream, 'center');
  for (var l = 0; l < 3; l++) {
    var lt = r.laps[l];
    var label = 'LAP ' + (l + 1) + '   ' + (lt != null ? TB.fmtTime(lt) : '--:--.--');
    var col = (lt != null && lt === r.best) ? TB.C.mint : TB.C.cream;
    TB.textShadow(ctx, label, cx, top + 262 + l * 40, '400 22px ' + TB.FONT, col, 'center');
  }
  var blink2 = (Math.sin(TB.time * 4) > 0) ? 1 : 0.35;
  ctx.save();
  ctx.globalAlpha = blink2;
  TB.textShadow(ctx, 'press R to race again', cx, top + 420, '400 22px ' + TB.FONT, TB.C.cream, 'center');
  ctx.restore();
};
