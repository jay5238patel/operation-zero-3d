import * as THREE from 'three';
import {
  addAwning,
  addBox,
  addCyl,
  makeBillboardLabel,
  makeZoneMarker,
  type Disposable,
  type ZoneHandle,
} from './StationPrimitives';

export type { Disposable, ZoneHandle };

export function buildWaterCamp(disposables: Disposable[]): { group: THREE.Group; zone: ZoneHandle } {
  const group = new THREE.Group();
  group.name = 'Station_WaterCamp';
  const zone = makeZoneMarker(2.6, 0x38b6ff, disposables);
  group.add(zone.group);

  addBox(group, [1.9, 0.72, 0.85], [0, 0.36, 0], 0x5c666d, 'WaterCampBench', disposables, 0.82);
  addCyl(group, 0.32, 0.34, 0.88, [-1.35, 0.44, 0], 0x1d70b8, disposables, 0.42);
  addCyl(group, 0.26, 0.28, 0.56, [-0.5, 0.99, 0], 0x5d4b37, disposables, 0.72);
  addCyl(group, 0.2, 0.22, 0.18, [0.35, 0.81, 0], 0x2b3136, disposables, 0.4);
  addCyl(group, 0.17, 0.15, 0.26, [0.35, 1.03, 0], 0xb8c0c8, disposables, 0.3);

  const label = makeBillboardLabel('WATER CAMP', 'Purify & Boil', '#53c5e6', disposables);
  label.position.set(0, 2.55, 0);
  group.add(label);
  return { group, zone };
}

export function buildPickupPad(disposables: Disposable[]): {
  group: THREE.Group;
  zone: ZoneHandle;
  topCrate: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = 'Station_OddJobPickup';
  const zone = makeZoneMarker(2.2, 0xf5b942, disposables);
  group.add(zone.group);

  addBox(group, [0.82, 0.62, 0.82], [1.15, 0.31, 0], 0xb87636, 'OddJobCrateStack', disposables, 0.8);
  const topCrate = addBox(group, [0.72, 0.55, 0.72], [1.15, 0.895, 0], 0xd49246, 'OddJobTopCrate', disposables, 0.78);

  const label = makeBillboardLabel('ODD-JOB YARD', 'Pick Crate (+₹50)', '#f5b942', disposables);
  label.position.set(0, 2.55, 0);
  group.add(label);
  return { group, zone, topCrate };
}

export function buildDropPad(disposables: Disposable[]): { group: THREE.Group; zone: ZoneHandle } {
  const group = new THREE.Group();
  group.name = 'Station_OddJobDrop';
  const zone = makeZoneMarker(2.2, 0x38d39f, disposables);
  group.add(zone.group);

  addBox(group, [1.2, 0.14, 1.2], [0, 0.07, -1.35], 0x3a4952, 'DropPallet', disposables, 0.85);
  const label = makeBillboardLabel('DROP ZONE', 'Deliver Crate', '#38d39f', disposables);
  label.position.set(0, 2.35, 0);
  group.add(label);
  return { group, zone };
}

export function buildRationStall(disposables: Disposable[]): { group: THREE.Group; zone: ZoneHandle } {
  const group = new THREE.Group();
  group.name = 'Station_RationStall';
  const zone = makeZoneMarker(2.3, 0xff9f43, disposables);
  group.add(zone.group);

  addBox(group, [2.7, 0.92, 0.85], [0, 0.46, 0], 0x7c5332, 'RationCounter', disposables, 0.84);
  addCyl(group, 0.05, 0.05, 2.35, [-1.25, 1.17, -0.35], 0x454f56, disposables);
  addCyl(group, 0.05, 0.05, 2.35, [1.25, 1.17, -0.35], 0x454f56, disposables);
  addAwning(group, 3.1, 1.85, 2.28, 0xd46a2e, disposables, 0.16);
  addCyl(group, 0.14, 0.16, 0.34, [-0.65, 1.09, 0], 0x53c5e6, disposables, 0.35);
  addCyl(group, 0.24, 0.22, 0.12, [0.45, 0.98, 0], 0xd9b372, disposables, 0.6);

  const label = makeBillboardLabel('RATION STALL', 'Water ₹20 · Meal ₹40', '#ff9f43', disposables);
  label.position.set(0, 3.15, 0);
  group.add(label);
  return { group, zone };
}

export function buildShelterCot(disposables: Disposable[]): { group: THREE.Group; zone: ZoneHandle } {
  const group = new THREE.Group();
  group.name = 'Station_ShelterCot';
  const zone = makeZoneMarker(2.6, 0x9b87f5, disposables);
  group.add(zone.group);

  addBox(group, [1.05, 0.42, 2.05], [0, 0.21, 0], 0x586274, 'ShelterCot', disposables, 0.88);
  addCyl(group, 0.045, 0.045, 2.15, [-1.05, 1.07, -1.0], 0x404952, disposables);
  addCyl(group, 0.045, 0.045, 2.15, [1.05, 1.07, -1.0], 0x404952, disposables);
  addCyl(group, 0.045, 0.045, 2.15, [-1.05, 1.07, 1.0], 0x404952, disposables);
  addCyl(group, 0.045, 0.045, 2.15, [1.05, 1.07, 1.0], 0x404952, disposables);
  addAwning(group, 2.6, 2.6, 2.12, 0x4c5878, disposables, 0.06);

  const label = makeBillboardLabel('SAFE SHELTER', 'Rest & Recover', '#a799f7', disposables);
  label.position.set(0, 2.95, 0);
  group.add(label);
  return { group, zone };
}

export function buildCarriedCrate(disposables: Disposable[]): THREE.Mesh {
  const geo = new THREE.BoxGeometry(0.56, 0.46, 0.56);
  const mat = new THREE.MeshLambertMaterial({ color: 0xd49246 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CarriedOddJobCrate';
  mesh.visible = false;
  disposables.push(geo, mat);
  return mesh;
}

/** Returns solid circle colliders for the cylindrical water barrel, ration posts, and shelter canopy posts. */
export function getSurvivalPostColliders(): Array<{ x: number; z: number; radius: number; maxY: number }> {
  return [
    { x: -13.35, z: -2.0, radius: 0.34, maxY: 1.0 },
    { x: -1.25, z: -12.35, radius: 0.14, maxY: 2.5 },
    { x: 1.25, z: -12.35, radius: 0.14, maxY: 2.5 },
    { x: -13.05, z: 11.0, radius: 0.12, maxY: 2.3 },
    { x: -10.95, z: 11.0, radius: 0.12, maxY: 2.3 },
    { x: -13.05, z: 13.0, radius: 0.12, maxY: 2.3 },
    { x: -10.95, z: 13.0, radius: 0.12, maxY: 2.3 },
  ];
}
