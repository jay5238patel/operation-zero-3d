import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import {
  createZoneSign,
  registerZoneSignColliders,
  updateZoneSignsVisibility,
  type Disposable,
  type SignFadeEntry,
} from '../world/TownSignHelper';
import type { WorldTextures } from '../world/WorldTextures';
import { DRIVING_SCHOOL_ZONE, DRIVING_YARD, REVERSE_BAY, VEHICLE_SPECS } from './VehicleTypes';

/** Builds the NE Roadside Driving Yard, parking bays, DRIVING SCHOOL sign/ring, and lesson checkpoint beacon. */
export class DrivingYardBuilder {
  public readonly visualGroup = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  private readonly disposables: Disposable[] = [];
  private readonly fadeRegistry: SignFadeEntry[] = [];
  private readonly camForward = new THREE.Vector3();

  private readonly checkpointBeacon: THREE.Group;
  private readonly checkpointRingMat: THREE.MeshBasicMaterial;
  private readonly checkpointPillarMat: THREE.MeshBasicMaterial;
  private readonly schoolRingMat: THREE.MeshBasicMaterial;
  private pulseTime = 0;

  constructor(scene: THREE.Scene, textures: WorldTextures) {
    this.visualGroup.name = 'DrivingYardVisuals';

    // Asphalt Driving Yard pad + driveway apron joining East edge of NE intersection (x=23.1, z=-20)
    this.addPad(DRIVING_YARD.width, DRIVING_YARD.depth, DRIVING_YARD.centerX, DRIVING_YARD.centerZ, textures.concretePad, 0x454c54, 0.025);
    this.addPad(1.25, 6.2, 23.58, -20.0, textures.concretePad, 0x3b4148, 0.028);

    // Bay markings (Car, Bike, Reverse Precision Parking Bay)
    this.addBayOutline(VEHICLE_SPECS.car.spawnX, VEHICLE_SPECS.car.spawnZ, 5.4, 3.0, 0xf2f5f7);
    this.addBayOutline(VEHICLE_SPECS.bike.spawnX, VEHICLE_SPECS.bike.spawnZ, 3.6, 2.0, 0xf2f5f7);
    this.addBayOutline(REVERSE_BAY.centerX, REVERSE_BAY.centerZ, REVERSE_BAY.halfW * 2, REVERSE_BAY.halfD * 2, 0xf5b942);
    this.addLaneStripe(24.8, -20.0, 10.6, 0.16, 0xd9e1e6);

    // Non-blocking corner safety cones framing yard perimeter clear of driveway & lanes
    this.buildCones([
      [25.2, -28.0], [31.5, -28.0], [38.0, -28.0], [42.0, -28.0],
      [42.0, -12.0], [36.0, -12.0], [29.8, -12.0],
    ]);

    // Grounded DRIVING SCHOOL sign (solid posts + rotated board OBB) & zone ring
    const sign = createZoneSign('DRIVING SCHOOL', '#f5b942', 2.9, 0.64, 2.25, this.disposables, this.fadeRegistry);
    sign.position.set(DRIVING_SCHOOL_ZONE.x - 0.8, 0, DRIVING_SCHOOL_ZONE.z + 1.4);
    sign.rotation.y = Math.PI * 0.72;
    this.visualGroup.add(sign);
    registerZoneSignColliders(sign, 2.9, 0.64, 2.25, this.circleColliders, this.dynamicColliders);

    const ringGeo = new THREE.RingGeometry(1.75, 2.0, 32);
    this.schoolRingMat = new THREE.MeshBasicMaterial({
      color: 0xf5b942, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    });
    const fillGeo = new THREE.CircleGeometry(1.75, 32);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xf5b942, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const ring = new THREE.Mesh(ringGeo, this.schoolRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(DRIVING_SCHOOL_ZONE.x, 0.046, DRIVING_SCHOOL_ZONE.z);
    const fill = new THREE.Mesh(fillGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(DRIVING_SCHOOL_ZONE.x, 0.044, DRIVING_SCHOOL_ZONE.z);
    this.visualGroup.add(ring, fill);
    this.disposables.push(ringGeo, this.schoolRingMat, fillGeo, fillMat);

    // Dynamic glowing checkpoint / brake-zone / parking beacon for active Driving School lessons
    this.checkpointBeacon = new THREE.Group();
    this.checkpointBeacon.visible = false;
    const cpRingGeo = new THREE.RingGeometry(2.1, 2.48, 36);
    this.checkpointRingMat = new THREE.MeshBasicMaterial({
      color: 0x38d39f, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    });
    const cpRing = new THREE.Mesh(cpRingGeo, this.checkpointRingMat);
    cpRing.rotation.x = -Math.PI / 2;
    cpRing.position.y = 0.06;

    const cpPillarGeo = new THREE.CylinderGeometry(1.85, 1.85, 3.2, 20, 1, true);
    this.checkpointPillarMat = new THREE.MeshBasicMaterial({
      color: 0x38d39f, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
    });
    const cpPillar = new THREE.Mesh(cpPillarGeo, this.checkpointPillarMat);
    cpPillar.position.y = 1.6;
    this.checkpointBeacon.add(cpRing, cpPillar);
    this.visualGroup.add(this.checkpointBeacon);
    this.disposables.push(cpRingGeo, this.checkpointRingMat, cpPillarGeo, this.checkpointPillarMat);

    scene.add(this.visualGroup);
  }

  public setBeacon(target: { x: number; z: number; color: number } | null): void {
    if (!target) {
      this.checkpointBeacon.visible = false;
      return;
    }
    this.checkpointBeacon.visible = true;
    this.checkpointBeacon.position.set(target.x, 0, target.z);
    this.checkpointRingMat.color.setHex(target.color);
    this.checkpointPillarMat.color.setHex(target.color);
  }

  public update(deltaSeconds: number, camera: THREE.PerspectiveCamera): void {
    this.pulseTime += Math.min(Math.max(deltaSeconds, 0), 0.1);
    const wave = 0.5 + 0.5 * Math.sin(this.pulseTime * 4.2);
    this.schoolRingMat.opacity = 0.45 + 0.4 * wave;
    if (this.checkpointBeacon.visible) {
      this.checkpointRingMat.opacity = 0.65 + 0.3 * wave;
      this.checkpointPillarMat.opacity = 0.14 + 0.18 * wave;
    }
    updateZoneSignsVisibility(this.fadeRegistry, camera, this.camForward);
  }

  public dispose(): void {
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.fadeRegistry.length = 0;
  }

  private addPad(
    w: number, d: number, x: number, z: number,
    tex: THREE.CanvasTexture | null, color: number, y: number,
  ): void {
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

  private addLaneStripe(startX: number, z: number, length: number, width: number, color: number): void {
    const geo = new THREE.PlaneGeometry(length, width);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(startX + length * 0.5, 0.036, z);
    this.visualGroup.add(m);
    this.disposables.push(geo, mat);
  }

  private addBayOutline(cx: number, cz: number, w: number, d: number, color: number): void {
    const t = 0.14;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
    this.disposables.push(mat);
    const bars: ReadonlyArray<[number, number, number, number]> = [
      [w, t, cx, cz - d * 0.5],
      [w, t, cx, cz + d * 0.5],
      [t, d, cx - w * 0.5, cz],
      [t, d, cx + w * 0.5, cz],
    ];
    for (let i = 0; i < bars.length; i += 1) {
      const [bw, bd, bx, bz] = bars[i];
      const geo = new THREE.PlaneGeometry(bw, bd);
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, 0.038, bz);
      this.visualGroup.add(m);
      this.disposables.push(geo);
    }
  }

  private buildCones(positions: ReadonlyArray<[number, number]>): void {
    const baseGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42);
    const coneGeo = new THREE.ConeGeometry(0.16, 0.52, 8);
    const stripeGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.1, 8);
    const baseMat = new THREE.MeshLambertMaterial({ color: 0x22272e });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xf57c20 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf4f7f9 });
    this.disposables.push(baseGeo, coneGeo, stripeGeo, baseMat, coneMat, stripeMat);

    for (let i = 0; i < positions.length; i += 1) {
      const [x, z] = positions[i];
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.set(x, 0.03, z);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, 0.3, z);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.set(x, 0.34, z);
      this.visualGroup.add(base, cone, stripe);
    }
  }
}
