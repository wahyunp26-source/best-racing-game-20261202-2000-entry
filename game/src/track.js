// buildTrack: the Neon Night Circuit — a memorable ring with hairpins, a long
// straight and a tunnel section, plus the whole rainy night city around it.
import * as THREE from 'three';

export const ROAD_HALF_WIDTH = 8;
export const TRACK_SAMPLES = 600;

const CONTROL_POINTS = [
  [0, -130], [95, -130], [155, -108], [172, -52], [142, 8],
  [92, 32], [118, 92], [92, 142], [0, 152], [-92, 142],
  [-142, 92], [-122, 22], [-162, -58], [-102, -112], [-42, -130],
];

function makeCanvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

function buildCheckerTexture() {
  return makeCanvasTexture(128, 64, (ctx, w, h) => {
    const cell = 16;
    for (let y = 0; y < h / cell; y++) {
      for (let x = 0; x < w / cell; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111111';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  });
}

function buildWindowTexture(seed) {
  return makeCanvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0a0d1c';
    ctx.fillRect(0, 0, w, h);
    let s = seed;
    const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const cols = ['#ffd166', '#7df9ff', '#ff6b9d', '#9dff6b', '#c9b8ff'];
    for (let y = 8; y < h - 8; y += 18) {
      for (let x = 8; x < w - 8; x += 16) {
        if (rand() > 0.45) {
          ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
          ctx.globalAlpha = 0.55 + rand() * 0.45;
          ctx.fillRect(x, y, 10, 12);
        }
      }
    }
    ctx.globalAlpha = 1;
  });
}

function buildNeonSignTexture(text, color) {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#05060d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.font = '900 64px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 28;
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function buildRoadGeometry(curve, length) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const t = i / TRACK_SAMPLES;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3().crossVectors(up, tangent).normalize();
    const left = p.clone().addScaledVector(normal, -ROAD_HALF_WIDTH);
    const right = p.clone().addScaledVector(normal, ROAD_HALF_WIDTH);
    positions.push(left.x, 0.02, left.z, right.x, 0.02, right.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t * length / 12, 1, t * length / 12);
    if (i < TRACK_SAMPLES) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function buildCurbGeometry(curve, length, side, offset, width) {
  const positions = [];
  const colors = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const red = new THREE.Color('#ff2244');
  const white = new THREE.Color('#f2f2f2');
  for (let i = 0; i <= TRACK_SAMPLES; i++) {
    const t = i / TRACK_SAMPLES;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3().crossVectors(up, tangent).normalize();
    const inner = p.clone().addScaledVector(normal, side * offset);
    const outer = p.clone().addScaledVector(normal, side * (offset + width));
    positions.push(inner.x, 0.05, inner.z, outer.x, 0.05, outer.z);
    const c = Math.floor(t * length / 6) % 2 === 0 ? red : white;
    colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
    if (i < TRACK_SAMPLES) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function buildTrack(scene) {
  const points = CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);
  const length = curve.getLength();

  // Wet asphalt: dark, glossy, catches the neon.
  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d1f2b, roughness: 0.3, metalness: 0.5,
  });
  const road = new THREE.Mesh(buildRoadGeometry(curve, length), roadMaterial);
  road.receiveShadow = true;
  scene.add(road);

  // Red/white curbs on both edges.
  const curbMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(buildCurbGeometry(curve, length, side, ROAD_HALF_WIDTH, 1.1), curbMaterial);
    scene.add(curb);
  }

  // Neon edge strips — the wet-road glow that makes the ring readable.
  const stripMaterial = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const stripMaterialPink = new THREE.MeshBasicMaterial({ color: 0xff2d95 });
  for (const [side, mat] of [[-1, stripMaterial], [1, stripMaterialPink]]) {
    const strip = new THREE.Mesh(buildCurbGeometry(curve, length, side, ROAD_HALF_WIDTH + 1.6, 0.35), mat);
    strip.position.y = 0.02;
    scene.add(strip);
  }

  // Dashed centre line so the road reads at a glance, even in the rain.
  const dashPositions = [];
  const dashIndices = [];
  const up2 = new THREE.Vector3(0, 1, 0);
  let dashCount = 0;
  for (let s = 0; s < length; s += 4) {
    if (Math.floor(s / 4) % 2 !== 0) continue;
    const t = s / length;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3().crossVectors(up2, tangent).normalize();
    const a = p.clone().addScaledVector(normal, -0.18).addScaledVector(tangent, -1.1);
    const b = p.clone().addScaledVector(normal, 0.18).addScaledVector(tangent, -1.1);
    const c = p.clone().addScaledVector(normal, -0.18).addScaledVector(tangent, 1.1);
    const d = p.clone().addScaledVector(normal, 0.18).addScaledVector(tangent, 1.1);
    dashPositions.push(a.x, 0.04, a.z, b.x, 0.04, b.z, c.x, 0.04, c.z, d.x, 0.04, d.z);
    const base = dashCount * 4;
    dashIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    dashCount++;
  }
  const dashGeometry = new THREE.BufferGeometry();
  dashGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dashPositions, 3));
  dashGeometry.setIndex(dashIndices);
  const dashes = new THREE.Mesh(
    dashGeometry,
    new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.55 })
  );
  scene.add(dashes);

  // Checkered start/finish line at s = 0.
  const startPoint = curve.getPointAt(0);
  const startTangent = curve.getTangentAt(0).normalize();
  const startNormal = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), startTangent).normalize();
  const checker = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 4),
    new THREE.MeshStandardMaterial({ map: buildCheckerTexture(), roughness: 0.4 })
  );
  checker.rotation.x = -Math.PI / 2;
  checker.rotation.z = -Math.atan2(startTangent.x, startTangent.z);
  checker.position.copy(startPoint).setY(0.06);
  scene.add(checker);

  // Start gantry with neon sign.
  const gantryGroup = new THREE.Group();
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.5, metalness: 0.7 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 0.8), postMaterial);
    post.position.copy(startPoint).addScaledVector(startNormal, side * (ROAD_HALF_WIDTH + 1));
    post.position.y = 4.5;
    gantryGroup.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry((ROAD_HALF_WIDTH + 1) * 2, 1, 1), postMaterial);
  beam.position.copy(startPoint).setY(9);
  beam.rotation.y = -Math.atan2(startTangent.x, startTangent.z) + Math.PI / 2;
  gantryGroup.add(beam);
  const signTexture = buildNeonSignTexture('MONSOON RUSH', '#00e5ff');
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.5),
    new THREE.MeshBasicMaterial({ map: signTexture, transparent: true })
  );
  sign.position.copy(startPoint).setY(7.2);
  sign.rotation.y = -Math.atan2(startTangent.x, startTangent.z);
  gantryGroup.add(sign);
  scene.add(gantryGroup);

  // Boost pads: glowing cyan strips on the long start straight and the top straight.
  const boostPads = [];
  const boostMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffd5, transparent: true, opacity: 0.9 });
  for (const s of [length * 0.06, length * 0.55]) {
    const p = curve.getPointAt(s / length);
    const tangent = curve.getTangentAt(s / length).normalize();
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 1.5, 5), boostMaterial);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = -Math.atan2(tangent.x, tangent.z);
    pad.position.copy(p).setY(0.08);
    scene.add(pad);
    boostPads.push({ s, halfLength: 3 });
  }

  // Tunnel over the top straight (z ~ 150), with neon strips inside.
  const tunnel = new THREE.Group();
  const tunnelMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1d2e, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(100, 0.8, 22), tunnelMaterial);
  roof.position.set(0, 8, 150);
  tunnel.add(roof);
  for (const zSide of [139, 161]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(100, 8, 0.8), tunnelMaterial);
    wall.position.set(0, 4, zSide);
    tunnel.add(wall);
  }
  const tunnelNeon = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
  for (const zSide of [140.2, 159.8]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(98, 0.4, 0.2), tunnelNeon);
    strip.position.set(0, 6.5, zSide);
    tunnel.add(strip);
  }
  const tunnelSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4),
    new THREE.MeshBasicMaterial({ map: buildNeonSignTexture('TUNNEL', '#ff6b00'), transparent: true })
  );
  tunnelSign.position.set(50, 7, 138.6);
  tunnelSign.rotation.y = Math.PI;
  tunnel.add(tunnelSign);
  scene.add(tunnel);

  // Night city: towers with lit windows ringing the circuit.
  const towerTextures = [buildWindowTexture(12345), buildWindowTexture(777), buildWindowTexture(4242)];
  const towerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.2 });
  const towerPositions = [
    [210, -60, 46, 90], [200, 90, 40, 70], [120, 200, 50, 110], [-40, 210, 60, 130],
    [-180, 160, 44, 80], [-220, -20, 52, 100], [-200, -150, 40, 70], [-60, -190, 55, 95],
    [80, -190, 48, 85], [230, 10, 42, 75], [60, 60, 34, 60], [-70, 60, 30, 55],
  ];
  towerPositions.forEach(([x, z, w, h], i) => {
    const material = towerMaterial.clone();
    material.map = towerTextures[i % towerTextures.length];
    material.emissive = new THREE.Color(0xffffff);
    material.emissiveMap = towerTextures[i % towerTextures.length];
    material.emissiveIntensity = 0.9;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), material);
    tower.position.set(x, h / 2, z);
    scene.add(tower);
  });

  // Floating neon billboards around the ring.
  const billboards = [
    { text: 'NEON', color: '#ff2d95', x: 150, z: -160, y: 26 },
    { text: 'RUSH', color: '#ffe600', x: -170, z: 120, y: 30 },
    { text: '24H', color: '#00e5ff', x: -40, z: -185, y: 24 },
    { text: 'DRIFT', color: '#22ff66', x: 210, z: 40, y: 22 },
  ];
  for (const b of billboards) {
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4.5),
      new THREE.MeshBasicMaterial({ map: buildNeonSignTexture(b.text, b.color), transparent: true, side: THREE.DoubleSide })
    );
    board.position.set(b.x, b.y, b.z);
    board.rotation.y = Math.atan2(-b.x, -b.z);
    scene.add(board);
  }

  // Street lamps along the circuit.
  const lampPoleMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2f42, roughness: 0.5, metalness: 0.8 });
  const lampGlowMaterial = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  for (let i = 0; i < 40; i++) {
    const t = i / 40;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const base = p.clone().addScaledVector(normal, side * (ROAD_HALF_WIDTH + 3));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), lampPoleMaterial);
    pole.position.set(base.x, 3.5, base.z);
    scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 2.4), lampPoleMaterial);
    arm.position.set(base.x - normal.x * side * 1.1, 7, base.z - normal.z * side * 1.1);
    scene.add(arm);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), lampGlowMaterial);
    glow.position.set(base.x - normal.x * side * 2.2, 6.9, base.z - normal.z * side * 2.2);
    scene.add(glow);
    const light = new THREE.PointLight(0xffd9a0, 18, 30, 1.8);
    light.position.copy(glow.position);
    scene.add(light);
  }

  // Ground plane beyond the track.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({ color: 0x07080f, roughness: 0.35, metalness: 0.4 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  scene.add(ground);

  // Minimap polyline (sampled centreline, x/z).
  const minimapPoints = [];
  for (let i = 0; i <= 120; i++) {
    const p = curve.getPointAt(i / 120);
    minimapPoints.push({ x: p.x, z: p.z });
  }

  return {
    curve,
    length,
    roadHalfWidth: ROAD_HALF_WIDTH,
    boostPads,
    minimapPoints,
    pointAt(s) {
      const t = ((s % length) + length) % length / length;
      return curve.getPointAt(t);
    },
    tangentAt(s) {
      const t = ((s % length) + length) % length / length;
      return curve.getTangentAt(t).normalize();
    },
    normalAt(s) {
      const tangent = this.tangentAt(s);
      return new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
    },
  };
}
