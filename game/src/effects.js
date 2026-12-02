// effects: monsoon rain, drift smoke, barrier sparks, boost flames and speed
// lines — all procedural points and sprites, nothing loaded from disk.
import * as THREE from 'three';

const RAIN_COUNT = 1600;
const SMOKE_MAX = 220;
const SPARK_MAX = 120;

export function createEffects(scene) {
  // Rain: a tall column of falling points that wraps around the camera.
  const rainGeometry = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(RAIN_COUNT * 3);
  const rainSpeeds = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 160;
    rainPositions[i * 3 + 1] = Math.random() * 60;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 160;
    rainSpeeds[i] = 38 + Math.random() * 22;
  }
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMaterial = new THREE.PointsMaterial({
    color: 0x9fd8ff, size: 0.35, transparent: true, opacity: 0.55, sizeAttenuation: true,
  });
  const rain = new THREE.Points(rainGeometry, rainMaterial);
  scene.add(rain);

  // Drift smoke: soft grey sprites that grow and fade.
  const smokeTexture = makeSoftTexture();
  const smokePool = [];
  for (let i = 0; i < SMOKE_MAX; i++) {
    const material = new THREE.SpriteMaterial({
      map: smokeTexture, color: 0xbfc8d8, transparent: true, opacity: 0, depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(1);
    sprite.visible = false;
    scene.add(sprite);
    smokePool.push({ sprite, life: 0, maxLife: 1, velocity: new THREE.Vector3() });
  }
  let smokeCursor = 0;

  // Sparks: tiny bright points that fly off the barrier scrape.
  const sparkGeometry = new THREE.BufferGeometry();
  const sparkPositions = new Float32Array(SPARK_MAX * 3);
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMaterial = new THREE.PointsMaterial({
    color: 0xffcc33, size: 0.5, transparent: true, opacity: 0.95,
  });
  const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
  sparks.visible = false;
  scene.add(sparks);
  const sparkVelocities = [];
  for (let i = 0; i < SPARK_MAX; i++) sparkVelocities.push(new THREE.Vector3());
  let sparkLife = 0;

  // Boost flames: two orange sprites at the exhausts, shown while boosting.
  const flameTexture = makeSoftTexture();
  const flames = [];
  for (const x of [-0.5, 0.5]) {
    const material = new THREE.SpriteMaterial({
      map: flameTexture, color: 0x00e5ff, transparent: true, opacity: 0, depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.9, 1.6, 1);
    sprite.visible = false;
    scene.add(sprite);
    flames.push({ sprite, side: x });
  }

  // Speed lines: streaks that appear at high speed.
  const lineGeometry = new THREE.BufferGeometry();
  const linePositions = new Float32Array(60 * 6);
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0 });
  const speedLines = new THREE.LineSegments(lineGeometry, lineMaterial);
  speedLines.frustumCulled = false;
  scene.add(speedLines);

  function makeSoftTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }

  function updateRain(dt, cameraPosition) {
    const positions = rainGeometry.attributes.position.array;
    for (let i = 0; i < RAIN_COUNT; i++) {
      positions[i * 3 + 1] -= rainSpeeds[i] * dt;
      positions[i * 3] -= 6 * dt; // wind slant
      if (positions[i * 3 + 1] < 0) {
        positions[i * 3 + 1] = 55 + Math.random() * 5;
        positions[i * 3] = cameraPosition.x + (Math.random() - 0.5) * 160;
        positions[i * 3 + 2] = cameraPosition.z + (Math.random() - 0.5) * 160;
      }
    }
    rainGeometry.attributes.position.needsUpdate = true;
    rain.position.set(cameraPosition.x, 0, cameraPosition.z);
  }

  function spawnSmoke(position, drifting) {
    const puff = smokePool[smokeCursor];
    smokeCursor = (smokeCursor + 1) % SMOKE_MAX;
    puff.sprite.visible = true;
    puff.sprite.position.copy(position);
    puff.sprite.position.y = 0.5;
    puff.sprite.position.x += (Math.random() - 0.5) * 1.5;
    puff.sprite.position.z += (Math.random() - 0.5) * 1.5;
    puff.life = 0;
    puff.maxLife = drifting ? 0.9 : 0.5;
    puff.velocity.set((Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2);
  }

  function updateSmoke(dt) {
    for (const puff of smokePool) {
      if (!puff.sprite.visible) continue;
      puff.life += dt;
      if (puff.life >= puff.maxLife) {
        puff.sprite.visible = false;
        puff.sprite.material.opacity = 0;
        continue;
      }
      const k = puff.life / puff.maxLife;
      puff.sprite.position.addScaledVector(puff.velocity, dt);
      puff.sprite.scale.setScalar(1 + k * 3.2);
      puff.sprite.material.opacity = 0.5 * (1 - k);
    }
  }

  function spawnSparks(position) {
    sparks.visible = true;
    sparkLife = 0.45;
    const positions = sparkGeometry.attributes.position.array;
    for (let i = 0; i < SPARK_MAX; i++) {
      positions[i * 3] = position.x + (Math.random() - 0.5);
      positions[i * 3 + 1] = 0.5 + Math.random() * 0.6;
      positions[i * 3 + 2] = position.z + (Math.random() - 0.5);
      sparkVelocities[i].set((Math.random() - 0.5) * 14, Math.random() * 7, (Math.random() - 0.5) * 14);
    }
    sparkGeometry.attributes.position.needsUpdate = true;
  }

  function updateSparks(dt) {
    if (!sparks.visible) return;
    sparkLife -= dt;
    if (sparkLife <= 0) { sparks.visible = false; return; }
    const positions = sparkGeometry.attributes.position.array;
    for (let i = 0; i < SPARK_MAX; i++) {
      positions[i * 3] += sparkVelocities[i].x * dt;
      positions[i * 3 + 1] += sparkVelocities[i].y * dt;
      positions[i * 3 + 2] += sparkVelocities[i].z * dt;
      sparkVelocities[i].y -= 22 * dt;
      if (positions[i * 3 + 1] < 0.05) positions[i * 3 + 1] = 0.05;
    }
    sparkGeometry.attributes.position.needsUpdate = true;
    sparkMaterial.opacity = Math.max(0, sparkLife / 0.45);
  }

  function updateFlames(carPosition, carQuaternion, boosting, dt, time) {
    for (const flame of flames) {
      flame.sprite.visible = boosting;
      if (!boosting) continue;
      const offset = new THREE.Vector3(flame.side, 0.5, -2.3).applyQuaternion(carQuaternion);
      flame.sprite.position.copy(carPosition).add(offset);
      const flicker = 1 + Math.sin(time * 55 + flame.side * 10) * 0.25;
      flame.sprite.scale.set(0.9 * flicker, 1.7 * flicker, 1);
      flame.sprite.material.opacity = 0.85;
    }
  }

  function updateSpeedLines(camera, speed, dt) {
    const target = speed > 46 ? Math.min(0.55, (speed - 46) * 0.04) : 0;
    lineMaterial.opacity += (target - lineMaterial.opacity) * Math.min(1, dt * 4);
    if (lineMaterial.opacity < 0.02) return;
    const positions = lineGeometry.attributes.position.array;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    for (let i = 0; i < 60; i++) {
      const r = (Math.random() - 0.5) * 14;
      const u = (Math.random() - 0.5) * 8;
      const depth = 6 + Math.random() * 22;
      const len = 1.5 + Math.random() * 2.5;
      const base = camera.position.clone()
        .addScaledVector(forward, depth)
        .addScaledVector(right, r)
        .addScaledVector(up, u);
      positions[i * 6] = base.x; positions[i * 6 + 1] = base.y; positions[i * 6 + 2] = base.z;
      const tip = base.clone().addScaledVector(forward, len);
      positions[i * 6 + 3] = tip.x; positions[i * 6 + 4] = tip.y; positions[i * 6 + 5] = tip.z;
    }
    lineGeometry.attributes.position.needsUpdate = true;
  }

  return {
    updateRain, spawnSmoke, updateSmoke, spawnSparks, updateSparks,
    updateFlames, updateSpeedLines,
  };
}
