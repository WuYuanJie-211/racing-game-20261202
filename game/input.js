/* Thunder Basin 8 — input.js
   W/Up accelerate, S/Down brake (reverse once stopped), A/D steer,
   Space handbrake drift, R restart, Esc pause, wheel zoom 0.8-1.5,
   left-drag nudges the camera lookahead +/-220 (springs back),
   click on title / results buttons and the HUD mute button. */
'use strict';

TB.inputState = { up: false, down: false, left: false, right: false, hb: false };
TB.dragging = false;
TB.dragStart = { x: 0, y: 0 };

TB.keyMap = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'hb'
};

TB.attachInput = function () {
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space') e.preventDefault();
    var k = TB.keyMap[e.code];
    if (k) { TB.inputState[k] = true; return; }
    if (e.code === 'KeyR') {
      if (TB.state === 'finished' || TB.state === 'racing' || TB.state === 'paused' || TB.paused) {
        TB.paused = false;
        TB.startRace();
      }
      return;
    }
    if (e.code === 'Escape') { TB.togglePause(); return; }
    if (e.code === 'Enter') {
      if (TB.state === 'title') TB.startRace();
      else if (TB.state === 'finished') { TB.paused = false; TB.startRace(); }
      return;
    }
    if (e.code === 'KeyM') { TB.muted = !TB.muted; return; }
  });
  window.addEventListener('keyup', function (e) {
    var k = TB.keyMap[e.code];
    if (k) TB.inputState[k] = false;
  });
  var cv = TB.canvas;
  cv.addEventListener('wheel', function (e) {
    e.preventDefault();
    TB.zoom = TB.clamp(TB.zoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.8, 1.5);
  }, { passive: false });
  cv.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    var r = TB.toCanvas(e.clientX, e.clientY);
    /* mute button: top-right, 1520-1572 x 190-230 in canvas space */
    if (r.x >= 1520 && r.x <= 1572 && r.y >= 190 && r.y <= 230) {
      TB.muted = !TB.muted;
      return;
    }
    if (TB.state === 'title') { TB.startRace(); return; }
    if (TB.state === 'finished') {
      /* results panel button zone: click anywhere on the panel restarts */
      if (r.x >= 470 && r.x <= 1130 && r.y >= 190 && r.y <= 670) {
        TB.paused = false; TB.startRace();
      }
      return;
    }
    TB.dragging = true;
    TB.dragStart = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mousemove', function (e) {
    if (!TB.dragging) return;
    var dx = e.clientX - TB.dragStart.x;
    var dy = e.clientY - TB.dragStart.y;
    var scale = TB.canvas.width / TB.canvas.getBoundingClientRect().width;
    TB.camDrag.x = TB.clamp(-dx * scale * 0.6, -220, 220);
    TB.camDrag.y = TB.clamp(-dy * scale * 0.6, -220, 220);
  });
  window.addEventListener('mouseup', function () { TB.dragging = false; });
  window.addEventListener('blur', function () {
    TB.inputState.up = TB.inputState.down = false;
    TB.inputState.left = TB.inputState.right = false;
    TB.inputState.hb = false;
    TB.dragging = false;
  });
};

/* Convert a client point to internal 1600x900 canvas coordinates. */
TB.toCanvas = function (cx, cy) {
  var r = TB.canvas.getBoundingClientRect();
  return {
    x: (cx - r.left) / r.width * TB.W,
    y: (cy - r.top) / r.height * TB.H
  };
};
