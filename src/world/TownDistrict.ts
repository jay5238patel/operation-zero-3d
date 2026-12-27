import * as THREE from 'three';
import type { CircleCollider } from '../player/PlayerCollision';
import { EnterableBuildings } from './EnterableBuildings';
import {
  createZoneSign,
  OfficeStatusSign,
  updateZoneSignsVisibility,
  type Disposable,
  type SignFadeEntry,
} from './TownSignHelper';
import { HOUSE_SLOTS } from './TownZones';
import { buildMarketSquare, buildPublicPark } from './TownZonesBuilder';
import type { WorldTextures } from './WorldTextures';

const LAMP_POSITIONS: ReadonlyArray<[number, number]> = [
  [-15.6, -15.6], [15.6, -15.6], [-15.6, 15.6], [15.6, 15.6],
  [-24.2, -5.0], [-24.2, 16.0], [24.2, -3.5], [24.2, 15.0],
  [-8.0, 24.4], [8.0, 24.4], [-9.0, -24.8], [9.0, -24.8],
];

/** Builds the 4 town zones with enterable Safe House #1 & Office Complex, colliders, contact shadows, and fading signs. */
export class TownDistrict {
  public readonly colliderGroup = new THREE.Group();
  public readonly visualGroup = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly enterables: EnterableBuildings;

  private readonly disposables: Disposable[] = [];
  private readonly fadeRegistry: SignFadeEntry[] = [];
  private readonly camForward = new THREE.Vector3();
  private readonly textures: WorldTextures;
  private readonly officeSign: OfficeStatusSign;
  private readonly officeLampMat: THREE.MeshLambertMaterial;
  private readonly streetBulbMat: THREE.MeshLambertMaterial;
  private readonly windowGlowMat: THREE.MeshLambertMaterial;
  private lastOfficeOpen: boolean | null = null;
  private lastNightGlow = -1;

  constructor(scene: THREE.Scene, worldGroup: THREE.Group, textures: WorldTextures) {
    this.textures = textures;
    this.colliderGroup.name = 'TownDistrictColliders';
    this.visualGroup.name = 'TownDistrictVisuals';

    this.officeSign = new OfficeStatusSign(this.disposables, this.fadeRegistry);
    this.officeLampMat = new THREE.MeshLambertMaterial({ color: 0x38d39f, emissive: 0x38d39f, emissiveIntensity: 0.9 });
    this.streetBulbMat = new THREE.MeshLambertMaterial({ color: 0xfff0d0, emissive: 0xffd088, emissiveIntensity: 0.1 });
    this.windowGlowMat = new THREE.MeshLambertMaterial({ color: 0x8eb8d6, emissive: 0xffcf87, emissiveIntensity: 0.05 });
    this.disposables.push(this.officeLampMat, this.streetBulbMat, this.windowGlowMat);

    const h0 = HOUSE_SLOTS[0];
    this.addPad(17, 45, -34, 14.5, this.textures.sidewalk, 0xd8d3c8, 0.026);
    this.addPad(18, 30, 33, 8.5, this.textures.sidewalk, 0xc8cdd1, 0.026);

    this.enterables = new EnterableBuildings(
      this.colliderGroup, this.visualGroup, this.disposables,
      this.textures.stuccoWall, this.textures.roofTile, this.textures.officeFacade,
      h0.x, h0.z, h0.wallColor, h0.roofColor,
    );

    const ctx = {
      colliderGroup: this.colliderGroup,
      visualGroup: this.visualGroup,
      circleColliders: this.circleColliders,
      disposables: this.disposables,
      fadeRegistry: this.fadeRegistry,
      textures: this.textures,
      addPad: (w: number, d: number, x: number, z: number, tex: THREE.CanvasTexture | null, color: number, y = 0.026) =>
        this.addPad(w, d, x, z, tex, color, y),
    };
    this.buildResidentialHouses();
    this.buildOfficeExteriorDecor();
    buildPublicPark(ctx);
    buildMarketSquare(ctx);
    this.buildStreetLamps();

    worldGroup.add(this.colliderGroup);
    scene.add(this.visualGroup);
    this.setOfficeOpen(true);
    this.setNightGlow(0);
  }

  public setOfficeOpen(isOpen: boolean): void {
    if (this.lastOfficeOpen === isOpen) return;
    this.lastOfficeOpen = isOpen;
    this.officeSign.setOpen(isOpen);
    const hex = isOpen ? 0x38d39f : 0xef5350;
    this.officeLampMat.color.setHex(hex);
    this.officeLampMat.emissive.setHex(hex);
  }

  public setNightGlow(factor: number): void {
    const f = Math.round(Math.min(Math.max(factor, 0), 1) * 50) / 50;
    if (f === this.lastNightGlow) return;
    this.lastNightGlow = f;
    this.streetBulbMat.emissiveIntensity = 0.08 + f * 2.2;
    this.windowGlowMat.emissiveIntensity = 0.04 + f * 0.95;
  }

  public updateSigns(camera: THREE.PerspectiveCamera): void {
    updateZoneSignsVisibility(this.fadeRegistry, camera, this.camForward);
  }

  public dispose(): void {
    this.colliderGroup.removeFromParent();
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.fadeRegistry.length = 0;
  }

  private addPad(w: number, d: number, x: number, z: number, tex: THREE.CanvasTexture | null, color: number, y = 0.026): void {
    const geo = new THREE.PlaneGeometry(w, d);
    let matTex: THREE.CanvasTexture | undefined;
    if (tex) {
      matTex = tex.clone();
      matTex.needsUpdate = true;
      matTex.wrapS = THREE.RepeatWrapping;
      matTex.wrapT = THREE.RepeatWrapping;
      matTex.repeat.set(Math.max(1, Math.round(w / 5)), Math.max(1, Math.round(d / 5)));
      this.disposables.push(matTex);
    }
    const mat = new THREE.MeshLambertMaterial({ map: matTex, color, polygonOffset: true, polygonOffsetFactor: -1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.visualGroup.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildResidentialHouses(): void {
    const bodyGeo = new THREE.BoxGeometry(6.6, 4.2, 6.4);
    const roofGeo = new THREE.ConeGeometry(5.65, 2.55, 4);
    const eaveGeo = new THREE.BoxGeometry(7.15, 0.22, 6.95);
    const doorGeo = new THREE.BoxGeometry(0.18, 2.15, 1.3);
    const awningGeo = new THREE.BoxGeometry(1.1, 0.12, 2.1);
    const winFrameGeo = new THREE.BoxGeometry(0.14, 1.18, 1.28);
    const winGlassGeo = new THREE.PlaneGeometry(1.06, 0.96);
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x543828 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xe6dfd3 });
    this.disposables.push(bodyGeo, roofGeo, eaveGeo, doorGeo, awningGeo, winFrameGeo, winGlassGeo, doorMat, trimMat);

    // Start at index 1; HOUSE_SLOTS[0] is built as enterable Safe House #1
    for (let i = 1; i < HOUSE_SLOTS.length; i += 1) {
      const h = HOUSE_SLOTS[i];
      const wallMat = new THREE.MeshLambertMaterial({ map: this.textures.stuccoWall, color: h.wallColor });
      const roofMat = new THREE.MeshLambertMaterial({ map: this.textures.roofTile, color: h.roofColor });
      this.disposables.push(wallMat, roofMat);

      const house = new THREE.Mesh(bodyGeo, wallMat);
      house.name = `House_${i}`;
      house.position.set(h.x, 2.1, h.z);
      house.castShadow = true;
      house.receiveShadow = true;
      this.colliderGroup.add(house);

      const eave = new THREE.Mesh(eaveGeo, trimMat);
      eave.position.set(h.x, 4.26, h.z);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(h.x, 5.58, h.z);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(h.x + 3.33, 1.075, h.z);
      const canopy = new THREE.Mesh(awningGeo, roofMat);
      canopy.position.set(h.x + 3.82, 2.75, h.z);
      canopy.rotation.z = -0.12;
      this.visualGroup.add(eave, roof, door, canopy);

      for (const dz of [-1.85, 1.85]) {
        const wf = new THREE.Mesh(winFrameGeo, trimMat);
        wf.position.set(h.x + 3.31, 2.75, h.z + dz);
        const wg = new THREE.Mesh(winGlassGeo, this.windowGlowMat);
        wg.position.set(h.x + 3.39, 2.75, h.z + dz);
        wg.rotation.y = Math.PI / 2;
        this.visualGroup.add(wf, wg);
      }
    }

    const sign = createZoneSign('RESIDENTIAL', '#d98a6c', 2.5, 0.6, 2.15, this.disposables, this.fadeRegistry);
    sign.position.set(-25.8, 0, 14.5);
    sign.rotation.y = Math.PI / 2;
    this.visualGroup.add(sign);
  }

  private buildOfficeExteriorDecor(): void {
    const annexGeo = new THREE.BoxGeometry(6.5, 3.6, 5.0);
    const annexMat = new THREE.MeshLambertMaterial({ color: 0x4f6478 });
    const parapetGeo = new THREE.BoxGeometry(10.9, 0.48, 18.4);
    const parapetMat = new THREE.MeshLambertMaterial({ color: 0x2c3945 });
    const canopyGeo = new THREE.BoxGeometry(2.6, 0.24, 5.4);
    const lampGeo = new THREE.SphereGeometry(0.18, 9, 7);
    this.disposables.push(annexGeo, annexMat, parapetGeo, parapetMat, canopyGeo, lampGeo);

    const annex = new THREE.Mesh(annexGeo, annexMat);
    annex.name = 'OfficeAnnex';
    annex.position.set(35.0, 1.8, 19.5);
    annex.castShadow = true;
    annex.receiveShadow = true;
    this.colliderGroup.add(annex);

    const parapet = new THREE.Mesh(parapetGeo, parapetMat);
    parapet.position.set(36.5, 9.35, 6.0);
    const canopy = new THREE.Mesh(canopyGeo, parapetMat);
    canopy.position.set(30.1, 2.95, 6.0);

    const titleSign = createZoneSign('OFFICE COMPLEX', '#5ca7e6', 2.8, 0.64, 2.25, this.disposables, this.fadeRegistry);
    titleSign.position.set(25.2, 0, 13.8);
    titleSign.rotation.y = -Math.PI / 2;

    this.officeSign.group.position.set(31.14, 3.85, 6.0);
    this.officeSign.group.rotation.y = -Math.PI / 2;

    const lamp = new THREE.Mesh(lampGeo, this.officeLampMat);
    lamp.position.set(28.85, 3.05, 6.0);
    this.visualGroup.add(parapet, canopy, titleSign, this.officeSign.group, lamp);
  }

  private buildStreetLamps(): void {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.1, 7);
    const armGeo = new THREE.BoxGeometry(0.65, 0.08, 0.08);
    const bulbGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x262e35 });
    const shadowGeo = new THREE.CircleGeometry(0.45, 10);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x090e12, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    });
    this.disposables.push(poleGeo, armGeo, bulbGeo, poleMat, shadowGeo, shadowMat);

    for (let i = 0; i < LAMP_POSITIONS.length; i += 1) {
      const [lx, lz] = LAMP_POSITIONS[i];
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(lx, 2.05, lz);
      const arm = new THREE.Mesh(armGeo, poleMat);
      const dir = lx < 0 ? 1 : -1;
      arm.position.set(lx + dir * 0.28, 4.06, lz);
      const bulb = new THREE.Mesh(bulbGeo, this.streetBulbMat);
      bulb.position.set(lx + dir * 0.56, 3.92, lz);
      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(lx, 0.052, lz);
      this.visualGroup.add(pole, arm, bulb, sh);
      this.circleColliders.push({ x: lx, z: lz, radius: 0.24, maxY: 4.2 });
    }
  }
}
