import * as THREE from 'three';
import type { InteriorRoomBounds } from '../camera/ThirdPersonCamera';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import type { DoorSlabBinding } from './DoorCollisionHelper';
import { INTERIOR_FLOOR_Y } from './EnterableFurniture';
import type { ExpandedBlockFootprint } from './ExpandedTown';
import type { InteriorCullEntry } from './InteriorCulling';
import type { OuterCityMaterials } from './OuterBuildingsBuilder';
import type { Disposable } from './TownSignHelper';

export interface OuterDoorRecord {
  readonly id: string;
  readonly label: string;
  readonly interactX: number;
  readonly interactZ: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly slabs: DoorSlabBinding[];
  readonly camBounds: InteriorRoomBounds;
  readonly interiorGroup: THREE.Group;
  targetOpen: boolean;
}

function addWall(
  parent: THREE.Group, disposables: Disposable[], colliders: DynamicBoxCollider[],
  w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material,
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  disposables.push(geo);
  colliders.push({
    active: true,
    box: new THREE.Box3(new THREE.Vector3(x - w * 0.5, y - h * 0.5, z - d * 0.5), new THREE.Vector3(x + w * 0.5, y + h * 0.5, z + d * 0.5)),
  });
}

function makeShopSign(text: string, bg: string, fg: string, disposables: Disposable[]): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = fg; ctx.lineWidth = 4; ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = fg; ctx.font = '800 28px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 34);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  disposables.push(tex, mat);
  return mat;
}

/** Converts CITY MALL into a real walk-in enterable shopping center with double glass doors & 3 retail zones. */
export function buildEnterableCityMall(
  group: THREE.Group, disposables: Disposable[], mats: OuterCityMaterials,
  colliders: DynamicBoxCollider[], b: ExpandedBlockFootprint,
  doors: OuterDoorRecord[], cullEntries: Array<Omit<InteriorCullEntry, 'lastVisible'>>,
): void {
  const h = 11.4, t = 0.5, fy = INTERIOR_FLOOR_Y;
  const frontZ = b.z + b.d * 0.5;
  const backZ = b.z - b.d * 0.5;
  const halfW = b.w * 0.5;
  const doorHalf = 2.2; // 4.4m wide double glass entrance opening

  // Hollow perimeter walls (leaving 4.4m wide South entrance centered at b.x)
  addWall(group, disposables, colliders, b.w, h, t, b.x, h * 0.5, backZ + t * 0.5, mats.mall);
  addWall(group, disposables, colliders, t, h, b.d, b.x - halfW + t * 0.5, h * 0.5, b.z, mats.mall);
  addWall(group, disposables, colliders, t, h, b.d, b.x + halfW - t * 0.5, h * 0.5, b.z, mats.mall);
  const segW = halfW - doorHalf;
  addWall(group, disposables, colliders, segW, h, t, b.x - doorHalf - segW * 0.5, h * 0.5, frontZ - t * 0.5, mats.mall);
  addWall(group, disposables, colliders, segW, h, t, b.x + doorHalf + segW * 0.5, h * 0.5, frontZ - t * 0.5, mats.mall);
  addWall(group, disposables, colliders, doorHalf * 2, h - 3.6, t, b.x, 3.6 + (h - 3.6) * 0.5, frontZ - t * 0.5, mats.mall);
  // Roof parapet cap + canopy
  addWall(group, disposables, colliders, b.w + 0.8, 0.9, b.d + 0.8, b.x, h + 0.45, b.z, mats.trim);
  const canopyGeo = new THREE.BoxGeometry(b.w * 0.72, 0.45, 3.4);
  const canopy = new THREE.Mesh(canopyGeo, mats.trim); canopy.position.set(b.x, 4.1, frontZ + 1.65);
  group.add(canopy); disposables.push(canopyGeo);
  for (const px of [-b.w * 0.3, -b.w * 0.14, b.w * 0.14, b.w * 0.3]) {
    addWall(group, disposables, colliders, 0.55, 4.1, 0.55, b.x + px, 2.05, frontZ + 2.95, mats.trim);
  }
  // Storefront glass wings flanking the openable double doors
  const wingGeo = new THREE.BoxGeometry(segW * 0.65, 3.4, 0.12);
  const wingL = new THREE.Mesh(wingGeo, mats.glass); wingL.position.set(b.x - doorHalf - segW * 0.35, 1.85, frontZ + 0.12);
  const wingR = new THREE.Mesh(wingGeo, mats.glass); wingR.position.set(b.x + doorHalf + segW * 0.35, 1.85, frontZ + 0.12);
  group.add(wingL, wingR); disposables.push(wingGeo);

  // Hinged double glass doors (swing outward/inward cleanly, synced OBB colliders)
  const leafGeo = new THREE.BoxGeometry(doorHalf - 0.06, 3.45, 0.1);
  const barGeo = new THREE.BoxGeometry(0.42, 0.1, 0.18);
  const doorGlassMat = new THREE.MeshLambertMaterial({ color: 0x8fd2f0, transparent: true, opacity: 0.48, depthWrite: false });
  disposables.push(leafGeo, barGeo, doorGlassMat);

  const pL = new THREE.Group(); pL.position.set(b.x - doorHalf, 0.09, frontZ - 0.25);
  const lMesh = new THREE.Mesh(leafGeo, doorGlassMat); lMesh.position.set((doorHalf - 0.06) * 0.5, 1.72, 0);
  const lBar = new THREE.Mesh(barGeo, mats.trim); lBar.position.set(doorHalf - 0.42, 1.15, 0);
  pL.add(lMesh, lBar);

  const pR = new THREE.Group(); pR.position.set(b.x + doorHalf, 0.09, frontZ - 0.25);
  const rMesh = new THREE.Mesh(leafGeo, doorGlassMat); rMesh.position.set(-(doorHalf - 0.06) * 0.5, 1.72, 0);
  const rBar = new THREE.Mesh(barGeo, mats.trim); rBar.position.set(-(doorHalf - 0.42), 1.15, 0);
  pR.add(rMesh, rBar);
  group.add(pL, pR);

  const cL: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
  const cR: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
  const sL: DoorSlabBinding = { pivot: pL, collider: cL, localCenterZ: 0, halfThickness: 1.07, halfLength: 0.07, minY: 0, maxY: 3.55, openAngle: Math.PI * 0.48, currentAngle: 0 };
  const sR: DoorSlabBinding = { pivot: pR, collider: cR, localCenterZ: 0, halfThickness: 1.07, halfLength: 0.07, minY: 0, maxY: 3.55, openAngle: -Math.PI * 0.48, currentAngle: 0 };
  // Use pivot offset on X directly by setting localCenterX via rotated orientation hack: sync initial AABBs explicitly
  const initDoorBox = (col: DynamicBoxCollider, cx: number): void => {
    col.box.min.set(cx - 1.08, 0, frontZ - 0.34);
    col.box.max.set(cx + 1.08, 3.55, frontZ - 0.16);
  };
  initDoorBox(cL, b.x - doorHalf * 0.5);
  initDoorBox(cR, b.x + doorHalf * 0.5);
  colliders.push(cL, cR);

  // Culled Interior Lobby Group (y=0.09 zero Z-fighting tiled floor, light strips, 3 shops, bench)
  const interior = new THREE.Group();
  interior.name = 'CityMall_InteriorVis';
  const tileMat = new THREE.MeshLambertMaterial({ color: 0xe9ecee, emissive: 0x3b444c, emissiveIntensity: 0.45 });
  const wallInMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f8, emissive: 0x424a52, emissiveIntensity: 0.4 });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const counterMat = new THREE.MeshLambertMaterial({ color: 0x4c5e70 });
  const shelfMat = new THREE.MeshLambertMaterial({ color: 0x7b634b });
  const benchMat = new THREE.MeshLambertMaterial({ color: 0x8b623f });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x78cbff });
  const shirtMatA = new THREE.MeshLambertMaterial({ color: 0xd96b5e });
  const shirtMatB = new THREE.MeshLambertMaterial({ color: 0x4e8eb8 });
  const grocerMat = new THREE.MeshLambertMaterial({ color: 0x5da35a });
  const plantPotMat = new THREE.MeshLambertMaterial({ color: 0xb06e48 });
  disposables.push(tileMat, wallInMat, stripMat, counterMat, shelfMat, benchMat, screenMat, shirtMatA, shirtMatB, grocerMat, plantPotMat);

  const floorGeo = new THREE.BoxGeometry(b.w - 0.8, fy, b.d - 0.8);
  const floor = new THREE.Mesh(floorGeo, tileMat); floor.position.set(b.x, fy * 0.5, b.z);
  const ceilGeo = new THREE.BoxGeometry(b.w - 0.8, 0.25, b.d - 0.8);
  const ceil = new THREE.Mesh(ceilGeo, wallInMat); ceil.position.set(b.x, 6.4, b.z);
  interior.add(floor, ceil); disposables.push(floorGeo, ceilGeo);

  const stripGeo = new THREE.PlaneGeometry(5.5, 0.48);
  disposables.push(stripGeo);
  for (const lx of [b.x - 11, b.x, b.x + 11]) {
    for (const lz of [b.z - 3.5, b.z + 2.8]) {
      const s = new THREE.Mesh(stripGeo, stripMat); s.rotation.x = Math.PI / 2; s.position.set(lx, 6.26, lz);
      interior.add(s);
    }
  }

  // 3 Retail Shops along North back wall (solid counters + shelves + signage)
  const signGeo = new THREE.PlaneGeometry(7.2, 1.3);
  disposables.push(signGeo);
  const zones: ReadonlyArray<{ x: number; title: string; bg: string; fg: string; accent: THREE.Material }> = [
    { x: b.x - 11.5, title: 'ELECTRONICS', bg: '#0e283b', fg: '#78d2ff', accent: screenMat },
    { x: b.x, title: 'CLOTHING', bg: '#3b1822', fg: '#ff9eb5', accent: shirtMatA },
    { x: b.x + 11.5, title: 'GENERAL STORE', bg: '#15301f', fg: '#7ef0a6', accent: grocerMat },
  ];
  for (let i = 0; i < zones.length; i += 1) {
    const z = zones[i];
    const sMat = makeShopSign(z.title, z.bg, z.fg, disposables);
    const sign = new THREE.Mesh(signGeo, sMat); sign.position.set(z.x, 4.4, backZ + 0.65); interior.add(sign);
    // Solid service counter & rear display shelf
    addWall(interior, disposables, colliders, 5.8, 1.0, 0.9, z.x, fy + 0.5, backZ + 5.2, counterMat);
    addWall(interior, disposables, colliders, 8.2, 2.2, 0.7, z.x, fy + 1.1, backZ + 1.15, shelfMat);
    // Merch props
    for (let k = -1; k <= 1; k += 1) {
      const pg = new THREE.BoxGeometry(1.4, 0.7, 0.35);
      const pm = new THREE.Mesh(pg, i === 1 && k === 0 ? shirtMatB : z.accent);
      pm.position.set(z.x + k * 2.2, fy + 1.55, backZ + 1.65);
      interior.add(pm); disposables.push(pg);
    }
  }

  // Atrium seating bench + potted decorative plants (solid bench collider)
  addWall(interior, disposables, colliders, 4.2, 0.48, 1.05, b.x, fy + 0.24, b.z + 2.2, benchMat);
  const potGeo = new THREE.CylinderGeometry(0.32, 0.26, 0.52, 8);
  const bushGeo = new THREE.IcosahedronGeometry(0.55, 0);
  disposables.push(potGeo, bushGeo);
  for (const px of [b.x - 3.0, b.x + 3.0]) {
    const pot = new THREE.Mesh(potGeo, plantPotMat); pot.position.set(px, fy + 0.26, b.z + 2.2);
    const bush = new THREE.Mesh(bushGeo, grocerMat); bush.position.set(px, fy + 0.9, b.z + 2.2);
    interior.add(pot, bush);
  }
  group.add(interior);

  const rec: OuterDoorRecord = {
    id: 'door_city_mall', label: 'CITY MALL',
    interactX: b.x, interactZ: frontZ - 0.15,
    minX: b.x - halfW + 0.4, maxX: b.x + halfW - 0.4,
    minZ: backZ + 0.4, maxZ: frontZ - 0.2,
    slabs: [sL, sR],
    camBounds: { minX: b.x - halfW + 0.95, maxX: b.x + halfW - 0.95, minZ: backZ + 0.95, maxZ: frontZ - 0.95, maxY: 5.8 },
    interiorGroup: interior, targetOpen: false,
  };
  doors.push(rec);
  cullEntries.push({
    group: interior, doorX: rec.interactX, doorZ: rec.interactZ,
    isOpen: () => rec.targetOpen,
    isPlayerInside: (px, pz) => px >= rec.minX && px <= rec.maxX && pz >= rec.minZ && pz <= rec.maxZ,
  });
}
