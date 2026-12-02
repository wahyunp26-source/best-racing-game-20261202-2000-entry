// playerCar: builds the player's neon street racer from boxes, cylinders and
// emissive trim — a low, wide silhouette with a big wing and underglow.
import * as THREE from 'three';

export function buildCarMesh({ bodyColor, cabinColor, spoiler = true, underglowColor = 0x00e5ff, scale = 1 }) {
  const car = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: bodyColor, roughness: 0.35, metalness: 0.55,
    emissive: bodyColor, emissiveIntensity: 0.35,
  });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.4, metalness: 0.6 });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: cabinColor, roughness: 0.08, metalness: 0.9, emissive: cabinColor, emissiveIntensity: 0.15,
  });

  // Main body: low and wide.
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 4.4), bodyMaterial);
  body.position.y = 0.55;
  body.castShadow = true;
  car.add(body);

  // Nose wedge.
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.0), bodyMaterial);
  nose.position.set(0, 0.45, 2.4);
  car.add(nose);

  // Cabin: raked glass canopy.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.0), glassMaterial);
  cabin.position.set(0, 1.05, -0.3);
  cabin.castShadow = true;
  car.add(cabin);

  // Roof stripe.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  stripe.position.set(0, 1.32, -0.3);
  car.add(stripe);

  // Rear wing.
  if (spoiler) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.55), darkMaterial);
    wing.position.set(0, 1.15, -2.1);
    car.add(wing);
    for (const x of [-0.85, 0.85]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.3), darkMaterial);
      strut.position.set(x, 0.9, -2.1);
      car.add(strut);
    }
  }

  // Wheels: dark cylinders with glowing rims.
  const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14);
  wheelGeometry.rotateZ(Math.PI / 2);
  const rimGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 10);
  rimGeometry.rotateZ(Math.PI / 2);
  const rimMaterial = new THREE.MeshBasicMaterial({ color: underglowColor });
  const wheels = [];
  for (const [x, z] of [[-1.0, 1.45], [1.0, 1.45], [-1.0, -1.45], [1.0, -1.45]]) {
    const wheel = new THREE.Mesh(wheelGeometry, darkMaterial);
    wheel.position.set(x, 0.38, z);
    wheel.castShadow = true;
    car.add(wheel);
    const rim = new THREE.Mesh(rimGeometry, rimMaterial);
    rim.position.copy(wheel.position);
    car.add(rim);
    wheels.push(wheel);
  }

  // Headlights: two bright beams.
  const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff6c9 });
  for (const x of [-0.65, 0.65]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.06), headlightMaterial);
    lamp.position.set(x, 0.6, 2.92);
    car.add(lamp);
  }
  const headlight = new THREE.SpotLight(0xfff2b0, 60, 45, 0.5, 0.5, 1.2);
  headlight.position.set(0, 0.8, 2.8);
  headlight.target.position.set(0, 0, 20);
  car.add(headlight);
  car.add(headlight.target);

  // Taillights: full-width neon bar.
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.14, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff2244 })
  );
  tail.position.set(0, 0.72, -2.22);
  car.add(tail);

  // Underglow: a soft neon disc under the car.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.4),
    new THREE.MeshBasicMaterial({ color: underglowColor, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  car.add(glow);

  car.scale.setScalar(scale);
  car.userData.wheels = wheels;
  return car;
}

export function buildPlayerCar() {
  return buildCarMesh({
    bodyColor: 0x00e5ff, cabinColor: 0x0a2a33, spoiler: true, underglowColor: 0x00e5ff,
  });
}
