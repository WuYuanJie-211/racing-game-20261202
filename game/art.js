/* Thunder Basin 8 — art.js
   Flat vector art, thick ink outlines, zero image assets.
   Car: chunky 70s rally coupe, 74 x 36, eight canvas paths. */
'use strict';

/* Draw one car at its position/angle. body = main colour, stripe =
   roof stripe colour (mint for the player, body colour for AI). */
TB.drawCar = function (ctx, c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  var body = c.color, ink = TB.C.ink;
  ctx.lineJoin = 'round';
  /* 1-4: four black tyres */
  ctx.fillStyle = '#14101C';
  var tyre = [[-24, -17], [-24, 17], [22, -17], [22, 17]];
  for (var i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(tyre[i][0] - 9, tyre[i][1] - 5, 18, 10, 3);
    ctx.fill();
  }
  /* 5: body — round-nose coupe silhouette */
  ctx.beginPath();
  ctx.moveTo(-37, -8);
  ctx.quadraticCurveTo(-38, -15, -28, -16);
  ctx.lineTo(24, -17);
  ctx.quadraticCurveTo(36, -16, 37, -7);
  ctx.lineTo(37, 7);
  ctx.quadraticCurveTo(36, 16, 24, 17);
  ctx.lineTo(-28, 16);
  ctx.quadraticCurveTo(-38, 15, -37, 8);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = ink; ctx.stroke();
  /* 6: trapezoidal cabin + windshield with helmet dot */
  ctx.beginPath();
  ctx.moveTo(-12, -13); ctx.lineTo(8, -13); ctx.lineTo(14, -7);
  ctx.lineTo(14, 7); ctx.lineTo(8, 13); ctx.lineTo(-12, 13);
  ctx.lineTo(-16, 7); ctx.lineTo(-16, -7); ctx.closePath();
  ctx.fillStyle = '#2A2438'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = ink; ctx.stroke();
  ctx.beginPath(); ctx.arc(2, 0, 4.5, 0, Math.PI * 2); ctx.fillStyle = TB.C.cream; ctx.fill();
  ctx.beginPath(); ctx.arc(2, 0, 2.2, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
  /* 7: tail wing */
  ctx.beginPath();
  ctx.moveTo(-37, -15); ctx.lineTo(-30, -15); ctx.lineTo(-30, 15); ctx.lineTo(-37, 15);
  ctx.closePath();
  ctx.fillStyle = ink; ctx.fill();
  /* player: twin mint stripes; AI: single roof stripe in body tone */
  if (c.isPlayer) {
    ctx.fillStyle = TB.C.mint;
    ctx.fillRect(-34, -9, 68, 4);
    ctx.fillRect(-34, 5, 68, 4);
  } else {
    ctx.fillStyle = 'rgba(27,21,38,0.55)';
    ctx.fillRect(-34, -3, 68, 6);
  }
  /* 8: headlights (cream, front = +x) and tail lights (scarlet) */
  ctx.fillStyle = TB.C.cream;
  ctx.beginPath(); ctx.arc(34, -10, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(34, 10, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#E8334A';
  ctx.beginPath(); ctx.arc(-35, -10, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-35, 10, 2.6, 0, Math.PI * 2); ctx.fill();
  /* roof number 8 (mint for player, cream for AI) */
  ctx.fillStyle = c.isPlayer ? TB.C.mint : TB.C.cream;
  ctx.font = '700 15px Bungee, "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('8', -2, 0.5);
  ctx.restore();
  /* off-track dust puff handled by particles; name tag above AI cars */
  if (!c.isPlayer) {
    ctx.save();
    ctx.font = '700 13px Bungee, "Arial Black", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(27,21,38,0.75)';
    var w = ctx.measureText(c.name).width + 12;
    ctx.fillRect(c.x - w / 2, c.y - 44, w, 17);
    ctx.fillStyle = c.color;
    ctx.fillText(c.name, c.x, c.y - 28);
    ctx.restore();
  }
};

/* Landmarks: rusted satellite dish (left loop apex), water tower
   (right loop top), wooden bridge over the crossing, finish gantry. */
TB.drawLandmarks = function (ctx) {
  var L = TB.track.length;
  /* satellite dish at left loop apex, off-track outside */
  var dish = TB.track.pointAtS(TB.track.sAtT(Math.PI), -260);
  ctx.save();
  ctx.translate(dish.x, dish.y);
  ctx.rotate(0.5);
  ctx.fillStyle = '#7A4A2E';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(0, -52); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = TB.C.ink; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -58, 42, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#B06A3C'; ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -58, 30, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#D98A52'; ctx.fill();
  ctx.restore();
  /* water tower at right loop top */
  var tower = TB.track.pointAtS(TB.track.sAtT(0), 250);
  ctx.save();
  ctx.translate(tower.x, tower.y);
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, 0); ctx.lineTo(-14, -64); ctx.moveTo(26, 0); ctx.lineTo(14, -64);
  ctx.moveTo(-20, -30); ctx.lineTo(20, -30); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -78, 40, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7FA8C9'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -96, 40, 12, 0, Math.PI, 0);
  ctx.fillStyle = '#A8C8E0'; ctx.fill();
  ctx.restore();
  /* billboards */
  for (var i = 0; i < TB.decor.billboards.length; i++) {
    var b = TB.decor.billboards[i];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle + Math.PI / 2);
    ctx.fillStyle = TB.C.ink;
    ctx.fillRect(-70, -34, 140, 76);
    ctx.fillStyle = b.c1;
    ctx.fillRect(-64, -52, 128, 44);
    ctx.fillStyle = b.c2;
    ctx.font = '400 21px Bungee, "Arial Black", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, -29);
    ctx.fillStyle = '#5A4632';
    ctx.fillRect(-8, 42, 16, 34);
    ctx.restore();
  }
};

/* Finish gantry + checkered strip at s=0. Drawn after the road so it
   sits on top; the bridge deck is drawn over the under-road in render. */
TB.drawGantry = function (ctx) {
  var pt = TB.track.pointAtS(0, 0);
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.angle);
  /* checkered strip: 208 wide (across) x 40 long, 8 x 2 squares */
  var sq = 26;
  for (var r = 0; r < 2; r++) {
    for (var c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#F7E9CC' : '#1B1526';
      ctx.fillRect(-20 + r * 20, -104 + c * sq, 20, sq);
    }
  }
  /* two flag poles + banner */
  ctx.strokeStyle = TB.C.ink; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-118, -20); ctx.lineTo(-118, -128); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(118, -20); ctx.lineTo(118, -128); ctx.stroke();
  ctx.fillStyle = TB.C.cream;
  ctx.fillRect(-118, -128, 236, 34);
  ctx.lineWidth = 4; ctx.strokeStyle = TB.C.ink; ctx.strokeRect(-118, -128, 236, 34);
  ctx.fillStyle = TB.C.ink;
  ctx.font = '400 19px Bungee, "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('THUNDER BASIN 8', 0, -110);
  /* checkered flags on the poles */
  for (var f = 0; f < 2; f++) {
    var fx = f === 0 ? -118 : 118;
    for (var rr = 0; rr < 2; rr++) for (var cc = 0; cc < 3; cc++) {
      ctx.fillStyle = (rr + cc) % 2 === 0 ? '#1B1526' : '#F7E9CC';
      ctx.fillRect(fx + (f === 0 ? -34 : 0) + cc * 11, -128 + rr * 11, 11, 11);
    }
  }
  ctx.restore();
};

/* Wooden bridge deck over the crossing (bridge branch, t ~ pi/2). */
TB.drawBridge = function (ctx) {
  var s0 = TB.track.sAtT(Math.PI / 2);
  var L = TB.track.length;
  ctx.save();
  ctx.lineJoin = 'round';
  for (var s = s0 - 330; s <= s0 + 330; s += 24) {
    var pt = TB.track.pointAtS(((s % L) + L) % L, 0);
    var hw = pt.hw;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.fillStyle = TB.C.bridge;
    ctx.fillRect(-12, -hw, 24, hw * 2);
    /* wooden rails */
    ctx.fillStyle = TB.C.wood;
    ctx.fillRect(-12, -hw - 10, 24, 10);
    ctx.fillRect(-12, hw, 24, 10);
    ctx.fillStyle = TB.C.woodDark;
    ctx.fillRect(-12, -hw - 10, 24, 3);
    ctx.fillRect(-12, hw + 7, 24, 3);
    ctx.restore();
  }
  /* plank seams */
  ctx.strokeStyle = 'rgba(27,21,38,0.5)';
  ctx.lineWidth = 2;
  for (var s2 = s0 - 300; s2 <= s0 + 300; s2 += 60) {
    var p2 = TB.track.pointAtS(((s2 % L) + L) % L, 0);
    ctx.beginPath();
    ctx.moveTo(p2.x - p2.nx * p2.hw, p2.y - p2.ny * p2.hw);
    ctx.lineTo(p2.x + p2.nx * p2.hw, p2.y + p2.ny * p2.hw);
    ctx.stroke();
  }
  /* bridge shadow cast onto the road below, offset down-right */
  ctx.restore();
};
