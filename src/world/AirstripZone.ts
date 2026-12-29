import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import { AIRSTRIP, FLIGHT_SCHOOL_ZONE } from './AirstripData';
import { buildAirstripProps } from './AirstripProps';
import { createRunwayThresholdTexture } from './AirstripTextures';
import {
  createZoneSign,
  registerZoneSignColliders,
  updateZoneSignsVisibility,
  type Disposable,
  type SignFadeEntry,
} from './TownSignHelper';

/** Builds the South Training Airstrip connector road, apron, 200m runway 09/27, props, and entrance sign. */
export class AirstripZone {
  public readonly colliderGroup = new THREE.Group();
  public readonly visualGroup = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly dynamicColliders: DynamicBoxCollider[] = [];

  private readonly disposables: Disposable[] = [];
  private readonly fadeRegistry: SignFadeEntry[] = [];
  private readonly camForward = new THREE.Vector3();
  private readonly windsockPivot: THREE.Group;
  private readonly edgeLampMats: THREE.MeshBasicMaterial[];
  private readonly beaconRing: THREE.Mesh;
  private animTime = 0;
  private lastNightGlow = -1;

  constructor(scene: THREE.Scene, worldGroup: THREE.Group) {
    this.colliderGroup.name = 'AirstripColliders';
    this.visualGroup.name = 'AirstripVisuals';

    this.buildConnectorRoadAndApron();
    this.buildRunway();
    const props = buildAirstripProps(this.colliderGroup, this.visualGroup, this.circleColliders, this.disposables);
    this.windsockPivot = props.windsockPivot;
    this.edgeLampMats = props.edgeLampMats;
    this.buildEntranceSign();

    // Grounded Flight School briefing beacon in front of Hangar
    const bGeo = new THREE.RingGeometry(1.4, 1.85, 32);
    const bMat = new THREE.MeshBasicMaterial({
      color: 0x38d39f, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    });
    this.beaconRing = new THREE.Mesh(bGeo, bMat);
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.set(FLIGHT_SCHOOL_ZONE.x, 0.06, FLIGHT_SCHOOL_ZONE.z);
    this.visualGroup.add(this.beaconRing);
    this.disposables.push(bGeo, bMat);

    worldGroup.add(this.colliderGroup);
    scene.add(this.visualGroup);
    this.setNightGlow(0);
  }

  public setNightGlow(factor: number): void {
    const f = Math.round(Math.min(Math.max(factor, 0), 1) * 20) / 20;
    if (f === this.lastNightGlow) return;
    this.lastNightGlow = f;
    const opacity = 0.45 + f * 0.55;
    for (let i = 0; i < this.edgeLampMats.length; i += 1) this.edgeLampMats[i].opacity = opacity;
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): void {
    this.animTime += dt;
    this.windsockPivot.rotation.y = 0.25 + Math.sin(this.animTime * 1.4) * 0.14;
    this.windsockPivot.rotation.z = -0.18 + Math.sin(this.animTime * 2.9) * 0.08;
    const pulse = 0.94 + Math.sin(this.animTime * 3.1) * 0.08;
    this.beaconRing.scale.set(pulse, pulse, 1);
    updateZoneSignsVisibility(this.fadeRegistry, camera, this.camForward);
  }

  public dispose(): void {
    this.colliderGroup.removeFromParent();
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.fadeRegistry.length = 0;
    this.edgeLampMats.length = 0;
  }

  private addFlat(w: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rotZ = 0): void {
    const geo = new THREE.PlaneGeometry(w, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    if (rotZ !== 0) mesh.rotation.z = rotZ;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.visualGroup.add(mesh);
    this.disposables.push(geo);
  }

  private buildConnectorRoadAndApron(): void {
    const a = AIRSTRIP;
    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x353b42, polygonOffset: true, polygonOffsetFactor: -1 });
    const apronMat = new THREE.MeshLambertMaterial({ color: 0x626a72, polygonOffset: true, polygonOffsetFactor: -1 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, polygonOffset: true, polygonOffsetFactor: -2 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xedf2f6, polygonOffset: true, polygonOffsetFactor: -2 });
    this.disposables.push(asphaltMat, apronMat, amberMat, whiteMat);

    const rLen = a.roadEndZ - a.roadStartZ;
    this.addFlat(a.roadHalfWidth * 2, rLen, a.roadCenterX, 0.032, a.roadStartZ + rLen * 0.5, asphaltMat);
    const dashGeo = new THREE.PlaneGeometry(0.18, 2.4);
    this.disposables.push(dashGeo);
    for (let z = a.roadStartZ + 2; z < a.roadEndZ - 1.5; z += 5.2) {
      const m = new THREE.Mesh(dashGeo, amberMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(a.roadCenterX, 0.042, z);
      this.visualGroup.add(m);
    }
    this.addFlat(0.16, rLen, a.roadCenterX - a.roadHalfWidth + 0.28, 0.041, a.roadStartZ + rLen * 0.5, whiteMat);
    this.addFlat(0.16, rLen, a.roadCenterX + a.roadHalfWidth - 0.28, 0.041, a.roadStartZ + rLen * 0.5, whiteMat);

    const aw = a.apronMaxX - a.apronMinX;
    const ad = a.apronMaxZ - a.apronMinZ;
    this.addFlat(aw, ad, (a.apronMinX + a.apronMaxX) * 0.5, 0.03, (a.apronMinZ + a.apronMaxZ) * 0.5, apronMat);
    this.addFlat(aw - 8, 0.24, (a.apronMinX + a.apronMaxX) * 0.5, 0.044, 92.5, amberMat);
    this.addFlat(0.24, 12.5, 16, 0.044, 98.5, amberMat);
  }

  private buildRunway(): void {
    const a = AIRSTRIP;
    const shoulderMat = new THREE.MeshLambertMaterial({ color: 0x6f8458, polygonOffset: true, polygonOffsetFactor: -1 });
    const runwayMat = new THREE.MeshLambertMaterial({ color: 0x2d3238, polygonOffset: true, polygonOffsetFactor: -1 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -2 });
    const tex09 = createRunwayThresholdTexture('09');
    const tex27 = createRunwayThresholdTexture('27');
    const mat09 = new THREE.MeshLambertMaterial({ map: tex09, polygonOffset: true, polygonOffsetFactor: -2 });
    const mat27 = new THREE.MeshLambertMaterial({ map: tex27, polygonOffset: true, polygonOffsetFactor: -2 });
    this.disposables.push(shoulderMat, runwayMat, whiteMat, tex09, tex27, mat09, mat27);

    this.addFlat(a.runwayLength + 18, a.runwayWidth + 14, a.runwayCenterX, 0.018, a.runwayCenterZ, shoulderMat);
    this.addFlat(a.runwayLength, a.runwayWidth, a.runwayCenterX, 0.033, a.runwayCenterZ, runwayMat);
    this.addFlat(15, 15, a.threshold09X, 0.042, a.runwayCenterZ, mat09, 0);
    this.addFlat(15, 15, a.threshold27X, 0.042, a.runwayCenterZ, mat27, Math.PI);

    this.addFlat(a.runwayLength - 2, 0.28, a.runwayCenterX, 0.044, a.runwayMinZ + 0.85, whiteMat);
    this.addFlat(a.runwayLength - 2, 0.28, a.runwayCenterX, 0.044, a.runwayMaxZ - 0.85, whiteMat);
    const dashGeo = new THREE.PlaneGeometry(5.2, 0.36);
    this.disposables.push(dashGeo);
    for (let x = a.threshold09X + 14; x <= a.threshold27X - 14; x += 10.5) {
      const m = new THREE.Mesh(dashGeo, whiteMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.045, a.runwayCenterZ);
      this.visualGroup.add(m);
    }
  }

  private buildEntranceSign(): void {
    const sign = createZoneSign('FLIGHT SCHOOL', '#38d39f', 3.4, 0.72, 2.35, this.disposables, this.fadeRegistry);
    sign.position.set(AIRSTRIP.signPos.x, 0, AIRSTRIP.signPos.z);
    sign.rotation.y = Math.PI;
    this.visualGroup.add(sign);
    registerZoneSignColliders(sign, 3.4, 0.72, 2.35, this.circleColliders, this.dynamicColliders);
  }
}
