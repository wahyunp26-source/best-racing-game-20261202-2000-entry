// main: MONSOON RUSH — wires the track, cars, physics, HUD, audio and effects
// into one race: countdown lights, three laps against seven rivals, a checkered
// finish and a results screen. Deterministic screenshot states via ?shot=.
import * as THREE from 'three';
import { buildTrack } from './track.js';
import { buildPlayerCar } from './playerCar.js';
import { buildOpponents, updateOpponents } from './opponents.js';
import {
  createPlayerState, updatePlayerPhysics, placeCarOnTrack,
  collidePlayerWithOpponents, raceProgress,
} from './physics.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createEffects } from './effects.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot'); // start | race | finish | tunnel

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060d);
scene.fog = new THREE.FogExp2(0x0a0c1a, 0.0045);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(0, 8, -14);

const ambient = new THREE.AmbientLight(0x445577, 1.5);
scene.add(ambient);
const moon = new THREE.DirectionalLight(0x8899ff, 1.5);
moon.position.set(80, 140, -60);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -160;
moon.shadow.camera.right = 160;
moon.shadow.camera.top = 160;
moon.shadow.camera.bottom = -160;
scene.add(moon);

const track = buildTrack(scene);
const effects = createEffects(scene);
const hud = createHud();
const audio = createAudio();

const playerMesh = buildPlayerCar();
scene.add(playerMesh);
const opponents = buildOpponents(scene, track);

const player = createPlayerState();
const input = { accelerate: false, brake: false, steer: 0, handbrake: false };

let phase = 'title'; // title | countdown | racing | paused | finished
let countdownTimer = 0;
let countdownStep = 0;
let raceTime = 0;
let paused = false;
let shakeAmount = 0;
let smokeTimer = 0;
let sparkTimer = 0;
let collisionCooldown = 0;
let finishShown = false;

function resetRace() {
  Object.assign(player, createPlayerState());
  opponents.forEach((opp, i) => {
    opp.s = -6 - Math.floor(i / 2) * 7;
    opp.d = i % 2 === 0 ? -3.4 : 3.4;
    opp.speed = 0;
    opp.lap = 1;
    opp.finished = false;
    opp.finishTime = null;
  });
  raceTime = 0;
  countdownTimer = 0;
  countdownStep = 0;
  finishShown = false;
  placeCarOnTrack(playerMesh, track, player);
  for (const opp of opponents) {
    const point = track.pointAt(opp.s);
    const normal = track.normalAt(opp.s);
    opp.mesh.position.set(point.x + normal.x * opp.d, 0, point.z + normal.z * opp.d);
    opp.mesh.rotation.y = Math.atan2(track.tangentAt(opp.s).x, track.tangentAt(opp.s).z);
  }
}

function currentPosition() {
  const entries = [{ lap: player.lap, progress: raceProgress(track, player), isPlayer: true }];
  for (const opp of opponents) {
    entries.push({ lap: opp.lap, progress: raceProgress(track, opp), isPlayer: false });
  }
  entries.sort((a, b) => b.progress - a.progress);
  return entries.findIndex((e) => e.isPlayer) + 1;
}

function startCountdown() {
  resetRace();
  phase = 'countdown';
  countdownTimer = 0;
  countdownStep = 0;
  hud.hideScreens();
  hud.setLights(0, false);
  audio.unlock();
}

function startRace() {
  phase = 'racing';
  hud.setLights(0, true);
}

function finishRace() {
  phase = 'finished';
  player.finishTime = raceTime;
  audio.fanfare();
  const position = currentPosition();
  const standings = buildStandings();
  hud.showResults(position, standings, raceTime);
}

function buildStandings() {
  const rows = [{ name: 'YOU', progress: raceProgress(track, player), time: player.finishTime }];
  for (const opp of opponents) {
    rows.push({ name: opp.name, progress: raceProgress(track, opp), time: opp.finishTime });
  }
  rows.sort((a, b) => b.progress - a.progress);
  return rows.map((row) => ({
    name: row.name,
    time: row.time != null ? hud.formatTime(row.time) : '— racing —',
  }));
}

function handleEvent(event) {
  if (event === 'boost') {
    hud.showMessage('BOOST!', 1200);
    audio.whoosh();
  } else if (event === 'lap') {
    hud.showMessage(`LAP ${player.lap}/3`, 1400);
    audio.countdownBeep(2);
  } else if (event === 'final-lap') {
    hud.showMessage('FINAL LAP!', 1800);
    audio.countdownBeep(2);
  } else if (event === 'finish') {
    finishRace();
  } else if (event === 'collide') {
    if (collisionCooldown <= 0) {
      collisionCooldown = 0.5;
      shakeAmount = 0.5;
      audio.thud();
    }
  }
}

function applyShotState() {
  if (!shot) return;
  hud.hideScreens();
  if (shot === 'start') {
    resetRace();
    phase = 'countdown';
    countdownStep = 2;
    countdownTimer = 2.4;
    hud.setLights(2, false);
    placeCarOnTrack(playerMesh, track, player);
  } else if (shot === 'race' || shot === 'tunnel') {
    resetRace();
    phase = 'racing';
    player.lap = 2;
    player.s = shot === 'tunnel' ? track.length * 0.5 : track.length * 0.28;
    player.d = -2.5;
    player.speed = 52;
    player.drifting = true;
    player.heading = 0.28;
    raceTime = 74.32;
    // Pack the field around the player so the shot reads as a real race.
    opponents.forEach((opp, i) => {
      opp.lap = 2;
      opp.s = player.s + [9, 4, -3, -8, 14, -14, 22][i];
      opp.d = [-4.5, 4.2, -1.5, 3.8, -5.5, 1.8, 5.2][i];
      opp.speed = 46 + i;
    });
    placeCarOnTrack(playerMesh, track, player);
    for (const opp of opponents) {
      const point = track.pointAt(opp.s);
      const normal = track.normalAt(opp.s);
      opp.mesh.position.set(point.x + normal.x * opp.d, 0, point.z + normal.z * opp.d);
      opp.mesh.rotation.y = Math.atan2(track.tangentAt(opp.s).x, track.tangentAt(opp.s).z);
    }
    // Pre-seed drift smoke behind the player car.
    for (let i = 0; i < 24; i++) {
      const back = track.pointAt(player.s - 2 - i * 0.5);
      const normal = track.normalAt(player.s - 2 - i * 0.5);
      effects.spawnSmoke(
        new THREE.Vector3(back.x + normal.x * (player.d + (i % 2 ? 1 : -1)), 0, back.z + normal.z * (player.d + (i % 2 ? 1 : -1))),
        true
      );
    }
  } else if (shot === 'finish') {
    resetRace();
    phase = 'finished';
    player.lap = 3;
    player.s = track.length - 2;
    player.speed = 38;
    raceTime = 142.87;
    player.finishTime = raceTime;
    opponents.forEach((opp, i) => {
      opp.lap = 3;
      opp.s = track.length - 6 - i * 9;
      opp.d = (i % 2 === 0 ? -3.5 : 3.5);
      opp.speed = 30;
      if (i === 0) { opp.finished = true; opp.finishTime = 144.9; }
    });
    placeCarOnTrack(playerMesh, track, player);
    for (const opp of opponents) {
      const point = track.pointAt(opp.s);
      const normal = track.normalAt(opp.s);
      opp.mesh.position.set(point.x + normal.x * opp.d, 0, point.z + normal.z * opp.d);
      opp.mesh.rotation.y = Math.atan2(track.tangentAt(opp.s).x, track.tangentAt(opp.s).z);
    }
    finishRace();
  }
}

function updateCamera(dt) {
  const point = track.pointAt(player.s);
  const normal = track.normalAt(player.s);
  const tangent = track.tangentAt(player.s);
  const carPos = new THREE.Vector3(point.x + normal.x * player.d, 0, point.z + normal.z * player.d);
  const behind = carPos.clone().addScaledVector(tangent, -11).add(new THREE.Vector3(0, 4.6, 0));
  const targetFov = 68 + Math.min(16, Math.abs(player.speed) * 0.24);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();
  camera.position.lerp(behind, Math.min(1, dt * 5.5));
  const lookAt = carPos.clone().addScaledVector(tangent, 14).add(new THREE.Vector3(0, 1.2, 0));
  if (shakeAmount > 0) {
    lookAt.x += (Math.random() - 0.5) * shakeAmount;
    lookAt.y += (Math.random() - 0.5) * shakeAmount * 0.5;
    camera.position.x += (Math.random() - 0.5) * shakeAmount * 0.4;
    camera.position.y += (Math.random() - 0.5) * shakeAmount * 0.3;
    shakeAmount = Math.max(0, shakeAmount - dt * 1.8);
  }
  camera.lookAt(lookAt);
}

// Keyboard controls.
const keyState = {};
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  keyState[event.key.toLowerCase()] = true;
  audio.unlock();
  if (event.key.toLowerCase() === 'r' && (phase === 'racing' || phase === 'finished' || phase === 'paused')) startCountdown();
  if ((event.key.toLowerCase() === 'p' || event.key === 'Escape') && (phase === 'racing' || phase === 'paused')) togglePause();
  if (event.key === 'Enter' && phase === 'title') startCountdown();
});
window.addEventListener('keyup', (event) => { keyState[event.key.toLowerCase()] = false; });

function readInput() {
  input.accelerate = keyState['w'] || keyState['arrowup'] || false;
  input.brake = keyState['s'] || keyState['arrowdown'] || false;
  input.steer = (keyState['a'] || keyState['arrowleft'] ? 1 : 0) - (keyState['d'] || keyState['arrowright'] ? 1 : 0);
  input.handbrake = keyState[' '] || false;
}

function togglePause() {
  paused = !paused;
  phase = paused ? 'paused' : 'racing';
  hud.showPause(paused);
}

document.getElementById('btn-start').addEventListener('click', () => { audio.unlock(); startCountdown(); });
document.getElementById('btn-resume').addEventListener('click', () => togglePause());
document.getElementById('btn-restart-pause').addEventListener('click', () => { paused = false; startCountdown(); });
document.getElementById('btn-again').addEventListener('click', () => startCountdown());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

resetRace();
hud.setLights(0, false);
applyShotState();
if (shot === 'race' || shot === 'tunnel' || shot === 'start' || shot === 'finish') {
  hud.updateRace(player, currentPosition(), raceTime, track, opponents);
}
if (!shot) hud.showTitle();

const clock = new THREE.Clock();
let hudTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const time = clock.elapsedTime;
  // Deterministic screenshot states (?shot=) freeze gameplay so the frame
  // stays exactly as staged while the slow headless capture runs.
  const frozenShot = Boolean(shot);

  effects.updateRain(dt, camera.position);
  if (!frozenShot) {
    effects.updateSmoke(dt);
    effects.updateSparks(dt);
  }

  if (phase === 'countdown' && !frozenShot) {
    countdownTimer += dt;
    const step = Math.min(3, Math.floor(countdownTimer / 0.8) + 1);
    if (step !== countdownStep) {
      countdownStep = step;
      hud.setLights(step, false);
      audio.countdownBeep(step);
    }
    if (countdownTimer >= 2.4) startRace();
  }

  if (phase === 'racing' && !paused && !frozenShot) {
    raceTime += dt;
    collisionCooldown = Math.max(0, collisionCooldown - dt);
    readInput();
    updatePlayerPhysics(player, track, input, dt, handleEvent);
    updateOpponents(opponents, track, player, dt, raceTime);
    if (collisionCooldown <= 0) collidePlayerWithOpponents(player, opponents, track, handleEvent);
    placeCarOnTrack(playerMesh, track, player);
    audio.setEngine(player.speed, player.boosting);
    audio.setSkid(player.drifting, player.scrape);
    if (player.drifting || (player.scrape && Math.abs(player.speed) > 10)) {
      smokeTimer -= dt;
      if (smokeTimer <= 0) {
        smokeTimer = 0.05;
        const back = track.pointAt(player.s - 2.5);
        const normal = track.normalAt(player.s - 2.5);
        effects.spawnSmoke(
          new THREE.Vector3(back.x + normal.x * player.d, 0, back.z + normal.z * player.d),
          player.drifting
        );
      }
    }
    if (player.scrape) {
      sparkTimer -= dt;
      if (sparkTimer <= 0) {
        sparkTimer = 0.08;
        effects.spawnSparks(playerMesh.position);
      }
    }
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.08;
      hud.updateRace(player, currentPosition(), raceTime, track, opponents);
    }
  }

  if (phase === 'finished' && !finishShown) {
    finishShown = true;
  }

  effects.updateFlames(playerMesh.position, playerMesh.quaternion, player.boosting && phase === 'racing', dt, time);
  effects.updateSpeedLines(camera, phase === 'racing' ? Math.abs(player.speed) : 0, dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}

animate();
