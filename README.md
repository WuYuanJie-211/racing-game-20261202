# Sunset GP

[![Sunset GP](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/WuYuanJie-211/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/WuYuanJie-211/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down 2D racing game, built for the make.fun best racing game bounty. No copied names, art, music or levels — everything is hand-drawn on canvas and synthesized in WebAudio.

## How to play

- Open `game/index.html` in desktop Chrome (any static server works, e.g. `python3 -m http.server` inside `game/`).
- Click or press Enter to start. Lights go 3-2-1-GO.
- Drive with Arrow keys or WASD (up = throttle, down = brake/reverse, left/right = steer). Space is the handbrake for drifting. P pauses, R resets your car to the track, M mutes.
- Race 3 laps of the Sunset Loop against 3 AI rivals (ROSA, AZUL, VERDE). Hit both checkpoints each lap or the lap does not count. Cyan boost pads on the straights give a short speed burst. Grass slows you down, walls bounce you back.
- The HUD shows LAP, TIME, BEST LAP, SPEED in km/h, POSITION and a live track minimap. The last lap shows FINAL LAP; crossing the line opens the results table with total time and best lap.

## What's inside

- `game/src/track.js` — Sunset Loop: Catmull-Rom spline through 12 control points (long straight, fast sweep, hairpin, S-bends), checkpoints, boost pads.
- `game/src/car.js` — arcade physics and AI racing lines (brake early for corners, per-car speed and lane).
- `game/src/render.js` — track, scenery, cars, HUD, minimap, title and results screens.
- `game/src/input.js` — keyboard + mouse.
- `game/src/audio.js` — synthesized engine hum, countdown beeps, overtake chirp, finish fanfare.
- `game/src/shots.js` — deterministic screenshot poses (`?shot=start|play|final|end&seed=1`).
- `game/src/main.js` — startup, main loop, title/countdown/race/finished state machine.

## License

MIT — see `LICENSE`.
