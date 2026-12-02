// physics: arcade car physics on the track's parametric coordinates —
// distance along the circuit (s), lateral offset (d) and heading relative to
// the track tangent. Braking early pays off in the hairpins.
import * as THREE from 'three';

export const MAX_SPEED = 62; // m/s, ~223 km/h on the HUD
export const BOOST_SPEED = 74;

export function createPlayerState() {
  return {
    s: 0, d: 0, heading: 0, speed: 0,
    lap: 1, finished: false, finishTime: null,
    drifting: false, boosting: false, boostTimer: 0,
    offTrack: false, scrape: false, lastPadIndex: -1,
  };
}

export function updatePlayerPhysics(player, track, input, dt, onEvent) {
  const accel = 26;
  const brake = 42;
  const drag = 0.35;
  const rolling = 2.2;

  if (input.accelerate) player.speed += accel * dt;
  if (input.brake) player.speed -= brake * dt;
  player.speed -= player.speed * drag * dt + Math.sign(player.speed) * rolling * dt;
  if (Math.abs(player.speed) < 0.4 && !input.accelerate) player.speed = 0;
  if (player.speed < -8) player.speed = -8;

  // Boost pads: a short burst well past top speed.
  if (player.boostTimer > 0) {
    player.boostTimer -= dt;
    player.speed = Math.min(BOOST_SPEED, player.speed + 30 * dt);
    player.boosting = true;
  } else {
    player.boosting = false;
  }
  const topSpeed = player.boosting ? BOOST_SPEED : MAX_SPEED;
  if (player.speed > topSpeed) player.speed = Math.max(topSpeed, player.speed - 20 * dt);

  // Steering: sharper at low speed, drift widens the slide.
  const speedFactor = Math.min(1, Math.abs(player.speed) / 18);
  const steerRate = 1.9 * speedFactor * (player.drifting ? 1.5 : 1);
  player.heading -= input.steer * steerRate * dt * Math.sign(player.speed || 1);
  player.heading *= Math.max(0, 1 - 2.2 * dt); // heading self-centres on the racing line

  player.drifting = input.handbrake && Math.abs(player.speed) > 20;
  if (player.drifting) {
    player.heading -= input.steer * 1.2 * dt * Math.sign(player.speed || 1);
    player.speed = Math.max(24, player.speed - 6 * dt);
  }

  // Advance along the track; heading pushes the car sideways.
  const forward = Math.cos(player.heading);
  const lateral = Math.sin(player.heading);
  player.s += player.speed * forward * dt;
  player.d += player.speed * lateral * dt;

  // Barriers: scrape along them, lose speed, spark.
  const maxD = track.roadHalfWidth - 1.2;
  player.scrape = false;
  if (player.d > maxD) { player.d = maxD; player.scrape = true; }
  if (player.d < -maxD) { player.d = -maxD; player.scrape = true; }
  if (player.scrape) {
    player.speed = Math.max(12, player.speed - 14 * dt);
    player.heading *= 0.9;
    if (onEvent) onEvent('scrape');
  }

  // Off the racing line (outside the road is impossible — barriers — but the
  // wet edge still costs grip): handled by scrape above.

  // Boost pads on the straights.
  track.boostPads.forEach((pad, i) => {
    const ds = Math.abs(player.s - pad.s);
    const wrapped = Math.min(ds, track.length - ds);
    if (wrapped < pad.halfLength && player.lastPadIndex !== i) {
      player.lastPadIndex = i;
      player.boostTimer = 2.2;
      if (onEvent) onEvent('boost');
    }
    if (wrapped > 12) player.lastPadIndex = -1;
  });

  // Lap counting at the checkered line.
  if (player.s >= track.length) {
    player.s -= track.length;
    player.lap += 1;
    if (player.lap > 3) {
      player.finished = true;
      player.lap = 3;
      player.s = track.length - 1;
      if (onEvent) onEvent('finish');
    } else if (onEvent) {
      onEvent(player.lap === 3 ? 'final-lap' : 'lap');
    }
  }

  return player;
}

export function placeCarOnTrack(mesh, track, state) {
  const point = track.pointAt(state.s);
  const normal = track.normalAt(state.s);
  const tangent = track.tangentAt(state.s);
  mesh.position.set(point.x + normal.x * state.d, 0, point.z + normal.z * state.d);
  mesh.rotation.y = Math.atan2(tangent.x, tangent.z) + state.heading;
  const spin = state.speed * 0.016 / 0.38;
  for (const wheel of mesh.userData.wheels) wheel.rotation.x += spin;
  // Body roll into corners, pitch under braking.
  mesh.rotation.z = -state.heading * 0.35;
  mesh.rotation.x = state.drifting ? 0.04 : 0;
}

export function collidePlayerWithOpponents(player, opponents, track, onEvent) {
  for (const opp of opponents) {
    if (opp.finished) continue;
    const ds = Math.abs(player.s - opp.s);
    const wrapped = Math.min(ds, track.length - ds);
    if (wrapped < 4.2 && Math.abs(player.d - opp.d) < 2.4) {
      // Push apart laterally and trade a little speed.
      const push = player.d >= opp.d ? 1 : -1;
      player.d += push * 0.6;
      opp.d -= push * 0.6;
      const exchange = (player.speed - opp.speed) * 0.15;
      player.speed -= exchange;
      opp.speed += exchange;
      if (onEvent) onEvent('collide');
    }
  }
}

export function raceProgress(track, state) {
  return (state.lap - 1) * track.length + state.s;
}
