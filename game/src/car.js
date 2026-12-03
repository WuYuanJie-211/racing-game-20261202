// Sunset GP — car physics and AI driving.
// Arcade model: acceleration, speed-sensitive steering, handbrake drift,
// grass slowdown, wall bounce, boost pads, car-to-car push, checkpoint laps.
import { ROAD_HALF, TOTAL_LAPS, KMH_PER_PXS } from './config.js';
import { pointAt, nearestOnTrack } from './track.js';

export class Car {
  constructor(opts) {
    this.name = opts.name;
    this.color = opts.color;
    this.isPlayer = !!opts.isPlayer;
    this.topSpeed = opts.topSpeed; // px/s
    this.accel = opts.accel || 300;
    this.lateral = opts.lateral || 0; // AI lane offset from centerline
    this.number = opts.number || 1;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0;
    this.s = 0;
    this.lap = 1;
    this.cpMask = 0;
    this.progress = 0;
    this.position = 4;
    this.finished = false;
    this.finishTime = 0;
    this.boost = 0;
    this.drift = false;
    this.prevS = 0;
  }

  placeOnTrack(track, s, lateral) {
    const p = pointAt(track, s);
    this.x = p.x + p.normal[0] * lateral;
    this.y = p.y + p.normal[1] * lateral;
    this.angle = p.angle;
    this.s = ((s % track.length) + track.length) % track.length;
    this.prevS = this.s;
  }

  get kmh() {
    return Math.round(Math.abs(this.speed) * KMH_PER_PXS);
  }

  update(dt, input, track, others, raceTime) {
    if (this.finished) {
      // Coast to a stop after the finish line.
      this.speed = Math.max(0, this.speed - 220 * dt);
    } else if (this.isPlayer) {
      this.updatePlayer(dt, input);
    } else {
      this.updateAI(dt, track);
    }
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    // Track position, grass slowdown, wall bounce.
    const near = nearestOnTrack(track, this.x, this.y);
    if (near.dist > ROAD_HALF) {
      this.speed *= Math.max(0, 1 - 0.9 * dt);
      if (this.speed > 60) this.speed -= 60 * dt;
    }
    const maxDist = ROAD_HALF + 16;
    if (near.dist > maxDist) {
      const push = near.dist - maxDist;
      const nx = (this.x - track.points[near.index][0]) / near.dist;
      const ny = (this.y - track.points[near.index][1]) / near.dist;
      this.x -= nx * push;
      this.y -= ny * push;
      this.speed *= 0.55;
    }

    // Boost pads.
    if (this.boost > 0) this.boost -= dt;
    for (const pad of track.boostPads) {
      const p = pointAt(track, pad.s);
      if (Math.hypot(this.x - p.x, this.y - p.y) < 70 && this.boost <= 0 && this.speed > 50) {
        this.boost = 1.4;
      }
    }

    // Lap counting: start-line crossing only counts with both checkpoints.
    const L = track.length;
    const prevS = this.prevS;
    this.s = near.s;
    for (const cp of track.checkpoints) {
      const p = pointAt(track, cp.s);
      if (Math.hypot(this.x - p.x, this.y - p.y) < 110) this.cpMask |= cp.bit;
    }
    if (prevS > L - 120 && this.s < 120) {
      if (this.cpMask === 3) {
        this.lap += 1;
        this.cpMask = 0;
        if (this.lap > TOTAL_LAPS && !this.finished) {
          this.finished = true;
          this.finishTime = raceTime;
        }
      }
    }
    this.prevS = this.s;
    if (this.finished) {
      this.progress = TOTAL_LAPS * L + 9999 - this.finishTime;
    } else {
      this.progress = (Math.min(this.lap, TOTAL_LAPS + 1) - 1) * L + this.s;
    }

    // Car-to-car push: separate overlap, share speed.
    for (const o of others) {
      if (o === this) continue;
      const dx = this.x - o.x;
      const dy = this.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 36) {
        const push = (36 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        this.x += nx * push;
        this.y += ny * push;
        o.x -= nx * push;
        o.y -= ny * push;
        const avg = (this.speed + o.speed) / 2;
        this.speed = avg;
        o.speed = avg;
      }
    }
  }

  updatePlayer(dt, input) {
    const top = this.boost > 0 ? this.topSpeed * 1.28 : this.topSpeed;
    if (input.up) this.speed += this.accel * dt;
    else if (input.down) this.speed -= 520 * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 90 * dt);
    if (this.speed > top) this.speed = top;
    if (this.speed < -90) this.speed = -90;
    const spd = Math.abs(this.speed);
    const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const dir = this.speed >= 0 ? 1 : -1;
    let turn = 2.4 * Math.min(1, spd / 160) * (1 - Math.min(0.45, spd / 1400));
    if (input.handbrake) {
      turn *= 1.7;
      this.speed *= Math.max(0, 1 - 0.8 * dt);
      this.drift = spd > 150;
    } else {
      this.drift = false;
    }
    this.angle += steerInput * turn * dir * dt;
  }

  updateAI(dt, track) {
    const look = 90 + Math.abs(this.speed) * 0.45;
    const target = pointAt(track, this.s + look);
    const tx = target.x + target.normal[0] * this.lateral;
    const ty = target.y + target.normal[1] * this.lateral;
    const desired = Math.atan2(ty - this.y, tx - this.x);
    let diff = desired - this.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    // Brake early for corners: compare tangent now vs ahead.
    const ahead = pointAt(track, this.s + 260);
    let turnAhead = Math.abs(ahead.angle - this.angle);
    if (turnAhead > Math.PI) turnAhead = 2 * Math.PI - turnAhead;
    let targetSpeed = this.topSpeed;
    if (turnAhead > 0.55) targetSpeed = this.topSpeed * 0.55;
    else if (turnAhead > 0.3) targetSpeed = this.topSpeed * 0.8;
    if (this.boost > 0) targetSpeed *= 1.25;
    if (this.speed < targetSpeed) this.speed += this.accel * 0.9 * dt;
    else this.speed -= 260 * dt;
    const spd = Math.abs(this.speed);
    const steer = Math.max(-1, Math.min(1, diff * 2.2));
    this.angle += steer * 2.3 * Math.min(1, spd / 160) * dt;
  }
}
