// Sunset GP — canvas rendering: track, scenery, cars, HUD, overlays.
// Sunset palette, high contrast, big readable HUD numbers.
import { VIEW_W, VIEW_H, TOTAL_LAPS, COLORS, ROAD_HALF, WORLD_W, WORLD_H, mulberry32, fmtTime, ordinal } from './config.js';
import { pointAt, nearestOnTrack } from './track.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function traceTrack(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.points[0][0], track.points[0][1]);
  for (let i = 1; i < track.count; i++) {
    ctx.lineTo(track.points[i][0], track.points[i][1]);
  }
  ctx.closePath();
}

// Seeded scenery: trees kept off the road, tyre stacks at the hairpin,
// grandstands and billboards along the main straight.
export function makeDecor(track) {
  const rng = mulberry32(7);
  const trees = [];
  for (let i = 0; i < 110; i++) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    const near = nearestOnTrack(track, x, y);
    if (near.dist > ROAD_HALF + 48) trees.push({ x, y, r: 12 + rng() * 15 });
  }
  const tires = [];
  for (const f of [0.4, 0.44, 0.47, 0.5, 0.53]) {
    const p = pointAt(track, track.length * f);
    const side = f < 0.47 ? 1 : -1;
    tires.push({ x: p.x + p.normal[0] * (ROAD_HALF + 26) * side, y: p.y + p.normal[1] * (ROAD_HALF + 26) * side });
  }
  const stands = [
    { x: 560, y: 1520, w: 560, h: 52, label: 'SUNSET STAND' },
    { x: 1180, y: 1520, w: 560, h: 52, label: 'MAIN STAND' },
    { x: 1560, y: 180, w: 420, h: 44, label: 'HILL STAND' },
  ];
  const billboards = [
    { f: 0.08, text: 'SUNSET GP', color: '#ff9a3d' },
    { f: 0.3, text: 'TURBO', color: '#37e0ff' },
    { f: 0.55, text: 'APEX', color: '#ffd21f' },
    { f: 0.78, text: 'SUNSET GP', color: '#ff9a3d' },
  ];
  return { trees, tires, stands, billboards };
}

function drawStartLine(ctx, track) {
  const p = pointAt(track, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cell = 13;
  for (let row = -1; row <= 1; row++) {
    for (let col = 0; col < 8; col++) {
      const on = (row + col) % 2 === 0;
      ctx.fillStyle = on ? '#111111' : '#f5f5f5';
      ctx.fillRect(col * cell - 4 * cell, row * cell - cell / 2 + 7, cell, cell);
    }
  }
  ctx.restore();
}

function drawBoostPad(ctx, track, pad, t) {
  const p = pointAt(track, pad.s);
  const pulse = 0.55 + 0.35 * Math.sin(t * 6);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.fillStyle = 'rgba(55, 224, 255, ' + pulse.toFixed(2) + ')';
  ctx.fillRect(-6, -ROAD_HALF + 6, 12, ROAD_HALF * 2 - 12);
  // Keep the label upright so it reads from any driving direction.
  if (Math.cos(p.angle) < 0) ctx.rotate(Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOOST', 0, 0);
  ctx.restore();
}

function drawCar(ctx, car, t) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 25, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#111111';
  ctx.fillRect(-16, -14, 9, 5);
  ctx.fillRect(-16, 9, 9, 5);
  ctx.fillRect(8, -14, 9, 5);
  ctx.fillRect(8, 9, 9, 5);
  // Body.
  rr(ctx, -22, -11, 44, 22, 6);
  ctx.fillStyle = car.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.stroke();
  // Nose stripe, windshield, roof.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(14, -11, 4, 22);
  ctx.fillStyle = '#1c2733';
  rr(ctx, 2, -8, 10, 16, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  rr(ctx, -12, -8, 10, 16, 3);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -6, 0);
  ctx.restore();
  // Player marker arrow.
  if (car.isPlayer) {
    const bob = Math.sin(t * 4) * 3;
    ctx.save();
    ctx.translate(car.x, car.y - 34 + bob);
    ctx.fillStyle = COLORS.player;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-9, -4);
    ctx.lineTo(9, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Drift smoke.
  if (car.drift) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#dddddd';
    ctx.beginPath();
    ctx.arc(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = COLORS.hudBg;
  ctx.fill();
}

function drawMinimap(ctx, game) {
  const pw = 240;
  const ph = 168;
  const px = VIEW_W - pw - 16;
  const py = VIEW_H - ph - 16;
  panel(ctx, px, py, pw, ph);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('TRACK MAP', px + 12, py + 20);
  const scale = Math.min((pw - 28) / WORLD_W, (ph - 40) / WORLD_H);
  const ox = px + 14 + ((pw - 28) - WORLD_W * scale) / 2;
  const oy = py + 30 + ((ph - 40) - WORLD_H * scale) / 2;
  ctx.beginPath();
  ctx.moveTo(ox + game.track.points[0][0] * scale, oy + game.track.points[0][1] * scale);
  for (let i = 1; i < game.track.count; i += 3) {
    ctx.lineTo(ox + game.track.points[i][0] * scale, oy + game.track.points[i][1] * scale);
  }
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#8b93a1';
  ctx.stroke();
  for (const car of game.cars) {
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = car.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();
  }
}

function drawHUD(ctx, game) {
  const player = game.cars[0];
  ctx.textBaseline = 'alphabetic';
  // LAP — top left.
  panel(ctx, 16, 16, 210, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 34, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  const lapText = player.finished ? TOTAL_LAPS + '/' + TOTAL_LAPS : Math.min(player.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS;
  ctx.fillText(lapText, 34, 76);
  // TIME — top center.
  panel(ctx, VIEW_W / 2 - 190, 16, 380, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIME', VIEW_W / 2, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(fmtTime(game.raceTime), VIEW_W / 2, 74);
  ctx.fillStyle = '#c9c9c9';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('BEST ' + fmtTime(game.bestLap), VIEW_W / 2 + 172, 40);
  // SPEED — top right.
  panel(ctx, VIEW_W - 226, 16, 210, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPEED', VIEW_W - 208, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(String(player.kmh), VIEW_W - 208, 76);
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#c9c9c9';
  ctx.fillText('km/h', VIEW_W - 208 + ctx.measureText(String(player.kmh)).width + 52, 74);
  const ratio = Math.min(1, Math.abs(player.speed) / player.topSpeed);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(VIEW_W - 208, 82, 174, 5);
  ctx.fillStyle = player.boost > 0 ? COLORS.boost : COLORS.hudAccent;
  ctx.fillRect(VIEW_W - 208, 82, 174 * ratio, 5);
  // POSITION — bottom left.
  panel(ctx, 16, VIEW_H - 90, 230, 74);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('POSITION', 34, VIEW_H - 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(player.position + '/4', 34, VIEW_H - 30);
  // FINAL LAP banner.
  if (game.state === 'race' && player.lap === TOTAL_LAPS && !player.finished) {
    ctx.fillStyle = COLORS.sunOrange;
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL LAP', VIEW_W / 2, 128);
  }
  if (player.boost > 0) {
    ctx.fillStyle = COLORS.boost;
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOOST!', VIEW_W / 2, 158);
  }
  drawMinimap(ctx, game);
}

function drawCountdown(ctx, game) {
  ctx.fillStyle = 'rgba(10, 8, 4, 0.35)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = game.countdownValue > 0 ? String(game.countdownValue) : 'GO!';
  ctx.font = 'bold 150px Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#111111';
  ctx.strokeText(label, VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.fillStyle = game.countdownValue > 0 ? COLORS.hudAccent : '#37e07a';
  ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SUNSET GP — 3 LAPS', VIEW_W / 2, VIEW_H / 2 + 90);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(24, 12, 4, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1a0d02';
  ctx.strokeText('SUNSET GP', VIEW_W / 2, 200);
  const grad = ctx.createLinearGradient(0, 140, 0, 260);
  grad.addColorStop(0, '#ffd21f');
  grad.addColorStop(1, '#ff7a2e');
  ctx.fillStyle = grad;
  ctx.fillText('SUNSET GP', VIEW_W / 2, 200);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Top-down sunset racing — 3 laps, 4 cars, one winner.', VIEW_W / 2, 290);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Drive: Arrow keys / WASD   Handbrake: Space   Pause: P   Reset: R   Mute: M', VIEW_W / 2, 350);
  ctx.fillText('Boost pads glow cyan. Pass both checkpoints or the lap does not count.', VIEW_W / 2, 384);
  const blink = 0.65 + 0.35 * Math.sin(game.animT * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillText('CLICK OR PRESS ENTER TO RACE', VIEW_W / 2, 470);
  ctx.globalAlpha = 1;
}

function drawFinished(ctx, game) {
  ctx.fillStyle = 'rgba(10, 8, 4, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 620;
  const ph = 430;
  const px = (VIEW_W - pw) / 2;
  const py = (VIEW_H - ph) / 2;
  panel(ctx, px, py, pw, ph);
  const player = game.cars[0];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.fillText('FINISHED — ' + ordinal(player.position), VIEW_W / 2, py + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('TOTAL  ' + fmtTime(game.raceTime) + '    BEST LAP  ' + fmtTime(game.bestLap), VIEW_W / 2, py + 118);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  let y = py + 168;
  ctx.fillStyle = '#c9c9c9';
  ctx.fillText('POS', px + 36, y);
  ctx.fillText('DRIVER', px + 110, y);
  ctx.fillText('TIME', px + 400, y);
  y += 30;
  for (const car of game.results) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(px + 92, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(ordinal(car.position), px + 36, y);
    ctx.fillText(car.name, px + 110, y);
    ctx.fillText(car.finished ? fmtTime(car.finishTime) : fmtTime(game.raceTime), px + 400, y);
    y += 38;
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillText('PRESS ENTER OR CLICK TO RACE AGAIN', VIEW_W / 2, py + ph - 34);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 8, 4, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 40);
}

// Full frame: world (camera follows the player) then HUD and overlays.
export function drawScene(ctx, game) {
  const t = game.animT;
  const player = game.cars[0];
  const camX = Math.max(-120, Math.min(WORLD_W - VIEW_W + 120, player.x - VIEW_W / 2));
  const camY = Math.max(-120, Math.min(WORLD_H - VIEW_H + 120, player.y - VIEW_H / 2));
  // Sunset grass background.
  const bg = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  bg.addColorStop(0, '#3d6e37');
  bg.addColorStop(1, '#27522c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-camX, -camY);
  // Mow stripes across the grass.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let y = 0; y < WORLD_H; y += 240) {
    ctx.fillRect(0, y, WORLD_W, 120);
  }
  const track = game.track;
  // Curb ring: red base, white dashes on top -> alternating red/white.
  traceTrack(ctx, track);
  ctx.lineWidth = ROAD_HALF * 2 + 18;
  ctx.strokeStyle = COLORS.curbRed;
  ctx.lineJoin = 'round';
  ctx.stroke();
  traceTrack(ctx, track);
  ctx.lineWidth = ROAD_HALF * 2 + 18;
  ctx.strokeStyle = COLORS.curbWhite;
  ctx.setLineDash([46, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  traceTrack(ctx, track);
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.strokeStyle = COLORS.road;
  ctx.stroke();
  // Yellow dashed center line.
  traceTrack(ctx, track);
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.lineYellow;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  for (const pad of track.boostPads) drawBoostPad(ctx, track, pad, t);
  // Scenery.
  for (const tree of game.decor.trees) {
    ctx.fillStyle = '#1e4d24';
    ctx.beginPath();
    ctx.arc(tree.x + 3, tree.y + 4, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a38';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a4a';
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tire of game.decor.tires) {
    ctx.fillStyle = '#151515';
    ctx.beginPath();
    ctx.arc(tire.x, tire.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(tire.x, tire.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const stand of game.decor.stands) {
    ctx.fillStyle = '#5b3a8c';
    rr(ctx, stand.x, stand.y, stand.w, stand.h, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd21f';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(stand.x + 14 + i * ((stand.w - 28) / 10), stand.y + 10, 8, 8);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stand.label, stand.x + stand.w / 2, stand.y + stand.h - 12);
  }
  for (const bb of game.decor.billboards) {
    const p = pointAt(track, track.length * bb.f);
    ctx.save();
    ctx.translate(p.x + p.normal[0] * (ROAD_HALF + 34), p.y + p.normal[1] * (ROAD_HALF + 34));
    ctx.rotate(p.angle);
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(-52, -16, 104, 32);
    // Keep the label upright so it reads from any driving direction.
    if (Math.cos(p.angle) < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = bb.color;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bb.text, 0, 1);
    ctx.restore();
  }
  // Cars, sorted so the player draws last (on top).
  const ordered = game.cars.slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, t);
  ctx.restore();

  drawHUD(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'countdown') drawCountdown(ctx, game);
  else if (game.state === 'finished') drawFinished(ctx, game);
  else if (game.state === 'paused') drawPaused(ctx);
}
