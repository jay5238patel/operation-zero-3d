import * as THREE from 'three';
import type { InteriorRoomBounds } from '../camera/ThirdPersonCamera';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import { buildOfficeFurniture, buildSafeHouseFurniture } from './EnterableFurniture';
import type { Disposable } from './TownSignHelper';

export interface DoorPrompt {
  readonly id: string;
  readonly label: string;
  readonly actionLabel: string;
}

interface DoorRecord {
  readonly id: string;
  readonly label: string;
  readonly interactX: number;
  readonly interactZ: number;
  readonly pivots: Array<{ pivot: THREE.Group; openAngle: number; currentAngle: number }>;
  readonly collider: DynamicBoxCollider;
  readonly officeBound: boolean;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly camBounds: InteriorRoomBounds;
  targetOpen: boolean;
}

const DOOR_REACH_SQ = 3.2 * 3.2;

/** Builds walk-in Safe House #1 and Office Complex interiors with hinged doors and working-hours lock. */
export class EnterableBuildings {
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  private readonly doors: DoorRecord[] = [];
  private feedbackText = '';
  private feedbackTimer = 0;

  constructor(
    colliderGroup: THREE.Group, visualGroup: THREE.Group, disposables: Disposable[],
    stuccoTex: THREE.CanvasTexture, roofTex: THREE.CanvasTexture, officeTex: THREE.CanvasTexture,
    houseX: number, houseZ: number, wallColor: number, roofColor: number,
  ) {
    this.buildSafeHouse(colliderGroup, visualGroup, disposables, stuccoTex, roofTex, houseX, houseZ, wallColor, roofColor);
    this.buildOffice(colliderGroup, visualGroup, disposables, officeTex);
  }

  public update(deltaSeconds: number, playerPos: THREE.Vector3, officeOpen: boolean, npcAtOfficeDoor = false): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) this.feedbackText = '';
    }
    const blend = 1 - Math.exp(-8.5 * dt);
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      if (d.officeBound && !officeOpen && !this.isInside(d, playerPos.x, playerPos.z)) d.targetOpen = false;
      else if (d.officeBound && officeOpen && npcAtOfficeDoor) d.targetOpen = true;
      let maxDiff = 0;
      for (let p = 0; p < d.pivots.length; p += 1) {
        const pv = d.pivots[p];
        const target = d.targetOpen ? pv.openAngle : 0;
        pv.currentAngle = THREE.MathUtils.lerp(pv.currentAngle, target, blend);
        if (Math.abs(target - pv.currentAngle) < 0.008) pv.currentAngle = target;
        pv.pivot.rotation.y = pv.currentAngle;
        if (Math.abs(pv.currentAngle) > maxDiff) maxDiff = Math.abs(pv.currentAngle);
      }
      d.collider.active = !(d.targetOpen && maxDiff > 0.72);
    }
  }

  public getInteriorBounds(pos: THREE.Vector3): InteriorRoomBounds | null {
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      if (this.isInside(d, pos.x, pos.z)) return d.camBounds;
    }
    return null;
  }

  public getFeedbackText(): string {
    return this.feedbackText;
  }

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
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  private buildSafeHouse(
    cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[],
    stuccoTex: THREE.CanvasTexture, roofTex: THREE.CanvasTexture,
    hx: number, hz: number, wallColor: number, roofColor: number,
  ): void {
    const wallMat = new THREE.MeshLambertMaterial({ map: stuccoTex, color: wallColor });
    const roofMat = new THREE.MeshLambertMaterial({ map: roofTex, color: roofColor });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xe6dfd3 });
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x5c3a26 });
    const knobMat = new THREE.MeshLambertMaterial({ color: 0xf0c96d });
    disposables.push(wallMat, roofMat, trimMat, doorMat, knobMat);

    const t = 0.28;
    const h = 4.2;
    this.addWall(cGroup, disposables, 'House0_Back', t, h, 6.4, hx - 3.3 + t * 0.5, h * 0.5, hz, wallMat);
    this.addWall(cGroup, disposables, 'House0_North', 6.6, h, t, hx, h * 0.5, hz - 3.2 + t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'House0_South', 6.6, h, t, hx, h * 0.5, hz + 3.2 - t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'House0_FrontN', t, h, 2.375, hx + 3.3 - t * 0.5, h * 0.5, hz - 2.0125, wallMat);
    this.addWall(cGroup, disposables, 'House0_FrontS', t, h, 2.375, hx + 3.3 - t * 0.5, h * 0.5, hz + 2.0125, wallMat);
    this.addWall(cGroup, disposables, 'House0_Lintel', t, 1.75, 1.65, hx + 3.3 - t * 0.5, 3.325, hz, wallMat);
    this.addWall(cGroup, disposables, 'House0_Ceiling', 6.6, 0.22, 6.4, hx, 4.26, hz, trimMat);

    const roofGeo = new THREE.ConeGeometry(5.65, 2.55, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(hx, 5.58, hz);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    const awningGeo = new THREE.BoxGeometry(1.18, 0.12, 2.45);
    const canopy = new THREE.Mesh(awningGeo, roofMat);
    canopy.position.set(hx + 3.85, 2.75, hz);
    canopy.rotation.z = -0.12;
    vGroup.add(roof, canopy);
    disposables.push(roofGeo, awningGeo);

    const pivot = new THREE.Group();
    pivot.position.set(hx + 3.16, 0.094, hz - 0.825);
    const doorGeo = new THREE.BoxGeometry(0.11, 2.33, 1.62);
    const doorMesh = new THREE.Mesh(doorGeo, doorMat);
    doorMesh.position.set(0, 1.165, 0.81);
    const handleGeo = new THREE.BoxGeometry(0.22, 0.08, 0.18);
    const handle = new THREE.Mesh(handleGeo, knobMat);
    handle.position.set(0, 0.96, 1.42);
    pivot.add(doorMesh, handle);
    vGroup.add(pivot);
    disposables.push(doorGeo, handleGeo);

    const collider: DynamicBoxCollider = {
      box: new THREE.Box3(new THREE.Vector3(hx + 3.02, 0, hz - 0.825), new THREE.Vector3(hx + 3.3, 2.45, hz + 0.825)),
      active: true,
    };
    this.dynamicColliders.push(collider);
    this.doors.push({
      id: 'door_safehouse_1', label: 'Safe House #1', interactX: hx + 3.16, interactZ: hz,
      pivots: [{ pivot, openAngle: Math.PI * 0.54, currentAngle: 0 }], collider, officeBound: false,
      minX: hx - 3.3, maxX: hx + 3.02, minZ: hz - 3.2, maxZ: hz + 3.2,
      camBounds: { minX: hx - 2.64, maxX: hx + 2.64, minZ: hz - 2.54, maxZ: hz + 2.54, maxY: 3.65 },
      targetOpen: false,
    });
    buildSafeHouseFurniture({ colliderGroup: cGroup, visualGroup: vGroup, disposables }, hx, hz);
  }

  private buildOffice(cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[], officeTex: THREE.CanvasTexture): void {
    const ox = 36.5;
    const oz = 6.0;
    const wallMat = new THREE.MeshLambertMaterial({ map: officeTex });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x2c3945 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x7ec0e6, transparent: true, opacity: 0.58 });
    disposables.push(wallMat, frameMat, glassMat);

    const t = 0.32;
    this.addWall(cGroup, disposables, 'Office_Back', t, 4.0, 18.0, ox + 5.25 - t * 0.5, 2.0, oz, wallMat);
    this.addWall(cGroup, disposables, 'Office_North', 10.5, 4.0, t, ox, 2.0, oz - 9.0 + t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'Office_South', 10.5, 4.0, t, ox, 2.0, oz + 9.0 - t * 0.5, wallMat);
    this.addWall(cGroup, disposables, 'Office_FrontN', t, 4.0, 8.0, ox - 5.25 + t * 0.5, 2.0, oz - 5.0, wallMat);
    this.addWall(cGroup, disposables, 'Office_FrontS', t, 4.0, 8.0, ox - 5.25 + t * 0.5, 2.0, oz + 5.0, wallMat);
    this.addWall(cGroup, disposables, 'Office_Lintel', t, 1.35, 2.0, ox - 5.25 + t * 0.5, 3.325, oz, wallMat);
    this.addWall(cGroup, disposables, 'OfficeUpperTower', 10.5, 5.2, 18.0, ox, 6.6, oz, wallMat);

    const leafGeo = new THREE.BoxGeometry(0.1, 2.52, 0.96);
    const barGeo = new THREE.BoxGeometry(0.16, 0.08, 0.24);
    disposables.push(leafGeo, barGeo);

    const pLeft = new THREE.Group();
    pLeft.position.set(ox - 5.09, 0.094, oz - 1.0);
    const lm = new THREE.Mesh(leafGeo, glassMat); lm.position.set(0, 1.26, 0.48);
    const lb = new THREE.Mesh(barGeo, frameMat); lb.position.set(0, 1.06, 0.82);
    pLeft.add(lm, lb);

    const pRight = new THREE.Group();
    pRight.position.set(ox - 5.09, 0.094, oz + 1.0);
    const rm = new THREE.Mesh(leafGeo, glassMat); rm.position.set(0, 1.26, -0.48);
    const rb = new THREE.Mesh(barGeo, frameMat); rb.position.set(0, 1.06, -0.82);
    pRight.add(rm, rb);
    vGroup.add(pLeft, pRight);

    const collider: DynamicBoxCollider = {
      box: new THREE.Box3(new THREE.Vector3(ox - 5.25, 0, oz - 1.0), new THREE.Vector3(ox - 4.93, 2.65, oz + 1.0)),
      active: true,
    };
    this.dynamicColliders.push(collider);
    this.doors.push({
      id: 'door_office_main', label: 'Office Complex', interactX: ox - 5.09, interactZ: oz,
      pivots: [
        { pivot: pLeft, openAngle: -Math.PI * 0.55, currentAngle: 0 },
        { pivot: pRight, openAngle: Math.PI * 0.55, currentAngle: 0 },
      ],
      collider, officeBound: true, minX: ox - 4.93, maxX: ox + 5.25, minZ: oz - 9.0, maxZ: oz + 9.0,
      camBounds: { minX: ox - 4.53, maxX: ox + 4.53, minZ: oz - 8.28, maxZ: oz + 8.28, maxY: 3.55 },
      targetOpen: false,
    });
    buildOfficeFurniture({ colliderGroup: cGroup, visualGroup: vGroup, disposables }, ox, oz);
  }
}
