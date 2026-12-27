import * as THREE from 'three';
import type { Disposable } from './TownSignHelper';

export interface FurnitureCtx {
  colliderGroup: THREE.Group;
  visualGroup: THREE.Group;
  disposables: Disposable[];
}

function addSolidBox(
  ctx: FurnitureCtx,
  name: string,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  ctx.colliderGroup.add(mesh);
  ctx.disposables.push(geo, mat);
  return mesh;
}

function addDecorBox(
  ctx: FurnitureCtx,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  ctx.visualGroup.add(mesh);
  ctx.disposables.push(geo, mat);
  return mesh;
}

/** Builds lightweight interior furniture for Residential Safe House #1 centered at (hx, 0, hz). */
export function buildSafeHouseFurniture(ctx: FurnitureCtx, hx: number, hz: number): void {
  // Warm wooden interior floor & subtle center rug
  const floorGeo = new THREE.PlaneGeometry(6.2, 6.0);
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x8f6b47, polygonOffset: true, polygonOffsetFactor: -2 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(hx, 0.056, hz);
  floor.receiveShadow = true;
  ctx.visualGroup.add(floor);

  const rugGeo = new THREE.PlaneGeometry(2.6, 2.2);
  const rugMat = new THREE.MeshLambertMaterial({ color: 0x6b3e3a, polygonOffset: true, polygonOffsetFactor: -3 });
  const rug = new THREE.Mesh(rugGeo, rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(hx + 0.5, 0.062, hz);
  ctx.visualGroup.add(rug);
  ctx.disposables.push(floorGeo, floorMat, rugGeo, rugMat);

  // Soft interior ceiling panel (no expensive PointLight needed)
  const lightGeo = new THREE.PlaneGeometry(1.1, 0.45);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const lightPanel = new THREE.Mesh(lightGeo, lightMat);
  lightPanel.rotation.x = Math.PI / 2;
  lightPanel.position.set(hx, 4.14, hz);
  ctx.visualGroup.add(lightPanel);
  ctx.disposables.push(lightGeo, lightMat);

  // Bed (solid collider) in South-West corner
  addSolidBox(ctx, 'SafeHouseBed', 2.1, 0.42, 1.3, hx - 1.85, 0.21, hz + 1.85, 0x5c3e26);
  addDecorBox(ctx, 1.98, 0.18, 1.18, hx - 1.85, 0.51, hz + 1.85, 0xe7ecf0); // mattress
  addDecorBox(ctx, 1.35, 0.12, 1.2, hx - 1.52, 0.62, hz + 1.85, 0x3b6378); // folded blanket
  addDecorBox(ctx, 0.45, 0.12, 0.72, hx - 2.55, 0.64, hz + 1.85, 0xf5f5f2); // pillow

  // Table (solid collider) in North-West corner + small lamp/laptop
  addSolidBox(ctx, 'SafeHouseTable', 1.3, 0.76, 0.9, hx - 2.0, 0.38, hz - 1.8, 0x6e4f34);
  addDecorBox(ctx, 0.36, 0.04, 0.28, hx - 2.05, 0.78, hz - 1.82, 0x262e36); // laptop base
  addDecorBox(ctx, 0.36, 0.24, 0.03, hx - 2.05, 0.9, hz - 1.95, 0x4ca8cf); // screen
  addDecorBox(ctx, 0.16, 0.28, 0.16, hx - 1.6, 0.9, hz - 1.65, 0xffd58a); // warm lamp

  // Chair tucked beside table
  addSolidBox(ctx, 'SafeHouseChair', 0.48, 0.46, 0.48, hx - 0.92, 0.23, hz - 1.8, 0x4d3a2c);
  addDecorBox(ctx, 0.07, 0.48, 0.48, hx - 0.71, 0.7, hz - 1.8, 0x4d3a2c);
}

/** Builds lightweight lobby furniture for the Office Complex centered at (ox, 0, oz). */
export function buildOfficeFurniture(ctx: FurnitureCtx, ox: number, oz: number): void {
  // Bright polished lobby floor
  const floorGeo = new THREE.PlaneGeometry(10.0, 17.4);
  const floorMat = new THREE.MeshLambertMaterial({ color: 0xc8d0d6, polygonOffset: true, polygonOffsetFactor: -2 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ox, 0.056, oz);
  floor.receiveShadow = true;
  ctx.visualGroup.add(floor);
  ctx.disposables.push(floorGeo, floorMat);

  // Overhead lobby fluorescent ceiling strips (cheap emissive panels)
  const stripGeo = new THREE.PlaneGeometry(2.6, 0.38);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  ctx.disposables.push(stripGeo, stripMat);
  for (const lz of [oz - 5.2, oz, oz + 5.2]) {
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(ox, 3.94, lz);
    ctx.visualGroup.add(strip);
  }

  // Reception desk facing West doorway
  addSolidBox(ctx, 'OfficeReceptionDesk', 1.25, 1.05, 4.0, ox - 0.9, 0.525, oz, 0x3b4d5c);
  addDecorBox(ctx, 1.32, 0.1, 4.08, ox - 0.9, 1.08, oz, 0xd8e0e6); // counter top
  addDecorBox(ctx, 0.06, 0.32, 0.54, ox - 0.72, 1.28, oz - 0.6, 0x262e36); // monitor
  addDecorBox(ctx, 0.04, 0.26, 0.46, ox - 0.75, 1.28, oz - 0.6, 0x62b4e8); // glow

  // Four work desks in North & South wings with chairs and monitors
  const deskZs = [oz - 6.8, oz - 4.4, oz + 4.4, oz + 6.8];
  for (let i = 0; i < deskZs.length; i += 1) {
    const dz = deskZs[i];
    addSolidBox(ctx, `OfficeDesk_${i}`, 2.1, 0.76, 0.95, ox + 2.3, 0.38, dz, 0x806a54);
    addDecorBox(ctx, 0.48, 0.3, 0.05, ox + 2.3, 0.93, dz - 0.26, 0x222a32);
    addDecorBox(ctx, 0.42, 0.24, 0.02, ox + 2.3, 0.93, dz - 0.23, 0x6ec6ff);
    addSolidBox(ctx, `OfficeChair_${i}`, 0.48, 0.45, 0.48, ox + 2.3, 0.225, dz + 0.85, 0x2a343d);
  }

  // Waiting bench along South-West lobby wall
  addSolidBox(ctx, 'OfficeWaitingBench', 0.7, 0.46, 2.8, ox - 4.2, 0.23, oz + 4.8, 0x4b5c6b);
}
