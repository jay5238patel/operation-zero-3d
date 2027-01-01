import * as THREE from 'three';
import type { InteriorRoomBounds } from '../camera/ThirdPersonCamera';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import { INTERIOR_FLOOR_Y } from './EnterableFurniture';
import type { ExpandedBlockFootprint } from './ExpandedTown';
import type { InteriorCullEntry } from './InteriorCulling';
import type { OuterDoorRecord } from './MallInterior';
import type { OuterCityMaterials } from './OuterBuildingsBuilder';
import type { Disposable } from './TownSignHelper';

function addBox(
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

function makeLabelMat(text: string, bg: string, fg: string, disposables: Disposable[]): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = fg; ctx.lineWidth = 4; ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = fg; ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 34);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  disposables.push(tex, mat);
  return mat;
}

/** Builds enterable Corner Shop (West Ring Blvd, faces East) with hinged door, counter, shelves, & raised floor. */
export function buildEnterableCornerShop(
  group: THREE.Group, disposables: Disposable[], mats: OuterCityMaterials,
  colliders: DynamicBoxCollider[], b: ExpandedBlockFootprint,
  doors: OuterDoorRecord[], cullEntries: Array<Omit<InteriorCullEntry, 'lastVisible'>>,
): void {
  const h = 5.4, t = 0.4, fy = INTERIOR_FLOOR_Y;
  const hw = b.w * 0.5, hd = b.d * 0.5, frontX = b.x + hw;
  const dHalf = 1.1; // 2.2m doorway facing East

  addBox(group, disposables, colliders, t, h, b.d, b.x - hw + t * 0.5, h * 0.5, b.z, mats.shop);
  addBox(group, disposables, colliders, b.w, h, t, b.x, h * 0.5, b.z - hd + t * 0.5, mats.shop);
  addBox(group, disposables, colliders, b.w, h, t, b.x, h * 0.5, b.z + hd - t * 0.5, mats.shop);
  const segD = hd - dHalf;
  addBox(group, disposables, colliders, t, h, segD, frontX - t * 0.5, h * 0.5, b.z - dHalf - segD * 0.5, mats.shop);
  addBox(group, disposables, colliders, t, h, segD, frontX - t * 0.5, h * 0.5, b.z + dHalf + segD * 0.5, mats.shop);
  addBox(group, disposables, colliders, t, h - 2.7, dHalf * 2, frontX - t * 0.5, 2.7 + (h - 2.7) * 0.5, b.z, mats.shop);

  // Roof pyramid + storefront awning + sign
  const roofGeo = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, 2.3, 4);
  const roof = new THREE.Mesh(roofGeo, mats.roofTile);
  roof.position.set(b.x, h + 1.12, b.z); roof.rotation.y = Math.PI / 4;
  group.add(roof); disposables.push(roofGeo);
  const signGeo = new THREE.PlaneGeometry(5.2, 1.1);
  const sign = new THREE.Mesh(signGeo, makeLabelMat('CORNER SHOP', '#1f362b', '#8ef0b8', disposables));
  sign.position.set(frontX + 0.08, 3.65, b.z); sign.rotation.y = Math.PI / 2;
  group.add(sign); disposables.push(signGeo);

  // Hinged front door
  const pivot = new THREE.Group(); pivot.position.set(frontX - 0.18, fy, b.z - dHalf);
  const dGeo = new THREE.BoxGeometry(0.12, 2.6, dHalf * 2 - 0.06);
  const dMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });
  const dMesh = new THREE.Mesh(dGeo, dMat); dMesh.position.set(0, 1.3, dHalf - 0.03);
  pivot.add(dMesh); group.add(pivot); disposables.push(dGeo, dMat);
  const col: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
  col.box.min.set(frontX - 0.28, 0, b.z - dHalf); col.box.max.set(frontX - 0.08, 2.7, b.z + dHalf);
  colliders.push(col);

  // Culled furnished interior
  const interior = new THREE.Group(); interior.name = 'CornerShop_InteriorVis';
  const tileMat = new THREE.MeshLambertMaterial({ color: 0xe6e0d4, emissive: 0x3b3832, emissiveIntensity: 0.42 });
  const shelfMat = new THREE.MeshLambertMaterial({ color: 0x6e5135 });
  const boxMat = new THREE.MeshLambertMaterial({ color: 0xd98a4e });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  disposables.push(tileMat, shelfMat, boxMat, stripMat);
  const flGeo = new THREE.BoxGeometry(b.w - 0.6, fy, b.d - 0.6);
  const fl = new THREE.Mesh(flGeo, tileMat); fl.position.set(b.x, fy * 0.5, b.z);
  const ceGeo = new THREE.BoxGeometry(b.w - 0.6, 0.2, b.d - 0.6);
  const ce = new THREE.Mesh(ceGeo, tileMat); ce.position.set(b.x, h - 0.15, b.z);
  const stGeo = new THREE.PlaneGeometry(3.8, 0.4);
  const st = new THREE.Mesh(stGeo, stripMat); st.rotation.x = Math.PI / 2; st.position.set(b.x, h - 0.28, b.z);
  interior.add(fl, ce, st); disposables.push(flGeo, ceGeo, stGeo);
  addBox(interior, disposables, colliders, 1.0, 0.96, 4.4, b.x - 3.6, fy + 0.48, b.z, shelfMat);
  addBox(interior, disposables, colliders, 5.4, 1.85, 0.65, b.x - 1.2, fy + 0.925, b.z - 5.2, shelfMat);
  addBox(interior, disposables, colliders, 5.4, 1.85, 0.65, b.x - 1.2, fy + 0.925, b.z + 5.2, boxMat);
  group.add(interior);

  const rec: OuterDoorRecord = {
    id: 'door_corner_shop', label: 'CORNER SHOP', interactX: frontX - 0.15, interactZ: b.z,
    minX: b.x - hw + 0.4, maxX: frontX - 0.2, minZ: b.z - hd + 0.4, maxZ: b.z + hd - 0.4,
    slabs: [{ pivot, collider: col, localCenterZ: dHalf - 0.03, halfThickness: 0.08, halfLength: dHalf - 0.03, minY: 0, maxY: 2.7, openAngle: Math.PI * 0.52, currentAngle: 0 }],
    camBounds: { minX: b.x - hw + 0.9, maxX: frontX - 0.9, minZ: b.z - hd + 0.9, maxZ: b.z + hd - 0.9, maxY: 4.5 },
    interiorGroup: interior, targetOpen: false,
  };
  doors.push(rec);
  cullEntries.push({
    group: interior, doorX: rec.interactX, doorZ: rec.interactZ,
    isOpen: () => rec.targetOpen,
    isPlayerInside: (px, pz) => px >= rec.minX && px <= rec.maxX && pz >= rec.minZ && pz <= rec.maxZ,
  });
}

/** Builds enterable Apartment Lobby (North Ring Blvd beside Mall, faces South) with hinged glass door. */
export function buildEnterableApartmentLobby(
  group: THREE.Group, disposables: Disposable[], mats: OuterCityMaterials,
  colliders: DynamicBoxCollider[], b: ExpandedBlockFootprint,
  doors: OuterDoorRecord[], cullEntries: Array<Omit<InteriorCullEntry, 'lastVisible'>>,
): void {
  const lobbyH = 4.4, totalH = 13.5, t = 0.42, fy = INTERIOR_FLOOR_Y;
  const hw = b.w * 0.5, hd = b.d * 0.5, frontZ = b.z + hd, backZ = b.z - hd;
  const dHalf = 1.2; // 2.4m lobby entrance

  // Solid upper tower block above ground-floor lobby (y=4.4..13.5)
  addBox(group, disposables, colliders, b.w, totalH - lobbyH, b.d, b.x, lobbyH + (totalH - lobbyH) * 0.5, b.z, mats.apt);
  addBox(group, disposables, colliders, b.w + 0.6, 0.55, b.d + 0.6, b.x, totalH + 0.25, b.z, mats.trim);
  // Hollow ground-floor lobby perimeter walls
  addWallLike();
  function addWallLike(): void {
    addBox(group, disposables, colliders, b.w, lobbyH, t, b.x, lobbyH * 0.5, backZ + t * 0.5, mats.apt);
    addBox(group, disposables, colliders, t, lobbyH, b.d, b.x - hw + t * 0.5, lobbyH * 0.5, b.z, mats.apt);
    addBox(group, disposables, colliders, t, lobbyH, b.d, b.x + hw - t * 0.5, lobbyH * 0.5, b.z, mats.apt);
    const segW = hw - dHalf;
    addBox(group, disposables, colliders, segW, lobbyH, t, b.x - dHalf - segW * 0.5, lobbyH * 0.5, frontZ - t * 0.5, mats.apt);
    addBox(group, disposables, colliders, segW, lobbyH, t, b.x + dHalf + segW * 0.5, lobbyH * 0.5, frontZ - t * 0.5, mats.apt);
    addBox(group, disposables, colliders, dHalf * 2, lobbyH - 2.9, t, b.x, 2.9 + (lobbyH - 2.9) * 0.5, frontZ - t * 0.5, mats.apt);
  }
  const signGeo = new THREE.PlaneGeometry(6.8, 1.0);
  const sign = new THREE.Mesh(signGeo, makeLabelMat('APARTMENT LOBBY', '#162638', '#a6d8ff', disposables));
  sign.position.set(b.x, 3.65, frontZ + 0.08);
  group.add(sign); disposables.push(signGeo);

  const pivot = new THREE.Group(); pivot.position.set(b.x - dHalf, fy, frontZ - 0.18);
  const dGeo = new THREE.BoxGeometry(dHalf * 2 - 0.06, 2.8, 0.1);
  const dMat = new THREE.MeshLambertMaterial({ color: 0x86c8e8, transparent: true, opacity: 0.48, depthWrite: false });
  const dMesh = new THREE.Mesh(dGeo, dMat); dMesh.position.set(dHalf - 0.03, 1.4, 0);
  pivot.add(dMesh); group.add(pivot); disposables.push(dGeo, dMat);
  const col: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
  col.box.min.set(b.x - dHalf, 0, frontZ - 0.28); col.box.max.set(b.x + dHalf, 2.9, frontZ - 0.08);
  colliders.push(col);

  const interior = new THREE.Group(); interior.name = 'AptLobby_InteriorVis';
  const tileMat = new THREE.MeshLambertMaterial({ color: 0xdce2e8, emissive: 0x3b444c, emissiveIntensity: 0.42 });
  const deskMat = new THREE.MeshLambertMaterial({ color: 0x5c4230 });
  const sofaMat = new THREE.MeshLambertMaterial({ color: 0x456078 });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(tileMat, deskMat, sofaMat, stripMat);
  const flGeo = new THREE.BoxGeometry(b.w - 0.6, fy, b.d - 0.6);
  const fl = new THREE.Mesh(flGeo, tileMat); fl.position.set(b.x, fy * 0.5, b.z);
  const stGeo = new THREE.PlaneGeometry(4.8, 0.4);
  const st = new THREE.Mesh(stGeo, stripMat); st.rotation.x = Math.PI / 2; st.position.set(b.x, lobbyH - 0.12, b.z);
  interior.add(fl, st); disposables.push(flGeo, stGeo);
  addBox(interior, disposables, colliders, 3.6, 0.98, 0.9, b.x - 3.8, fy + 0.49, backZ + 2.8, deskMat);
  addBox(interior, disposables, colliders, 2.6, 0.58, 0.95, b.x + 4.4, fy + 0.29, b.z + 1.0, sofaMat);
  addBox(interior, disposables, colliders, 2.6, 2.5, 0.22, b.x + 2.8, fy + 1.25, backZ + 0.55, mats.acUnit);
  group.add(interior);

  const rec: OuterDoorRecord = {
    id: 'door_apt_lobby', label: 'APARTMENT LOBBY', interactX: b.x, interactZ: frontZ - 0.15,
    minX: b.x - hw + 0.4, maxX: b.x + hw - 0.4, minZ: backZ + 0.4, maxZ: frontZ - 0.2,
    slabs: [{ pivot, collider: col, localCenterZ: dHalf - 0.03, halfThickness: 0.08, halfLength: dHalf - 0.03, minY: 0, maxY: 2.9, openAngle: Math.PI * 0.52, currentAngle: 0 }],
    camBounds: { minX: b.x - hw + 0.9, maxX: b.x + hw - 0.9, minZ: backZ + 0.9, maxZ: frontZ - 0.9, maxY: 3.9 },
    interiorGroup: interior, targetOpen: false,
  };
  doors.push(rec);
  cullEntries.push({
    group: interior, doorX: rec.interactX, doorZ: rec.interactZ,
    isOpen: () => rec.targetOpen,
    isPlayerInside: (px, pz) => px >= rec.minX && px <= rec.maxX && pz >= rec.minZ && pz <= rec.maxZ,
  });
}

/** Manages open/close animation, prompts, and camera bounds for City Mall, Corner Shop, and Apartment Lobby. */
export class OuterEnterablesController {
  public readonly doors: OuterDoorRecord[] = [];
  public readonly cullEntries: Array<Omit<InteriorCullEntry, 'lastVisible'>> = [];

  public update(dt: number): void {
    const blend = 1 - Math.exp(-8.5 * Math.min(Math.max(dt, 0), 0.1));
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      for (let s = 0; s < d.slabs.length; s += 1) {
        const sl = d.slabs[s];
        const target = d.targetOpen ? sl.openAngle : 0;
        if (Math.abs(target - sl.currentAngle) < 0.002) continue;
        sl.currentAngle = THREE.MathUtils.lerp(sl.currentAngle, target, blend);
        if (Math.abs(target - sl.currentAngle) < 0.01) sl.currentAngle = target;
        sl.pivot.rotation.y = sl.currentAngle;
        sl.collider.active = !d.targetOpen && Math.abs(sl.currentAngle) < 0.35;
      }
    }
  }

  public getActivePrompt(pos: THREE.Vector3): { id: string; label: string; actionLabel: string } | null {
    if (pos.y > 2.0) return null;
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      const dx = pos.x - d.interactX, dz = pos.z - d.interactZ;
      if (dx * dx + dz * dz <= 3.8 * 3.8) {
        return { id: d.id, label: d.label, actionLabel: d.targetOpen ? 'CLOSE DOOR' : 'OPEN DOOR' };
      }
    }
    return null;
  }

  public tryInteract(pos: THREE.Vector3): boolean {
    const p = this.getActivePrompt(pos);
    if (!p) return false;
    const d = this.doors.find((item) => item.id === p.id);
    if (!d) return false;
    d.targetOpen = !d.targetOpen;
    for (let s = 0; s < d.slabs.length; s += 1) d.slabs[s].collider.active = !d.targetOpen;
    return true;
  }

  public getInteriorBounds(pos: THREE.Vector3): InteriorRoomBounds | null {
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      if (pos.x >= d.minX && pos.x <= d.maxX && pos.z >= d.minZ && pos.z <= d.maxZ) return d.camBounds;
    }
    return null;
  }
}
