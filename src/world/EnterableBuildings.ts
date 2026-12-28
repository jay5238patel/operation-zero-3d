import * as THREE from 'three';
import type { InteriorRoomBounds } from '../camera/ThirdPersonCamera';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import { syncDoorSlabCollider, type DoorSlabBinding } from './DoorCollisionHelper';
import { buildOfficeFurniture } from './EnterableFurniture';
import { buildHouseShellWallsAndDoor, createHouseShellAssets, ResidentialInteriorsBuilder, type HouseShellAssets } from './ResidentialInteriors';
import type { Disposable } from './TownSignHelper';
import { HOUSE_SLOTS } from './TownZones';

export interface DoorPrompt { readonly id: string; readonly label: string; readonly actionLabel: string; }

interface DoorRecord {
  readonly id: string;
  readonly label: string;
  readonly interactX: number; readonly interactZ: number;
  readonly centerX: number; readonly centerZ: number;
  readonly slabs: DoorSlabBinding[];
  readonly officeBound: boolean;
  readonly minX: number; readonly maxX: number;
  readonly minZ: number; readonly maxZ: number;
  readonly camBounds: InteriorRoomBounds;
  targetOpen: boolean;
  npcOpenedTimer: number;
}

const DOOR_REACH_SQ = 3.2 * 3.2;
const NPC_AUTO_CLOSE_SEC = 1.8;

/** Builds walk-in Houses (#1-#4) & Office Complex with solid rotated door colliders, auto-close, and ONE shared house PointLight. */
export class EnterableBuildings {
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  private readonly doors: DoorRecord[] = [];
  private readonly sharedHouseLight: THREE.PointLight;
  private readonly officeLight: THREE.PointLight;
  private feedbackText = '';
  private feedbackTimer = 0;

  constructor(
    colliderGroup: THREE.Group, visualGroup: THREE.Group, disposables: Disposable[],
    stuccoTex: THREE.CanvasTexture, roofTex: THREE.CanvasTexture, officeTex: THREE.CanvasTexture,
    windowGlowMat: THREE.MeshLambertMaterial,
  ) {
    // ONE single shared PointLight dynamically repositioned into whichever house the player enters
    this.sharedHouseLight = new THREE.PointLight(0xffcf87, 0, 11.5, 1.2);
    this.sharedHouseLight.castShadow = false;
    this.sharedHouseLight.visible = false;
    visualGroup.add(this.sharedHouseLight);

    const interiors = new ResidentialInteriorsBuilder(disposables);
    const shell = createHouseShellAssets(disposables);
    for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
      const h = HOUSE_SLOTS[i];
      this.registerHouse(colliderGroup, visualGroup, disposables, interiors, shell, stuccoTex, roofTex, windowGlowMat, i, h.x, h.z, h.wallColor, h.roofColor);
    }
    this.officeLight = this.buildOffice(colliderGroup, visualGroup, disposables, officeTex);
  }

  public update(
    deltaSeconds: number,
    playerPos: THREE.Vector3,
    officeOpen: boolean,
    npcAtOfficeDoor = false,
    npcAtDoorFn?: (doorX: number, doorZ: number) => boolean,
    nightGlow = 0,
  ): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) this.feedbackText = '';
    }
    const blend = 1 - Math.exp(-8.5 * dt);
    let activeHouse: DoorRecord | null = null;
    let insideOffice = false;

    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      const playerIn = this.isInside(d, playerPos.x, playerPos.z);
      if (d.officeBound && playerIn) insideOffice = true;
      else if (!d.officeBound && playerIn) activeHouse = d;

      const npcNear = d.officeBound
        ? (officeOpen && npcAtOfficeDoor)
        : Boolean(npcAtDoorFn && npcAtDoorFn(d.interactX, d.interactZ));

      if (d.officeBound && !officeOpen && !playerIn) {
        d.targetOpen = false;
        d.npcOpenedTimer = 0;
      } else if (npcNear) {
        d.targetOpen = true;
        d.npcOpenedTimer = NPC_AUTO_CLOSE_SEC;
      } else if (d.npcOpenedTimer > 0) {
        d.npcOpenedTimer = Math.max(0, d.npcOpenedTimer - dt);
        if (d.npcOpenedTimer === 0) d.targetOpen = false;
      }

      for (let s = 0; s < d.slabs.length; s += 1) {
        const slab = d.slabs[s];
        const target = d.targetOpen ? slab.openAngle : 0;
        slab.currentAngle = THREE.MathUtils.lerp(slab.currentAngle, target, blend);
        if (Math.abs(target - slab.currentAngle) < 0.008) slab.currentAngle = target;
        slab.pivot.rotation.y = slab.currentAngle;
        syncDoorSlabCollider(slab);
      }
    }

    if (activeHouse) {
      this.sharedHouseLight.position.set(activeHouse.centerX, 3.3, activeHouse.centerZ);
      this.sharedHouseLight.intensity = 1.15 + nightGlow * 2.15;
      this.sharedHouseLight.visible = true;
    } else {
      this.sharedHouseLight.visible = false;
    }
    this.officeLight.visible = insideOffice;
  }

  public getInteriorBounds(pos: THREE.Vector3): InteriorRoomBounds | null {
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      if (this.isInside(d, pos.x, pos.z)) return d.camBounds;
    }
    return null;
  }

  public getFeedbackText(): string { return this.feedbackText; }

  public getActivePrompt(playerPos: THREE.Vector3, officeOpen: boolean): DoorPrompt | null {
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      const dx = playerPos.x - d.interactX;
      const dz = playerPos.z - d.interactZ;
      if (dx * dx + dz * dz > DOOR_REACH_SQ) continue;
      if (d.officeBound && !officeOpen && !this.isInside(d, playerPos.x, playerPos.z)) {
        return { id: d.id, label: d.label, actionLabel: 'OFFICE CLOSED' };
      }
      return { id: d.id, label: d.label, actionLabel: d.targetOpen ? 'CLOSE DOOR' : 'OPEN DOOR' };
    }
    return null;
  }

  public tryInteract(playerPos: THREE.Vector3, officeOpen: boolean): boolean {
    const prompt = this.getActivePrompt(playerPos, officeOpen);
    if (!prompt) return false;
    const d = this.doors.find((item) => item.id === prompt.id);
    if (!d) return false;
    if (d.officeBound && !officeOpen && !this.isInside(d, playerPos.x, playerPos.z)) {
      this.feedbackText = 'OFFICE CLOSED · Mon–Fri 9–5 · Sat 9–1';
      this.feedbackTimer = 2.6;
      return true;
    }
    d.targetOpen = !d.targetOpen;
    d.npcOpenedTimer = 0;
    this.feedbackText = '';
    this.feedbackTimer = 0;
    return true;
  }

  private isInside(d: DoorRecord, x: number, z: number): boolean {
    return x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ;
  }

  private addWall(
    group: THREE.Group, disposables: Disposable[], name: string,
    w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, castShadow = true,
  ): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; mesh.position.set(x, y, z);
    mesh.castShadow = castShadow; mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  private registerHouse(
    cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[], interiors: ResidentialInteriorsBuilder,
    shell: HouseShellAssets, stuccoTex: THREE.CanvasTexture, roofTex: THREE.CanvasTexture,
    windowGlowMat: THREE.Material, index: number, hx: number, hz: number, wallColor: number, roofColor: number,
  ): void {
    const pivot = buildHouseShellWallsAndDoor(
      cGroup, vGroup, disposables, shell, windowGlowMat, stuccoTex, roofTex,
      index, hx, hz, wallColor, roofColor, (g, ds, n, w, h, d, x, y, z, m) => this.addWall(g, ds, n, w, h, d, x, y, z, m),
    );
    const collider: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
    const slab: DoorSlabBinding = {
      pivot, collider, localCenterZ: 0.81, halfThickness: 0.06, halfLength: 0.81,
      minY: 0, maxY: 2.45, openAngle: Math.PI * 0.54, currentAngle: 0,
    };
    syncDoorSlabCollider(slab);
    this.dynamicColliders.push(collider);
    this.doors.push({
      id: index === 0 ? 'door_safehouse_1' : `door_house_${index}`,
      label: index === 0 ? 'Safe House #1' : `House #${index + 1}`,
      interactX: hx + 3.16, interactZ: hz, centerX: hx, centerZ: hz,
      slabs: [slab], officeBound: false,
      minX: hx - 3.3, maxX: hx + 3.02, minZ: hz - 3.2, maxZ: hz + 3.2,
      camBounds: { minX: hx - 2.64, maxX: hx + 2.64, minZ: hz - 2.54, maxZ: hz + 2.54, maxY: 3.65 },
      targetOpen: false, npcOpenedTimer: 0,
    });
    interiors.buildHouseInterior({ colliderGroup: cGroup, visualGroup: vGroup, disposables }, index, hx, hz);
  }

  private buildOffice(cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[], officeTex: THREE.CanvasTexture): THREE.PointLight {
    const ox = 36.5; const oz = 6.0;
    const wallMat = new THREE.MeshLambertMaterial({ map: officeTex });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x2c3945 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x7ec0e6, transparent: true, opacity: 0.58 });
    const leafGeo = new THREE.BoxGeometry(0.1, 2.52, 0.96);
    const barGeo = new THREE.BoxGeometry(0.16, 0.08, 0.24);
    disposables.push(wallMat, frameMat, glassMat, leafGeo, barGeo);

    const t = 0.32;
    this.addWall(cGroup, disposables, 'Office_Back', t, 4.0, 18.0, ox + 5.25 - t * 0.5, 2.0, oz, wallMat);
    this.addWall(cGroup, disposables, 'Office_North', 10.5, 4.0, t, ox, 2.0, oz - 9.0 + t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'Office_South', 10.5, 4.0, t, ox, 2.0, oz + 9.0 - t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'Office_FrontN', t, 4.0, 8.0, ox - 5.25 + t * 0.5, 2.0, oz - 5.0, wallMat);
    this.addWall(cGroup, disposables, 'Office_FrontS', t, 4.0, 8.0, ox - 5.25 + t * 0.5, 2.0, oz + 5.0, wallMat);
    this.addWall(cGroup, disposables, 'Office_Lintel', t, 1.35, 2.0, ox - 5.25 + t * 0.5, 3.325, oz, wallMat);
    this.addWall(cGroup, disposables, 'OfficeUpperTower', 10.5, 5.2, 18.0, ox, 6.6, oz, wallMat);

    const pLeft = new THREE.Group(); pLeft.position.set(ox - 5.09, 0.094, oz - 1.0);
    const lm = new THREE.Mesh(leafGeo, glassMat); lm.position.set(0, 1.26, 0.48);
    const lb = new THREE.Mesh(barGeo, frameMat); lb.position.set(0, 1.06, 0.82);
    pLeft.add(lm, lb);
    const pRight = new THREE.Group(); pRight.position.set(ox - 5.09, 0.094, oz + 1.0);
    const rm = new THREE.Mesh(leafGeo, glassMat); rm.position.set(0, 1.26, -0.48);
    const rb = new THREE.Mesh(barGeo, frameMat); rb.position.set(0, 1.06, -0.82);
    pRight.add(rm, rb);
    vGroup.add(pLeft, pRight);

    const cL: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
    const cR: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
    const sL: DoorSlabBinding = { pivot: pLeft, collider: cL, localCenterZ: 0.48, halfThickness: 0.055, halfLength: 0.48, minY: 0, maxY: 2.65, openAngle: -Math.PI * 0.55, currentAngle: 0 };
    const sR: DoorSlabBinding = { pivot: pRight, collider: cR, localCenterZ: -0.48, halfThickness: 0.055, halfLength: 0.48, minY: 0, maxY: 2.65, openAngle: Math.PI * 0.55, currentAngle: 0 };
    syncDoorSlabCollider(sL); syncDoorSlabCollider(sR);
    this.dynamicColliders.push(cL, cR);
    this.doors.push({
      id: 'door_office_main', label: 'Office Complex', interactX: ox - 5.09, interactZ: oz, centerX: ox, centerZ: oz,
      slabs: [sL, sR], officeBound: true, minX: ox - 4.93, maxX: ox + 5.25, minZ: oz - 9.0, maxZ: oz + 9.0,
      camBounds: { minX: ox - 4.53, maxX: ox + 4.53, minZ: oz - 8.28, maxZ: oz + 8.28, maxY: 3.55 },
      targetOpen: false, npcOpenedTimer: 0,
    });
    return buildOfficeFurniture({ colliderGroup: cGroup, visualGroup: vGroup, disposables }, ox, oz);
  }
}
