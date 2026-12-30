import * as THREE from 'three';
import { INTERIOR_FLOOR_Y, type FurnitureCtx } from './EnterableFurniture';
import { buildHouseDoorNameplate, buildIndoorCeilingLamp, createHouseLampAssets, type HouseSharedLampAssets } from './HouseDetailsHelper';
import type { Disposable } from './TownSignHelper';

interface SharedHouseInteriorAssets {
  floorGeo: THREE.BoxGeometry;
  thresholdGeo: THREE.BoxGeometry;
  rugGeo: THREE.BoxGeometry;
  bedFrameGeo: THREE.BoxGeometry;
  mattressGeo: THREE.BoxGeometry;
  blanketGeo: THREE.BoxGeometry;
  pillowGeo: THREE.BoxGeometry;
  cotMatGeo: THREE.BoxGeometry;
  cotBlanketGeo: THREE.BoxGeometry;
  cotPillowGeo: THREE.BoxGeometry;
  tableGeo: THREE.BoxGeometry;
  chairGeo: THREE.BoxGeometry;
  chairBackGeo: THREE.BoxGeometry;
  woodFloorMat: THREE.MeshLambertMaterial;
  thresholdMat: THREE.MeshLambertMaterial;
  bedFrameMat: THREE.MeshLambertMaterial;
  sheetMat: THREE.MeshLambertMaterial;
  pillowMat: THREE.MeshLambertMaterial;
  tableMat: THREE.MeshLambertMaterial;
  chairMat: THREE.MeshLambertMaterial;
  blanketMats: THREE.MeshLambertMaterial[];
  rugMats: THREE.MeshLambertMaterial[];
}

function createSharedAssets(disposables: Disposable[]): SharedHouseInteriorAssets {
  const fy = INTERIOR_FLOOR_Y;
  const floorGeo = new THREE.BoxGeometry(6.32, fy, 6.12);
  const thresholdGeo = new THREE.BoxGeometry(0.34, fy + 0.004, 1.66);
  const rugGeo = new THREE.BoxGeometry(2.2, 0.04, 1.6);
  const bedFrameGeo = new THREE.BoxGeometry(2.1, 0.4, 1.18);
  const mattressGeo = new THREE.BoxGeometry(1.98, 0.17, 1.08);
  const blanketGeo = new THREE.BoxGeometry(1.32, 0.11, 1.1);
  const pillowGeo = new THREE.BoxGeometry(0.42, 0.11, 0.68);
  const cotMatGeo = new THREE.BoxGeometry(2.05, 0.14, 1.05);
  const cotBlanketGeo = new THREE.BoxGeometry(1.3, 0.08, 1.02);
  const cotPillowGeo = new THREE.BoxGeometry(0.38, 0.09, 0.6);
  const tableGeo = new THREE.BoxGeometry(0.95, 0.74, 1.25);
  const chairGeo = new THREE.BoxGeometry(0.46, 0.44, 0.46);
  const chairBackGeo = new THREE.BoxGeometry(0.07, 0.46, 0.46);

  const woodFloorMat = new THREE.MeshLambertMaterial({ color: 0x8f6b47 });
  const thresholdMat = new THREE.MeshLambertMaterial({ color: 0x6e543b });
  const bedFrameMat = new THREE.MeshLambertMaterial({ color: 0x5c3e26 });
  const sheetMat = new THREE.MeshLambertMaterial({ color: 0xe7ecf0 });
  const pillowMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f2 });
  const tableMat = new THREE.MeshLambertMaterial({ color: 0x6e4f34 });
  const chairMat = new THREE.MeshLambertMaterial({ color: 0x4d3a2c });
  const blanketMats = [
    new THREE.MeshLambertMaterial({ color: 0x3b6378 }),
    new THREE.MeshLambertMaterial({ color: 0x4f7859 }),
    new THREE.MeshLambertMaterial({ color: 0x7d4c4c }),
    new THREE.MeshLambertMaterial({ color: 0x5b5278 }),
  ];
  const rugMats = [
    new THREE.MeshLambertMaterial({ color: 0x6b3e3a }),
    new THREE.MeshLambertMaterial({ color: 0x3e5468 }),
    new THREE.MeshLambertMaterial({ color: 0x68533b }),
    new THREE.MeshLambertMaterial({ color: 0x415c4c }),
  ];

  disposables.push(
    floorGeo, thresholdGeo, rugGeo, bedFrameGeo, mattressGeo, blanketGeo, pillowGeo,
    cotMatGeo, cotBlanketGeo, cotPillowGeo, tableGeo, chairGeo, chairBackGeo,
    woodFloorMat, thresholdMat, bedFrameMat, sheetMat, pillowMat, tableMat, chairMat,
    ...blanketMats, ...rugMats,
  );
  return {
    floorGeo, thresholdGeo, rugGeo, bedFrameGeo, mattressGeo, blanketGeo, pillowGeo,
    cotMatGeo, cotBlanketGeo, cotPillowGeo, tableGeo, chairGeo, chairBackGeo,
    woodFloorMat, thresholdMat, bedFrameMat, sheetMat, pillowMat, tableMat, chairMat,
    blanketMats, rugMats,
  };
}

/** Lightweight shared-geometry interior builder for all 4 residential houses (elevated floor y=0.09, beds & cots). */
export class ResidentialInteriorsBuilder {
  private readonly assets: SharedHouseInteriorAssets;
  private readonly lampAssets: HouseSharedLampAssets;

  constructor(disposables: Disposable[]) {
    this.assets = createSharedAssets(disposables);
    this.lampAssets = createHouseLampAssets(disposables);
  }

  public buildHouseInterior(ctx: FurnitureCtx, houseIndex: number, hx: number, hz: number): THREE.MeshBasicMaterial {
    const a = this.assets;
    const fy = INTERIOR_FLOOR_Y;
    const blanketMat = a.blanketMats[houseIndex % a.blanketMats.length];
    const rugMat = a.rugMats[houseIndex % a.rugMats.length];

    // Solid wooden floor slab (bottom y=0, top y=0.09) + door threshold + center rug (top y=0.13)
    const floor = new THREE.Mesh(a.floorGeo, a.woodFloorMat);
    floor.position.set(hx, fy * 0.5, hz);
    floor.receiveShadow = true;
    const strip = new THREE.Mesh(a.thresholdGeo, a.thresholdMat);
    strip.position.set(hx + 3.16, (fy + 0.004) * 0.5, hz);
    strip.receiveShadow = true;
    const rug = new THREE.Mesh(a.rugGeo, rugMat);
    rug.position.set(hx + 0.75, fy + 0.02, hz - 0.15);
    ctx.visualGroup.add(floor, strip, rug);
    const bulbMat = buildIndoorCeilingLamp(ctx.visualGroup, this.lampAssets, ctx.disposables, hx, hz);
    buildHouseDoorNameplate(ctx.visualGroup, this.lampAssets, ctx.disposables, houseIndex, hx, hz);

    // Bed 0 (SW corner, solid collider) & Bed 1 (NW corner, solid collider) — pillow at West (hx-2.55)
    this.addRaisedBed(ctx, `House${houseIndex}_BedSW`, hx - 1.85, hz + 2.05, blanketMat);
    this.addRaisedBed(ctx, `House${houseIndex}_BedNW`, hx - 1.85, hz - 2.05, blanketMat);

    // 3rd sleeping spot (low floor mattress/cot in SE corner, solid collider, clear of doorway aisle z=hz)
    const cotX = hx + 1.45;
    const cotZ = hz + 2.05;
    const cot = new THREE.Mesh(a.cotMatGeo, a.sheetMat);
    cot.name = `House${houseIndex}_CotSE`;
    cot.position.set(cotX, fy + 0.07, cotZ);
    const cotBlanket = new THREE.Mesh(a.cotBlanketGeo, blanketMat);
    cotBlanket.position.set(cotX + 0.34, fy + 0.15, cotZ);
    const cotPillow = new THREE.Mesh(a.cotPillowGeo, a.pillowMat);
    cotPillow.position.set(cotX - 0.74, fy + 0.17, cotZ);
    ctx.colliderGroup.add(cot);
    ctx.visualGroup.add(cotBlanket, cotPillow);

    // Compact table & chair against West back wall (both solid colliders, clear center walkway)
    const table = new THREE.Mesh(a.tableGeo, a.tableMat);
    table.name = `House${houseIndex}_Table`;
    table.position.set(hx - 2.38, fy + 0.37, hz);
    const chair = new THREE.Mesh(a.chairGeo, a.chairMat);
    chair.name = `House${houseIndex}_Chair`;
    chair.position.set(hx - 1.62, fy + 0.22, hz);
    const chairBack = new THREE.Mesh(a.chairBackGeo, a.chairMat);
    chairBack.position.set(hx - 1.42, fy + 0.65, hz);
    ctx.colliderGroup.add(table, chair);
    ctx.visualGroup.add(chairBack);
    return bulbMat;
  }

  private addRaisedBed(
    ctx: FurnitureCtx,
    name: string,
    cx: number,
    cz: number,
    blanketMat: THREE.MeshLambertMaterial,
  ): void {
    const a = this.assets;
    const fy = INTERIOR_FLOOR_Y;
    const frame = new THREE.Mesh(a.bedFrameGeo, a.bedFrameMat);
    frame.name = name;
    frame.position.set(cx, fy + 0.2, cz);
    ctx.colliderGroup.add(frame);

    const mattress = new THREE.Mesh(a.mattressGeo, a.sheetMat);
    mattress.position.set(cx, fy + 0.485, cz);
    const blanket = new THREE.Mesh(a.blanketGeo, blanketMat);
    blanket.position.set(cx + 0.32, fy + 0.59, cz);
    const pillow = new THREE.Mesh(a.pillowGeo, a.pillowMat);
    pillow.position.set(cx - 0.7, fy + 0.61, cz);
    ctx.visualGroup.add(mattress, blanket, pillow);
  }
}

export interface HouseShellAssets {
  trimMat: THREE.MeshLambertMaterial;
  doorMat: THREE.MeshLambertMaterial;
  knobMat: THREE.MeshLambertMaterial;
  winFrameGeo: THREE.BoxGeometry;
  winGlassGeo: THREE.PlaneGeometry;
  roofGeo: THREE.ConeGeometry;
  awningGeo: THREE.BoxGeometry;
  doorGeo: THREE.BoxGeometry;
  handleGeo: THREE.BoxGeometry;
}

export function createHouseShellAssets(disposables: Disposable[]): HouseShellAssets {
  const assets: HouseShellAssets = {
    trimMat: new THREE.MeshLambertMaterial({ color: 0xe6dfd3, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    doorMat: new THREE.MeshLambertMaterial({ color: 0x5c3a26, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    knobMat: new THREE.MeshLambertMaterial({ color: 0xf0c96d }),
    winFrameGeo: new THREE.BoxGeometry(0.14, 1.18, 1.28),
    winGlassGeo: new THREE.PlaneGeometry(1.06, 0.96),
    roofGeo: new THREE.ConeGeometry(5.65, 2.55, 4),
    awningGeo: new THREE.BoxGeometry(1.18, 0.12, 2.45),
    doorGeo: new THREE.BoxGeometry(0.16, 2.44, 1.68),
    handleGeo: new THREE.BoxGeometry(0.24, 0.08, 0.18),
  };
  disposables.push(...Object.values(assets));
  return assets;
}

export function buildHouseShellWallsAndDoor(
  cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[],
  shell: HouseShellAssets, windowGlowMat: THREE.Material,
  stuccoTex: THREE.CanvasTexture, roofTex: THREE.CanvasTexture,
  index: number, hx: number, hz: number, wallColor: number, roofColor: number,
  addWall: (g: THREE.Group, d: Disposable[], n: string, w: number, h: number, dp: number, x: number, y: number, z: number, m: THREE.Material) => void,
): THREE.Group {
  const wallMat = new THREE.MeshLambertMaterial({ map: stuccoTex, color: wallColor, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ map: roofTex, color: roofColor, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  disposables.push(wallMat, roofMat);

  const t = 0.28, h = 4.2;
  addWall(cGroup, disposables, `House${index}_Back`, t, h, 6.4, hx - 3.3 + t * 0.5, h * 0.5, hz, wallMat);
  addWall(cGroup, disposables, `House${index}_North`, 6.6, h, t, hx, h * 0.5, hz - 3.2 + t * 0.5, wallMat);
  addWall(cGroup, disposables, `House${index}_South`, 6.6, h, t, hx, h * 0.5, hz + 3.2 - t * 0.5, wallMat);
  addWall(cGroup, disposables, `House${index}_FrontN`, t, h, 2.385, hx + 3.3 - t * 0.5, h * 0.5, hz - 2.008, wallMat);
  addWall(cGroup, disposables, `House${index}_FrontS`, t, h, 2.385, hx + 3.3 - t * 0.5, h * 0.5, hz + 2.008, wallMat);
  addWall(cGroup, disposables, `House${index}_Lintel`, t, 1.82, 1.68, hx + 3.3 - t * 0.5, 3.29, hz, wallMat);
  addWall(cGroup, disposables, `House${index}_Ceiling`, 6.68, 0.24, 6.48, hx, 4.26, hz, shell.trimMat);

  const roof = new THREE.Mesh(shell.roofGeo, roofMat);
  roof.position.set(hx, 5.58, hz); roof.rotation.y = Math.PI / 4; roof.castShadow = true; roof.receiveShadow = true;
  const canopy = new THREE.Mesh(shell.awningGeo, roofMat);
  canopy.position.set(hx + 3.85, 2.75, hz); canopy.rotation.z = -0.12; canopy.castShadow = true; canopy.receiveShadow = true;
  vGroup.add(roof, canopy);

  for (const dz of [-1.85, 1.85]) {
    const wf = new THREE.Mesh(shell.winFrameGeo, shell.trimMat); wf.position.set(hx + 3.31, 2.75, hz + dz);
    const wg = new THREE.Mesh(shell.winGlassGeo, windowGlowMat); wg.position.set(hx + 3.39, 2.75, hz + dz); wg.rotation.y = Math.PI / 2;
    vGroup.add(wf, wg);
  }

  const pivot = new THREE.Group();
  pivot.position.set(hx + 3.16, 0.06, hz - 0.825);
  const doorMesh = new THREE.Mesh(shell.doorGeo, shell.doorMat);
  doorMesh.position.set(0, 1.21, 0.825);
  doorMesh.castShadow = true;
  doorMesh.receiveShadow = true;
  const handle = new THREE.Mesh(shell.handleGeo, shell.knobMat);
  handle.position.set(0, 0.99, 1.44);
  pivot.add(doorMesh, handle);
  vGroup.add(pivot);
  return pivot;
}
