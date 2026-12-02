// opponents: seven AI rivals with distinct silhouettes and colours, rubber-band
// speed so the field stays close, and a difficulty ramp each lap.
import { buildCarMesh } from './playerCar.js';

export const OPPONENT_DEFS = [
  { name: 'VEX', bodyColor: 0xff2d95, cabinColor: 0x330a1e, underglowColor: 0xff2d95, baseSpeed: 47.5, spoiler: true, scale: 1.0 },
  { name: 'ORION', bodyColor: 0xffe600, cabinColor: 0x33330a, underglowColor: 0xffe600, baseSpeed: 47.0, spoiler: true, scale: 0.98 },
  { name: 'GHOST', bodyColor: 0xf2f2f2, cabinColor: 0x222222, underglowColor: 0xffffff, baseSpeed: 46.5, spoiler: false, scale: 1.02 },
  { name: 'EMBER', bodyColor: 0xff6b00, cabinColor: 0x331505, underglowColor: 0xff6b00, baseSpeed: 46.0, spoiler: true, scale: 1.0 },
  { name: 'VIPER', bodyColor: 0x22ff66, cabinColor: 0x0a3315, underglowColor: 0x22ff66, baseSpeed: 45.5, spoiler: false, scale: 0.96 },
  { name: 'NOVA', bodyColor: 0x9d4dff, cabinColor: 0x1e0a33, underglowColor: 0x9d4dff, baseSpeed: 45.0, spoiler: true, scale: 1.0 },
  { name: 'RUST', bodyColor: 0xb5651d, cabinColor: 0x2a1503, underglowColor: 0xff9944, baseSpeed: 44.0, spoiler: false, scale: 1.04 },
];

export function buildOpponents(scene, track) {
  const opponents = OPPONENT_DEFS.map((def, i) => {
    const mesh = buildCarMesh(def);
    scene.add(mesh);
    return {
      ...def,
      mesh,
      // Staggered grid: two columns behind the start line.
      s: -6 - Math.floor(i / 2) * 7 - (i % 2) * 0,
      d: i % 2 === 0 ? -3.4 : 3.4,
      speed: 0,
      lap: 1,
      finished: false,
      finishTime: null,
      wobblePhase: i * 1.7,
      targetLane: i % 2 === 0 ? -3.2 : 3.2,
    };
  });
  return opponents;
}

// Rubber-band AI: rivals ahead of the player ease off, rivals behind push
// harder, and every lap the whole field gets a touch faster.
export function updateOpponents(opponents, track, player, dt, raceTime) {
  for (const opp of opponents) {
    if (opp.finished) continue;
    const gapToPlayer = (player.lap - opp.lap) * track.length + (player.s - opp.s);
    let targetSpeed = opp.baseSpeed * (1 + 0.02 * (opp.lap - 1));
    targetSpeed += Math.max(-3.5, Math.min(4.5, gapToPlayer * 0.045));
    // Gentle cornering: slow a little where the track curves hard.
    const tangentNow = track.tangentAt(opp.s);
    const tangentAhead = track.tangentAt(opp.s + 18);
    const curveAmount = 1 - Math.abs(tangentNow.dot(tangentAhead));
    targetSpeed *= 1 - Math.min(0.28, curveAmount * 3.2);
    opp.speed += (targetSpeed - opp.speed) * Math.min(1, dt * 0.9);
    opp.s += opp.speed * dt;
    if (opp.s >= track.length) {
      opp.s -= track.length;
      opp.lap += 1;
      if (opp.lap > 3) {
        opp.finished = true;
        opp.finishTime = raceTime;
        opp.lap = 3;
        opp.s = track.length - 1;
      }
    }
    // Wandering racing line: drift between lanes, avoid bunching.
    opp.targetLane = Math.sin(raceTime * 0.25 + opp.wobblePhase) * 4.2;
    opp.d += (opp.targetLane - opp.d) * Math.min(1, dt * 0.5);
    const point = track.pointAt(opp.s);
    const normal = track.normalAt(opp.s);
    const tangent = track.tangentAt(opp.s);
    opp.mesh.position.set(
      point.x + normal.x * opp.d,
      0,
      point.z + normal.z * opp.d
    );
    opp.mesh.rotation.y = Math.atan2(tangent.x, tangent.z);
    const spin = opp.speed * dt / 0.38;
    for (const wheel of opp.mesh.userData.wheels) wheel.rotation.x += spin;
  }
}
