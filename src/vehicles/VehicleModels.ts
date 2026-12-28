import * as THREE from 'three';
import type { VehicleRig } from './VehicleTypes';

function addBox(
  parent: THREE.Object3D,
  disposables: Array<{ dispose: () => void }>,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  mat: THREE.Material,
  rx = 0, ry = 0, rz = 0,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  disposables.push(geo);
  return mesh;
}

function makeWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(tire, rim);
  disposables.push(tireGeo, rimGeo);
  return wheelGroup;
}

/** Builds a smooth low-poly Tactical Sedan (forward = -Z) using lightweight MeshLambertMaterial. */
export function buildSedanCar(): VehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'TacticalSedanCar';
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3b5868 });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x20272e });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x1b2d3b, transparent: true, opacity: 0.88 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x191d22 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xc2cbd2 });
  const plateMat = new THREE.MeshLambertMaterial({ color: 0xe6e8eb });
  const headlightMat = new THREE.MeshLambertMaterial({ color: 0xfff5d6, emissive: 0xffe49c, emissiveIntensity: 0.08 });
  const brakeLightMat = new THREE.MeshLambertMaterial({ color: 0x7c1f1f, emissive: 0xff2222, emissiveIntensity: 0.12 });
  const shadowGeo = new THREE.PlaneGeometry(2.2, 4.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a0e, transparent: true, opacity: 0.36, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  disposables.push(bodyMat, trimMat, glassMat, tireMat, rimMat, plateMat, headlightMat, brakeLightMat, shadowGeo, shadowMat);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.048;
  root.add(shadow);

  // Lower chassis, hood, trunk deck, bumpers
  addBox(leanPivot, disposables, 1.88, 0.56, 4.08, 0, 0.58, 0, bodyMat);
  addBox(leanPivot, disposables, 1.76, 0.14, 1.24, 0, 0.88, -1.25, bodyMat, 0.08);
  addBox(leanPivot, disposables, 1.74, 0.12, 0.78, 0, 0.87, 1.45, bodyMat, -0.05);
  addBox(leanPivot, disposables, 1.92, 0.24, 0.26, 0, 0.38, -2.02, trimMat);
  addBox(leanPivot, disposables, 1.92, 0.26, 0.28, 0, 0.4, 2.02, trimMat);
  addBox(leanPivot, disposables, 1.12, 0.16, 0.06, 0, 0.58, -2.06, trimMat); // grille
  addBox(leanPivot, disposables, 0.54, 0.13, 0.04, 0, 0.42, 2.16, plateMat); // rear plate

  // Sculpted cabin + roof + tinted windows
  addBox(leanPivot, disposables, 1.58, 0.52, 2.02, 0, 1.12, 0.12, glassMat);
  addBox(leanPivot, disposables, 1.52, 0.11, 1.64, 0, 1.41, 0.15, bodyMat);
  addBox(leanPivot, disposables, 1.48, 0.48, 0.1, 0, 1.1, -0.78, glassMat, 0.54);
  addBox(leanPivot, disposables, 1.46, 0.44, 0.1, 0, 1.1, 1.05, glassMat, -0.48);

  // Side mirrors + subtle roof rail accent
  addBox(leanPivot, disposables, 0.22, 0.12, 0.14, -0.96, 0.96, -0.58, trimMat);
  addBox(leanPivot, disposables, 0.22, 0.12, 0.14, 0.96, 0.96, -0.58, trimMat);

  // Headlights (front -Z) & Brake lights (rear +Z)
  addBox(leanPivot, disposables, 0.36, 0.15, 0.08, -0.64, 0.68, -2.04, headlightMat);
  addBox(leanPivot, disposables, 0.36, 0.15, 0.08, 0.64, 0.68, -2.04, headlightMat);
  addBox(leanPivot, disposables, 0.4, 0.14, 0.08, -0.64, 0.72, 2.04, brakeLightMat);
  addBox(leanPivot, disposables, 0.4, 0.14, 0.08, 0.64, 0.72, 2.04, brakeLightMat);

  // 4 Wheels (front pair steers inside pivots)
  const frontSteerPivots: THREE.Object3D[] = [];
  const spinWheels: THREE.Object3D[] = [];
  const coords: ReadonlyArray<[number, number, boolean]> = [
    [-0.9, -1.28, true], [0.9, -1.28, true],
    [-0.9, 1.28, false], [0.9, 1.28, false],
  ];
  for (let i = 0; i < coords.length; i += 1) {
    const [wx, wz, isFront] = coords[i];
    const wheel = makeWheel(0.36, 0.26, tireMat, rimMat, disposables);
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, 0.36, wz);
      steerPivot.add(wheel);
      root.add(steerPivot);
      frontSteerPivots.push(steerPivot);
    } else {
      wheel.position.set(wx, 0.36, wz);
      root.add(wheel);
    }
    spinWheels.push(wheel);
  }

  return { root, leanPivot, frontSteerPivots, spinWheels, headlightMat, brakeLightMat, disposables };
}

/** Builds a sleek low-poly Street Motorbike (forward = -Z) with banking lean pivot and steering fork. */
export function buildStreetBike(): VehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'StreetMotorbike';
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const frameMat = new THREE.MeshLambertMaterial({ color: 0xc23c36 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e242a });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xbac4cc });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x181c20 });
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x2a2d32 });
  const headlightMat = new THREE.MeshLambertMaterial({ color: 0xfff5d6, emissive: 0xffe49c, emissiveIntensity: 0.08 });
  const brakeLightMat = new THREE.MeshLambertMaterial({ color: 0x7c1f1f, emissive: 0xff2222, emissiveIntensity: 0.12 });
  const shadowGeo = new THREE.PlaneGeometry(0.95, 2.25);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a0e, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  disposables.push(frameMat, darkMat, chromeMat, tireMat, seatMat, headlightMat, brakeLightMat, shadowGeo, shadowMat);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.048;
  root.add(shadow);

  // Engine core, sculpted tank, seat, tail fairing, exhaust
  addBox(leanPivot, disposables, 0.28, 0.36, 0.66, 0, 0.52, -0.02, darkMat);
  addBox(leanPivot, disposables, 0.34, 0.24, 0.52, 0, 0.82, -0.18, frameMat, 0.16);
  addBox(leanPivot, disposables, 0.26, 0.11, 0.54, 0, 0.78, 0.32, seatMat);
  addBox(leanPivot, disposables, 0.22, 0.14, 0.42, 0, 0.86, 0.74, frameMat, -0.22);
  addBox(leanPivot, disposables, 0.08, 0.09, 0.64, 0.19, 0.4, 0.48, chromeMat, -0.1);
  addBox(leanPivot, disposables, 0.14, 0.1, 0.08, 0, 0.84, 0.96, brakeLightMat);

  // Steering fork + handlebars + front headlamp + front wheel
  const forkPivot = new THREE.Group();
  forkPivot.position.set(0, 0.34, -0.68);
  addBox(forkPivot, disposables, 0.05, 0.64, 0.05, -0.11, 0.3, 0.11, chromeMat, 0.32);
  addBox(forkPivot, disposables, 0.05, 0.64, 0.05, 0.11, 0.3, 0.11, chromeMat, 0.32);
  addBox(forkPivot, disposables, 0.72, 0.05, 0.05, 0, 0.66, 0.22, darkMat);
  addBox(forkPivot, disposables, 0.16, 0.12, 0.12, 0, 0.56, 0.05, headlightMat);
  const frontWheel = makeWheel(0.34, 0.14, tireMat, chromeMat, disposables);
  forkPivot.add(frontWheel);
  leanPivot.add(forkPivot);

  // Rear wheel
  const rearWheel = makeWheel(0.34, 0.2, tireMat, chromeMat, disposables);
  rearWheel.position.set(0, 0.34, 0.68);
  leanPivot.add(rearWheel);

  return {
    root,
    leanPivot,
    frontSteerPivots: [forkPivot],
    spinWheels: [frontWheel, rearWheel],
    headlightMat,
    brakeLightMat,
    disposables,
  };
}
