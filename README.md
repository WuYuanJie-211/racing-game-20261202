# Thunder Basin 8

[![Thunder Basin 8](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/WuYuanJie-211/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/WuYuanJie-211/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down figure-eight desert racing game, built for the make.fun best racing game bounty. No copied names, art, music or levels — everything is hand-drawn flat vector on canvas and synthesized in WebAudio. v2 replaces the v1 Sunset GP entry with a new concept: a Gerono lemniscate track with a wooden bridge over its own crossing, 6 cars, 3 laps.

## How to play

- Open `game/index.html` in desktop Chrome (any static server works, e.g. `python3 -m http.server` inside `game/`). Works from `file://` too — no network requests, no modules.
- Click or press Enter to start. Countdown 3-2-1-GO.
- Drive with Arrow keys or WASD (up = throttle, down = brake, reverse once stopped, left/right = steer). Space is the handbrake for drifting. R restarts, Esc pauses, M mutes, mouse wheel zooms 0.8–1.5, drag to peek ahead.
- Race 3 laps of the Thunder Basin 8 against 5 AI rivals (ROSA, DUSTY, SLATE, SAGE, GHOST). Only crossing the real checkered strip counts a lap. Sand slows you down, walls bounce you back and cost speed.
- The HUD shows LAP, TIME, BEST LAP, SPEED in km/h, POSITION and a live figure-eight minimap. The last lap shows FINAL LAP; crossing the line opens the results table with total time, best lap and per-lap splits.

## What's inside

- `game/track.js` — Gerono lemniscate centreline (512 samples, ~7490 units/lap), two pinch islands, bridge branch over the crossing, seeded dunes/bushes/billboards.
- `game/car.js` — arcade physics (fixed 60 Hz): speed-sensitive steering, lateral grip, handbrake drift, wall hits with hit-stop and shake, skid marks and dust.
- `game/ai.js` — opponents on a precomputed racing line with steering-limit corner speeds, ±6% rubber band, avoidance, post-wall recovery.
- `game/race.js` — lap counting on the real finish strip, positions by monotonic progress, finish and results.
- `game/art.js` — chunky 70s rally coupes (8 canvas paths each), satellite dish, water tower, wooden bridge, checkered gantry, billboards.
- `game/render.js` — north-up camera with critically damped spring and speed lookahead, flat fills, one soft vignette.
- `game/hud.js` — lap/timer/position/speed/grip bar/minimap/messages, title and results screens.
- `game/input.js` — keyboard + wheel zoom + drag lookahead + mute button.
- `game/audio.js` — synthesized engine, tyre squeal, wind, countdown beeps, finish fanfare. No audio files.
- `game/boot.js` — fixed-step loop, camera spring, deterministic demo poses (`?demo=finish|crossing|drift|results&seed=7` — same flag, same pixels).
- `game/assets/bungee.woff2` — Bungee (OFL), the only asset.

## License

MIT — see `LICENSE`.
