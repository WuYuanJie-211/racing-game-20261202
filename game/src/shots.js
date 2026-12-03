// Sunset GP — deterministic screenshot poses.
// ?shot=start|play|final|end&seed=1 freezes the race in a fixed state:
// fixed positions, speeds, laps and standings, no live input needed.
// Lap order is monotone: 1 -> 2 -> 3 -> finished.
import { KMH_PER_PXS } from './config.js';

function setCar(game, car, s, lateral, speedKmh, lap) {
  car.placeOnTrack(game.track, s, lateral);
  car.speed = speedKmh / KMH_PER_PXS;
  car.lap = lap;
  car.cpMask = 3;
  car.finished = false;
  car.finishTime = 0;
  car.boost = 0;
  car.drift = false;
  car.progress = (lap - 1) * game.track.length + car.s;
}

export function applyShot(game, shot) {
  const track = game.track;
  const L = track.length;
  const player = game.cars[0];
  const red = game.cars[1];
  const blue = game.cars[2];
  const green = game.cars[3];
  game.frozen = true;
  if (shot === 'start') {
    // Starting grid, countdown on 3, lap 1, speed 0, finish line ahead.
    setCar(game, player, L - 30, -28, 0, 1);
    setCar(game, red, L - 30, 28, 0, 1);
    setCar(game, blue, L - 85, -28, 0, 1);
    setCar(game, green, L - 85, 28, 0, 1);
    game.state = 'countdown';
    game.countdownValue = 3;
    game.countdownT = 0;
    game.raceTime = 0;
    game.bestLap = null;
  } else if (shot === 'play') {
    // Lap 2, S-bends, player overtaking at ~180 km/h, 2nd of 4.
    setCar(game, red, L * 0.66 + 70, -20, 176, 2);
    setCar(game, player, L * 0.66, 18, 180, 2);
    setCar(game, blue, L * 0.66 - 90, -24, 172, 2);
    setCar(game, green, L * 0.66 - 200, 24, 168, 2);
    game.state = 'race';
    game.raceTime = 83.45;
    game.bestLap = 41.2;
    game.lapStartTime = 59.35;
  } else if (shot === 'final') {
    // Lap 3, main straight, FINAL LAP, player leading at ~210 km/h.
    setCar(game, player, L * 0.1, 0, 210, 3);
    setCar(game, red, L * 0.1 - 120, -22, 196, 3);
    setCar(game, blue, L * 0.1 - 260, 20, 192, 3);
    setCar(game, green, L * 0.1 - 420, -18, 188, 3);
    game.state = 'race';
    game.raceTime = 125.6;
    game.bestLap = 40.1;
    game.lapStartTime = 85.5;
  } else if (shot === 'end') {
    // Finished: player 1st, results table with total and best lap.
    setCar(game, player, 80, -20, 60, 3);
    setCar(game, red, 30, 22, 55, 3);
    setCar(game, blue, -30, -20, 50, 3);
    setCar(game, green, -90, 22, 45, 3);
    player.finished = true;
    player.finishTime = 167.32;
    red.finished = true;
    red.finishTime = 169.05;
    blue.finished = true;
    blue.finishTime = 171.44;
    green.finished = true;
    green.finishTime = 174.9;
    const FL = 3 * L;
    player.progress = FL + 9999 - player.finishTime;
    red.progress = FL + 9999 - red.finishTime;
    blue.progress = FL + 9999 - blue.finishTime;
    green.progress = FL + 9999 - green.finishTime;
    game.state = 'finished';
    game.raceTime = 167.32;
    game.bestLap = 39.85;
  }
  game.updatePositions();
  game.results = game.cars.slice().sort((a, b) => b.progress - a.progress);
}
