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

/** Top surface height for solid interior floor slabs (cleanly clears exterior pads at y=0.026). */
export const INTERIOR_FLOOR_Y = 0.09;

function addFloorSlab(
  ctx: FurnitureCtx,
  w: number,
  d: number,
  x: number,
  z: number,
  color: number,
): void {
  const geo = new THREE.BoxGeometry(w, INTERIOR_FLOOR_Y, d);
  const mat = new THREE.MeshLambertMaterial({ color });
  const slab = new THREE.Mesh(geo, mat);
  slab.position.set(x, INTERIOR_FLOOR_Y * 0.5, z);
  slab.receiveShadow = true;
  ctx.visualGroup.add(slab);
  ctx.disposables.push(geo, mat);
}

function addThreshold(
  ctx: FurnitureCtx,
  w: number,
  d: number,
  x: number,
  z: number,
  color: number,
): void {
  const h = INTERIOR_FLOOR_Y + 0.004;
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshLambertMaterial({ color });
  const strip = new THREE.Mesh(geo, mat);
  strip.position.set(x, h * 0.5, z);
  strip.receiveShadow = true;
  ctx.visualGroup.add(strip);
  ctx.disposables.push(geo, mat);
}

function addVisualPanel(
  ctx: FurnitureCtx,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  ctx.visualGroup.add(mesh);
  ctx.disposables.push(geo);
}

/** Builds lightweight interior furniture for Residential Safe House #1 centered at (hx, 0, hz). */
export function buildSafeHouseFurniture(ctx: FurnitureCtx, hx: number, hz: number): void {
  const fy = INTERIOR_FLOOR_Y;
  // Solid wooden floor slab (bottom y=0, top y=0.09) + door threshold + rug (top y=0.13)
  addFloorSlab(ctx, 6.32, 6.12, hx, hz, 0x8f6b47);
  addThreshold(ctx, 0.34, 1.66, hx + 3.16, hz, 0x6e543b);
  addDecorBox(ctx, 2.6, 0.04, 2.2, hx + 0.5, fy + 0.02, hz, 0x6b3e3a);

  // Soft interior ceiling panel (below ceiling bottom y=4.15)
  const lightGeo = new THREE.PlaneGeometry(1.1, 0.45);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const lightPanel = new THREE.Mesh(lightGeo, lightMat);
  lightPanel.rotation.x = Math.PI / 2;
  lightPanel.position.set(hx, 4.13, hz);
  ctx.visualGroup.add(lightPanel);
  ctx.disposables.push(lightGeo, lightMat);

  // Bed (solid collider) in South-West corner resting cleanly on y=0.09
  addSolidBox(ctx, 'SafeHouseBed', 2.1, 0.42, 1.3, hx - 1.85, fy + 0.21, hz + 1.85, 0x5c3e26);
  addDecorBox(ctx, 1.98, 0.18, 1.18, hx - 1.85, fy + 0.51, hz + 1.85, 0xe7ecf0);
  addDecorBox(ctx, 1.35, 0.12, 1.2, hx - 1.52, fy + 0.62, hz + 1.85, 0x3b6378);
  addDecorBox(ctx, 0.45, 0.12, 0.72, hx - 2.55, fy + 0.64, hz + 1.85, 0xf5f5f2);

  // Table (solid collider) in North-West corner + small lamp/laptop
  addSolidBox(ctx, 'SafeHouseTable', 1.3, 0.76, 0.9, hx - 2.0, fy + 0.38, hz - 1.8, 0x6e4f34);
  addDecorBox(ctx, 0.36, 0.04, 0.28, hx - 2.05, fy + 0.78, hz - 1.82, 0x262e36);
  addDecorBox(ctx, 0.36, 0.24, 0.03, hx - 2.05, fy + 0.9, hz - 1.95, 0x4ca8cf);
  addDecorBox(ctx, 0.16, 0.28, 0.16, hx - 1.6, fy + 0.9, hz - 1.65, 0xffd58a);

  // Chair tucked beside table
  addSolidBox(ctx, 'SafeHouseChair', 0.48, 0.46, 0.48, hx - 0.92, fy + 0.23, hz - 1.8, 0x4d3a2c);
  addDecorBox(ctx, 0.07, 0.48, 0.48, hx - 0.71, fy + 0.7, hz - 1.8, 0x4d3a2c);
}

/** Builds bright modern office interior walls, ceiling, lighting, and furniture centered at (ox, 0, oz). */
export function buildOfficeFurniture(ctx: FurnitureCtx, ox: number, oz: number): THREE.PointLight {
  const fy = INTERIOR_FLOOR_Y;
  // Solid polished lobby floor slab (bottom y=0, top y=0.09) + doorway threshold + entry runner (top y=0.13)
  addFloorSlab(ctx, 10.18, 17.68, ox, oz, 0xd4dbe0);
  addThreshold(ctx, 0.38, 2.04, ox - 5.09, oz, 0x8e99a2);
  addDecorBox(ctx, 2.5, 0.04, 2.0, ox - 3.35, fy + 0.02, oz, 0x4b6478);

  // Bright warm-white interior wall linings inset cleanly off dark exterior glass facade
  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0xe8edf1, emissive: 0x3b444c, emissiveIntensity: 0.45 });
  const baseTrimMat = new THREE.MeshLambertMaterial({ color: 0x60707e });
  ctx.disposables.push(innerWallMat, baseTrimMat);

  const wh = 4.0 - fy;
  const wy = fy + wh * 0.5;
  addVisualPanel(ctx, 0.04, wh, 17.32, ox + 4.91, wy, oz, innerWallMat); // East back wall
  addVisualPanel(ctx, 9.82, wh, 0.04, ox, wy, oz - 8.66, innerWallMat); // North wall
  addVisualPanel(ctx, 9.82, wh, 0.04, ox, wy, oz + 8.66, innerWallMat); // South wall
  addVisualPanel(ctx, 0.04, wh, 7.68, ox - 4.91, wy, oz - 4.84, innerWallMat); // West-N wall
  addVisualPanel(ctx, 0.04, wh, 7.68, ox - 4.91, wy, oz + 4.84, innerWallMat); // West-S wall
  addVisualPanel(ctx, 0.04, 1.35, 2.0, ox - 4.91, 3.325, oz, innerWallMat); // Inner lintel

  // Subtle baseboard trim along inner perimeter
  addVisualPanel(ctx, 0.06, 0.14, 17.32, ox + 4.9, fy + 0.07, oz, baseTrimMat);
  addVisualPanel(ctx, 9.8, 0.14, 0.06, ox, fy + 0.07, oz - 8.65, baseTrimMat);
  addVisualPanel(ctx, 9.8, 0.14, 0.06, ox, fy + 0.07, oz + 8.65, baseTrimMat);

  // Ground Floor ceiling slabs leave EXACT stairwell cutout open (x:31.59..33.55, z:7.55..13.10)
  // Top face / bottom lining at y=3.38 (Office2F slab underside)
  const stripGeo = new THREE.PlaneGeometry(2.6, 0.38);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff });
  ctx.disposables.push(stripGeo, stripMat);
  for (const lz of [oz - 5.2, oz, oz + 5.2]) {
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(ox + 0.8, 3.36, lz);
    ctx.visualGroup.add(strip);
  }
  const lobbyLight = new THREE.PointLight(0xf2f7ff, 2.2, 18, 1.0);
  lobbyLight.position.set(ox, 3.25, oz);
  lobbyLight.castShadow = false;
  lobbyLight.visible = false;
  ctx.visualGroup.add(lobbyLight);

  // Reception desk shifted slightly East (x=ox-0.85=35.65) leaving 1.6m aisle past stairs
  addSolidBox(ctx, 'OfficeReceptionDesk', 1.25, 1.05, 4.0, ox - 0.85, fy + 0.525, oz, 0x3b4d5c);
  addDecorBox(ctx, 1.32, 0.1, 4.08, ox - 0.85, fy + 1.08, oz, 0xd8e0e6);
  addDecorBox(ctx, 0.06, 0.32, 0.54, ox - 0.67, fy + 1.28, oz - 0.6, 0x262e36);
  addDecorBox(ctx, 0.04, 0.26, 0.46, ox - 0.7, fy + 1.28, oz - 0.6, 0x62b4e8);
  addSolidBox(ctx, 'OfficeReceptionChair', 0.48, 0.45, 0.48, ox + 0.22, fy + 0.225, oz - 0.6, 0x2a343d);

  // Four work desks in North & South wings with solid chairs and monitors (x = ox + 2.75)
  const deskZs = [oz - 6.8, oz - 4.4, oz + 4.4, oz + 6.8];
  for (let i = 0; i < deskZs.length; i += 1) {
    const dz = deskZs[i];
    addSolidBox(ctx, `OfficeDesk_${i}`, 2.1, 0.76, 0.95, ox + 2.75, fy + 0.38, dz, 0x806a54);
    addDecorBox(ctx, 0.48, 0.3, 0.05, ox + 2.75, fy + 0.93, dz - 0.26, 0x222a32);
    addDecorBox(ctx, 0.42, 0.24, 0.02, ox + 2.75, fy + 0.93, dz - 0.23, 0x6ec6ff);
    addSolidBox(ctx, `OfficeChair_${i}`, 0.48, 0.45, 0.48, ox + 2.75, fy + 0.225, dz + 0.85, 0x2a343d);
  }

  // Waiting bench moved cleanly to North-West lobby (clear of South-West staircase!)
  addSolidBox(ctx, 'OfficeWaitingBench', 0.7, 0.46, 2.8, ox - 4.2, fy + 0.23, oz - 4.8, 0x4b5c6b);
  addSolidBox(ctx, 'OfficeCabinet_1F', 2.0, 1.45, 0.58, ox + 2.7, fy + 0.725, oz - 8.32, 0x5c6d7a);
  return lobbyLight;
}
