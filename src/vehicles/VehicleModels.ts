import * as THREE from 'three';
import { buildBikeLightBeams, buildCarLightBeams } from './VehicleLightBeams';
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

  const bodyMat = new THREE.MeshPhongMaterial({ color: 0x4d7388, specular: 0x9ab8cb, shininess: 62 });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x20272e });
  const chromeTrimMat = new THREE.MeshLambertMaterial({ color: 0x9eb0be, emissive: 0x1d262e, emissiveIntensity: 0.22 });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x8bc2e6, emissive: 0x163248, emissiveIntensity: 0.24, specular: 0xcceaff, shininess: 110, transparent: true, opacity: 0.44, depthWrite: false });
  const interiorMat = new THREE.MeshLambertMaterial({ color: 0x22262b });
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x2c3239 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x191d22 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xc8d2da });
  const plateMat = new THREE.MeshBasicMaterial({ color: 0xedeff2 });
  const headlightMat = new THREE.MeshLambertMaterial({ color: 0xfff8dc, emissive: 0xffe8a3, emissiveIntensity: 0.35 });
  const brakeLightMat = new THREE.MeshLambertMaterial({ color: 0xe62e2e, emissive: 0xff2222, emissiveIntensity: 0.9 });
  const shadowGeo = new THREE.PlaneGeometry(2.2, 4.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a0e, transparent: true, opacity: 0.36, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  disposables.push(bodyMat, trimMat, chromeTrimMat, glassMat, interiorMat, seatMat, tireMat, rimMat, plateMat, headlightMat, brakeLightMat, shadowGeo, shadowMat);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.048;
  root.add(shadow);

  // Lower chassis, hood, trunk deck, bumpers & bright trim accents
  addBox(leanPivot, disposables, 1.88, 0.56, 4.08, 0, 0.58, 0, bodyMat);
  addBox(leanPivot, disposables, 1.76, 0.14, 1.24, 0, 0.88, -1.25, bodyMat, 0.08);
  addBox(leanPivot, disposables, 1.74, 0.12, 0.78, 0, 0.87, 1.45, bodyMat, -0.05);
  addBox(leanPivot, disposables, 1.92, 0.24, 0.26, 0, 0.38, -2.02, trimMat);
  addBox(leanPivot, disposables, 1.92, 0.26, 0.28, 0, 0.4, 2.02, trimMat);
  addBox(leanPivot, disposables, 1.18, 0.18, 0.06, 0, 0.58, -2.055, chromeTrimMat); // grille frame
  addBox(leanPivot, disposables, 1.04, 0.12, 0.07, 0, 0.58, -2.065, trimMat); // grille mesh
  addBox(leanPivot, disposables, 1.92, 0.04, 3.92, 0, 0.53, 0, chromeTrimMat); // crisp side belt trim
  addBox(leanPivot, disposables, 0.56, 0.14, 0.04, 0, 0.42, 2.165, plateMat); // bright rear plate

  // Interior dashboard, low-back seats (so driver head/shoulders show clearly) & steering wheel
  addBox(leanPivot, disposables, 1.46, 0.2, 0.32, 0, 0.86, -0.62, interiorMat);
  addBox(leanPivot, disposables, 0.46, 0.26, 0.1, -0.36, 0.94, 0.24, seatMat);
  addBox(leanPivot, disposables, 0.46, 0.26, 0.1, 0.36, 0.94, 0.24, seatMat);
  const wheelGeo = new THREE.TorusGeometry(0.16, 0.024, 6, 12);
  const wheel = new THREE.Mesh(wheelGeo, trimMat);
  wheel.position.set(-0.36, 1.0, -0.44);
  wheel.rotation.x = 0.45;
  leanPivot.add(wheel);
  disposables.push(wheelGeo);

  // Open-interior cabin glass (front/rear/sides), raised roof & silver A/B/C pillars
  addBox(leanPivot, disposables, 1.56, 0.1, 1.72, 0, 1.5, 0.14, bodyMat);
  addBox(leanPivot, disposables, 1.52, 0.58, 0.05, 0, 1.15, -0.82, glassMat, 0.48);
  addBox(leanPivot, disposables, 1.48, 0.54, 0.05, 0, 1.15, 1.1, glassMat, -0.44);
  addBox(leanPivot, disposables, 0.05, 0.58, 1.72, -0.76, 1.15, 0.14, glassMat);
  addBox(leanPivot, disposables, 0.05, 0.58, 1.72, 0.76, 1.15, 0.14, glassMat);
  addBox(leanPivot, disposables, 0.07, 0.62, 0.09, -0.76, 1.16, -0.79, chromeTrimMat, 0.48);
  addBox(leanPivot, disposables, 0.07, 0.62, 0.09, 0.76, 1.16, -0.79, chromeTrimMat, 0.48);
  addBox(leanPivot, disposables, 0.06, 0.6, 0.07, -0.76, 1.17, 0.2, trimMat);
  addBox(leanPivot, disposables, 0.06, 0.6, 0.07, 0.76, 1.17, 0.2, trimMat);
  addBox(leanPivot, disposables, 0.07, 0.58, 0.09, -0.75, 1.16, 1.07, chromeTrimMat, -0.44);
  addBox(leanPivot, disposables, 0.07, 0.58, 0.09, 0.75, 1.16, 1.07, chromeTrimMat, -0.44);
  addBox(leanPivot, disposables, 0.06, 0.04, 1.66, -0.68, 1.56, 0.14, chromeTrimMat); // roof rail L
  addBox(leanPivot, disposables, 0.06, 0.04, 1.66, 0.68, 1.56, 0.14, chromeTrimMat); // roof rail R

  // Side mirrors
  addBox(leanPivot, disposables, 0.22, 0.12, 0.14, -0.96, 0.96, -0.58, trimMat);
  addBox(leanPivot, disposables, 0.22, 0.12, 0.14, 0.96, 0.96, -0.58, trimMat);

  // Headlights (front -Z) & Bright glowing Tail Lights + connecting light bar (rear +Z)
  addBox(leanPivot, disposables, 0.42, 0.16, 0.09, -0.62, 0.68, -2.04, headlightMat);
  addBox(leanPivot, disposables, 0.42, 0.16, 0.09, 0.62, 0.68, -2.04, headlightMat);
  addBox(leanPivot, disposables, 0.48, 0.18, 0.1, -0.62, 0.73, 2.045, brakeLightMat);
  addBox(leanPivot, disposables, 0.48, 0.18, 0.1, 0.62, 0.73, 2.045, brakeLightMat);
  addBox(leanPivot, disposables, 1.1, 0.07, 0.08, 0, 0.73, 2.05, brakeLightMat);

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

  const headlightBeams = buildCarLightBeams(leanPivot, disposables);
  return { root, leanPivot, frontSteerPivots, spinWheels, headlightMat, brakeLightMat, headlightBeams, disposables };
}

/** Builds a sleek low-poly Street Motorbike (forward = -Z) with banking lean pivot and steering fork. */
export function buildStreetBike(): VehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'StreetMotorbike';
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const frameMat = new THREE.MeshLambertMaterial({ color: 0xc23c36 });
  const tankMat = new THREE.MeshPhongMaterial({ color: 0xc23c36, specular: 0xffd0c9, shininess: 78 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e242a });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xbac4cc });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x181c20 });
  const seatMat = new THREE.MeshLambertMaterial({ color: 0x2a2d32 });
  const headlightMat = new THREE.MeshLambertMaterial({ color: 0xfff5d6, emissive: 0xffe49c, emissiveIntensity: 0.04 });
  const brakeLightMat = new THREE.MeshLambertMaterial({ color: 0x7c1f1f, emissive: 0xff2222, emissiveIntensity: 0.12 });
  const shadowGeo = new THREE.PlaneGeometry(0.95, 2.25);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a0e, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  disposables.push(frameMat, tankMat, darkMat, chromeMat, tireMat, seatMat, headlightMat, brakeLightMat, shadowGeo, shadowMat);

  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.048;
  root.add(shadow);

  // Engine core, sculpted glossy tank, seat, tail fairing, exhaust
  addBox(leanPivot, disposables, 0.28, 0.36, 0.66, 0, 0.52, -0.02, darkMat);
  addBox(leanPivot, disposables, 0.34, 0.24, 0.52, 0, 0.82, -0.18, tankMat, 0.16);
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

  const headlightBeams = buildBikeLightBeams(leanPivot, disposables);
  return {
    root,
    leanPivot,
    frontSteerPivots: [forkPivot],
    spinWheels: [frontWheel, rearWheel],
    headlightMat,
    brakeLightMat,
    headlightBeams,
    disposables,
  };
}
