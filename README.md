# MONSOON RUSH — Neon Night Circuit

![competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/wahyunp26-source/best-racing-game-20261202-2000-entry/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/wahyunp26-source/best-racing-game-20261202-2000-entry/reward.svg)

A 3D arcade racer built for the [make.fun best racing game competition](https://make.fun/c/best-racing-game-20261202-2000). Rain-slick neon street circuit, three laps, seven rivals, one checkered line.

## How to play

Serve `game/` with any static server and open `game/index.html` in a desktop browser — no network, no build step.

- **W / ↑** accelerate · **S / ↓** brake · **A D / ← →** steer
- **SPACE** handbrake drift · **R** restart · **P** pause

## The race

- **Neon Night Circuit** — a ring track with hairpins, a long straight, and a tunnel section, raced in the monsoon rain under neon signs and lit towers.
- **3 laps, 8 cars** — you versus seven AI rivals with distinct silhouettes and colours. Rubber-band AI keeps the field close all race, and the field gets faster every lap.
- **Depth** — corners reward braking early, boost pads on the straights, drift with tire smoke, sparks when you scrape the barrier.
- **Feel** — 3-2-1-GO start lights, speed-line FOV kick at high speed, screen shake on contact, and a fully synthesized WebAudio soundtrack: engine hum, drift hiss, collision thuds, countdown beeps.
- **HUD** — position, lap counter, speed in km/h, race timer, and a live minimap, all kept off the road.

## Tech

- Three.js (vendored minified build under `game/vendor/`)
- All art and sound procedural — no external assets, no network requests at runtime
- Source split by job: `track.js`, `playerCar.js`, `opponents.js`, `physics.js`, `hud.js`, `audio.js`, `effects.js`, `main.js`
