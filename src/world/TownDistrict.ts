import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import { EnterableBuildings } from './EnterableBuildings';
import { buildStreetLampGlows, type StreetLampGlowGroup } from './LightGlows';
import { MarketCafeteria } from './MarketCafeteria';
import {
  createZoneSign,
  OfficeStatusSign,
  registerZoneSignColliders,
  updateZoneSignsVisibility,
  type Disposable,
  type SignFadeEntry,
} from './TownSignHelper';
import { buildMarketSquare, buildPublicPark } from './TownZonesBuilder';
import type { WorldTextures } from './WorldTextures';

const LAMP_POSITIONS: ReadonlyArray<[number, number]> = [
  [-15.6, -15.6], [15.6, -15.6], [-15.6, 15.6], [15.6, 15.6],
  [-24.2, -5.0], [-24.2, 16.0], [24.2, -3.5], [24.2, 15.0],
  [-8.0, 24.4], [8.0, 24.4], [-9.0, -24.8], [9.0, -24.8],
];

/** Builds the 4 town zones with enterable homes, 2-floor Office Complex, Market Cafeteria, colliders, and fading signs. */
export class TownDistrict {
  public readonly colliderGroup = new THREE.Group();
  public readonly visualGroup = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  public readonly enterables: EnterableBuildings;
  public readonly cafeteria: MarketCafeteria;

  private readonly disposables: Disposable[] = [];
  private readonly fadeRegistry: SignFadeEntry[] = [];
  private readonly camForward = new THREE.Vector3();
  private readonly textures: WorldTextures;
  private readonly officeSign: OfficeStatusSign;
  private readonly officeLampMat: THREE.MeshLambertMaterial;
  private readonly streetBulbMat: THREE.MeshLambertMaterial;
  private readonly windowGlowMat: THREE.MeshLambertMaterial;
  private lampGlows: StreetLampGlowGroup | null = null;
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

    this.addPad(32, 76, -40.8, 9, this.textures.sidewalk, 0xd8d3c8, 0.024);
    this.addPad(5.2, 62, -44.0, 4.5, this.textures.concretePad, 0x73787e, 0.029);
    this.addPad(18, 30, 33, 8.5, this.textures.sidewalk, 0xc8cdd1, 0.026);

    this.enterables = new EnterableBuildings(
      this.colliderGroup, this.visualGroup, this.disposables,
      this.textures.stuccoWall, this.textures.roofTile, this.textures.officeFacade,
      this.windowGlowMat,
    );

    const ctx = {
      colliderGroup: this.colliderGroup,
      visualGroup: this.visualGroup,
      circleColliders: this.circleColliders,
      dynamicColliders: this.dynamicColliders,
      disposables: this.disposables,
      fadeRegistry: this.fadeRegistry,
      textures: this.textures,
      addPad: (w: number, d: number, x: number, z: number, tex: THREE.CanvasTexture | null, color: number, y = 0.026) =>
        this.addPad(w, d, x, z, tex, color, y),
    };
    this.buildResidentialSign();
    this.buildOfficeExteriorDecor();
    buildPublicPark(ctx);
    buildMarketSquare(ctx);
    this.cafeteria = new MarketCafeteria(this.colliderGroup, this.visualGroup, this.disposables, this.fadeRegistry);
    this.buildStreetLamps();

    worldGroup.add(this.colliderGroup);
    scene.add(this.visualGroup);
    this.setOfficeOpen(true);
    this.setNightGlow(0);
  }

  private lastOfficeState: 'open' | 'closed' | 'lunch' | null = null;

  public setOfficeOpen(isOpen: boolean, isLunch = false): void {
    const next: 'open' | 'closed' | 'lunch' = !isOpen ? 'closed' : isLunch ? 'lunch' : 'open';
    if (this.lastOfficeState === next) return;
    this.lastOfficeState = next;
    this.officeSign.setStatus(next);
    const hex = next === 'open' ? 0x38d39f : next === 'lunch' ? 0xf5b942 : 0xef5350;
    this.officeLampMat.color.setHex(hex);
    this.officeLampMat.emissive.setHex(hex);
  }

  public setCafeteriaOpen(isOpen: boolean): void {
    this.cafeteria.setOpen(isOpen);
  }

  public setNightGlow(factor: number): void {
    const f = Math.round(Math.min(Math.max(factor, 0), 1) * 50) / 50;
    if (f === this.lastNightGlow) return;
    this.lastNightGlow = f;
    this.streetBulbMat.emissiveIntensity = 0.08 + f * 2.2;
    this.windowGlowMat.emissiveIntensity = 0.04 + f * 0.95;
    this.lampGlows?.setNightGlow(f);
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

  private buildResidentialSign(): void {
    // All 4 residential houses are now built as enterable interiors in EnterableBuildings.
    const sign = createZoneSign('RESIDENTIAL', '#d98a6c', 2.5, 0.6, 2.15, this.disposables, this.fadeRegistry);
    sign.position.set(-25.8, 0, 14.5);
    sign.rotation.y = Math.PI / 2;
    this.visualGroup.add(sign);
    registerZoneSignColliders(sign, 2.5, 0.6, 2.15, this.circleColliders, this.dynamicColliders);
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
    parapet.position.set(36.5, 7.75, 6.0);
    const canopy = new THREE.Mesh(canopyGeo, parapetMat);
    canopy.position.set(30.1, 2.95, 6.0);

    const titleSign = createZoneSign('OFFICE COMPLEX', '#5ca7e6', 2.8, 0.64, 2.25, this.disposables, this.fadeRegistry);
    titleSign.position.set(25.2, 0, 13.8);
    titleSign.rotation.y = -Math.PI / 2;
    registerZoneSignColliders(titleSign, 2.8, 0.64, 2.25, this.circleColliders, this.dynamicColliders);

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
    this.lampGlows = buildStreetLampGlows(this.visualGroup, LAMP_POSITIONS, this.disposables);
  }
}
