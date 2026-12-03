// Sunset GP — game startup, main loop, state machine.
// States: title -> countdown -> race -> finished (P pauses, R resets).
import { VIEW_W, VIEW_H, TOTAL_LAPS, COLORS } from './config.js';
import { buildTrack } from './track.js';
import { Car } from './car.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { makeDecor, drawScene } from './render.js';
import { applyShot } from './shots.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.track = buildTrack();
    this.decor = makeDecor(this.track);
    this.cars = [
      new Car({ name: 'YOU', color: COLORS.player, isPlayer: true, topSpeed: 420, accel: 320, number: 7 }),
      new Car({ name: 'ROSA', color: '#e5484d', topSpeed: 358, accel: 290, lateral: -24, number: 3 }),
      new Car({ name: 'AZUL', color: '#3e7bfa', topSpeed: 344, accel: 285, lateral: 24, number: 12 }),
      new Car({ name: 'VERDE', color: '#2fbf71', topSpeed: 330, accel: 280, lateral: -12, number: 21 }),
    ];
    this.state = 'title';
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLap = null;
    this.lapTimes = [];
    this.countdownValue = 3;
    this.countdownT = 0;
    this.results = this.cars.slice();
    this.frozen = false;
    this.animT = 0;
    this.prevPlayerLap = 1;
    this.prevPosition = 4;
    this.input = new Input();
    this.audio = new AudioSys();
    this.input.onConfirm = () => {
      if (this.state === 'title' || this.state === 'finished') this.startRace();
    };
    this.input.onPause = () => {
      if (this.state === 'race') this.state = 'paused';
      else if (this.state === 'paused') this.state = 'race';
    };
    this.input.onReset = () => {
      if (this.state === 'race' || this.state === 'paused') this.resetPlayerToTrack();
    };
    this.resetCarsToGrid();
    this.updatePositions();
    // Deterministic screenshot pose from the URL, if requested.
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot === 'start' || shot === 'play' || shot === 'final' || shot === 'end') {
      applyShot(this, shot);
    }
    this.last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
      this.last = t;
      this.animT += dt;
      if (!this.frozen) this.update(dt);
      drawScene(this.ctx, this);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resetCarsToGrid() {
    const L = this.track.length;
    this.cars[0].placeOnTrack(this.track, L - 30, -28);
    this.cars[1].placeOnTrack(this.track, L - 30, 28);
    this.cars[2].placeOnTrack(this.track, L - 85, -28);
    this.cars[3].placeOnTrack(this.track, L - 85, 28);
    for (const car of this.cars) {
      car.speed = 0;
      car.lap = 1;
      car.cpMask = 0;
      car.finished = false;
      car.finishTime = 0;
      car.boost = 0;
      car.progress = car.s;
    }
  }

  resetPlayerToTrack() {
    const player = this.cars[0];
    player.placeOnTrack(this.track, player.s, 0);
    player.speed = 0;
  }

  startRace() {
    this.resetCarsToGrid();
    this.state = 'countdown';
    this.countdownValue = 3;
    this.countdownT = 0;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLap = null;
    this.lapTimes = [];
    this.results = this.cars.slice();
    this.prevPlayerLap = 1;
    this.prevPosition = 4;
    this.audio.ensure();
    this.audio.countBeep(false);
    this.updatePositions();
  }

  updatePositions() {
    const sorted = this.cars.slice().sort((a, b) => b.progress - a.progress);
    sorted.forEach((car, i) => {
      car.position = i + 1;
    });
  }

  update(dt) {
    if (this.state === 'countdown') {
      this.countdownT += dt;
      const value = 3 - Math.floor(this.countdownT);
      if (value !== this.countdownValue) {
        this.countdownValue = value;
        this.audio.countBeep(value <= 0);
      }
      if (this.countdownT >= 3.2) {
        this.state = 'race';
        this.lapStartTime = 0;
      }
      return;
    }
    if (this.state !== 'race') return;
    this.raceTime += dt;
    const player = this.cars[0];
    for (const car of this.cars) {
      car.update(dt, this.input, this.track, this.cars, this.raceTime);
    }
    this.updatePositions();
    // Lap timing for the player.
    if (player.lap > this.prevPlayerLap && player.lap <= TOTAL_LAPS + 1) {
      const lapTime = this.raceTime - this.lapStartTime;
      this.lapTimes.push(lapTime);
      if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
      this.lapStartTime = this.raceTime;
      this.prevPlayerLap = player.lap;
      this.audio.beep(990, 0.12);
    }
    // Overtake chirp.
    if (player.position < this.prevPosition) this.audio.overtake();
    this.prevPosition = player.position;
    this.audio.setEngine(Math.abs(player.speed) / player.topSpeed);
    if (player.finished && this.state === 'race') {
      this.state = 'finished';
      this.results = this.cars.slice().sort((a, b) => b.progress - a.progress);
      this.audio.finish();
    }
  }
}

new Game();
