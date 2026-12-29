import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import { DRIVING_TRACK } from './DrivingTrackData';
import { buildTrackCurbsAndProps } from './DrivingTrackProps';
import {
  createZoneSign,
  registerZoneSignColliders,
  updateZoneSignsVisibility,
  type Disposable,
  type SignFadeEntry,
} from './TownSignHelper';

/** Builds the lightweight Out-of-City Driving Practice Track, highway ramp, guardrails, and solid entrance sign. */
export class DrivingTrack {
  public readonly colliderGroup = new THREE.Group();
  public readonly visualGroup = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = [];
  public readonly dynamicColliders: DynamicBoxCollider[] = [];

  private readonly disposables: Disposable[] = [];
  private readonly fadeRegistry: SignFadeEntry[] = [];
  private readonly camForward = new THREE.Vector3();

  constructor(scene: THREE.Scene, worldGroup: THREE.Group) {
    this.colliderGroup.name = 'DrivingTrackColliders';
    this.visualGroup.name = 'DrivingTrackVisuals';

    this.buildAsphaltSurface();
    this.buildLaneMarkingsAndStartLine();
    buildTrackCurbsAndProps(this.visualGroup, this.circleColliders, this.disposables);
    this.buildGuardrails();
    this.buildEntranceSign();

    worldGroup.add(this.colliderGroup);
    scene.add(this.visualGroup);
  }

  public update(camera: THREE.PerspectiveCamera): void {
    updateZoneSignsVisibility(this.fadeRegistry, camera, this.camForward);
  }

  public dispose(): void {
    this.colliderGroup.removeFromParent();
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.fadeRegistry.length = 0;
  }

  private buildAsphaltSurface(): void {
    const t = DRIVING_TRACK;
    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x343940, polygonOffset: true, polygonOffsetFactor: -1 });
    const rampLen = t.rampEndX - t.rampStartX;
    const rampGeo = new THREE.PlaneGeometry(rampLen, t.rampHalfWidth * 2);
    const straightGeo = new THREE.PlaneGeometry(t.roadWidth, t.straightHalfLen * 2);
    const turnGeo = new THREE.RingGeometry(t.innerRadius, t.outerRadius, 28, 1, 0, Math.PI);
    this.disposables.push(asphaltMat, rampGeo, straightGeo, turnGeo);

    const addFlat = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0): void => {
      const m = new THREE.Mesh(geo, asphaltMat);
      m.rotation.x = -Math.PI / 2;
      if (rz !== 0) m.rotation.z = rz;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.visualGroup.add(m);
    };

    addFlat(rampGeo, t.rampStartX + rampLen * 0.5, 0.032, t.rampCenterZ);
    addFlat(straightGeo, t.westLineX, 0.031, t.centerZ);
    addFlat(straightGeo, t.eastLineX, 0.031, t.centerZ);
    addFlat(turnGeo, t.centerX, 0.031, t.northCenterZ, 0);
    addFlat(turnGeo, t.centerX, 0.031, t.southCenterZ, Math.PI);
  }

  private buildLaneMarkingsAndStartLine(): void {
    const t = DRIVING_TRACK;
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -2 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x161a1f, polygonOffset: true, polygonOffsetFactor: -2 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, polygonOffset: true, polygonOffsetFactor: -2 });
    const dashHGeo = new THREE.PlaneGeometry(2.6, 0.2);
    const dashVGeo = new THREE.PlaneGeometry(0.2, 2.8);
    const edgeVGeo = new THREE.PlaneGeometry(0.18, t.straightHalfLen * 2);
    const rampEdgeGeo = new THREE.PlaneGeometry(t.rampEndX - t.rampStartX - 6.5, 0.18);
    const curveDashGeo = new THREE.PlaneGeometry(0.22, 2.5);
    const sqGeo = new THREE.PlaneGeometry(1.05, 1.05);
    this.disposables.push(whiteMat, darkMat, amberMat, dashHGeo, dashVGeo, edgeVGeo, rampEdgeGeo, curveDashGeo, sqGeo);

    for (let x = t.rampStartX + 2.0; x < t.minX; x += 5.0) {
      const m = new THREE.Mesh(dashHGeo, amberMat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.042, t.rampCenterZ);
      this.visualGroup.add(m);
    }
    const rLen = t.rampEndX - t.rampStartX - 6.5;
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(rampEdgeGeo, whiteMat);
      e.rotation.x = -Math.PI / 2;
      e.position.set(t.rampStartX + rLen * 0.5, 0.042, t.rampCenterZ + side * (t.rampHalfWidth - 0.35));
      this.visualGroup.add(e);
    }
    for (let z = t.northCenterZ + 3; z <= t.southCenterZ - 3; z += 5.8) {
      for (const sx of [t.westLineX, t.eastLineX]) {
        const d = new THREE.Mesh(dashVGeo, whiteMat);
        d.rotation.x = -Math.PI / 2; d.position.set(sx, 0.041, z);
        this.visualGroup.add(d);
      }
    }
    for (const sx of [t.westLineX - 6.5, t.westLineX + 6.5, t.eastLineX - 6.5, t.eastLineX + 6.5]) {
      const e = new THREE.Mesh(edgeVGeo, whiteMat);
      e.rotation.x = -Math.PI / 2; e.position.set(sx, 0.04, t.centerZ);
      this.visualGroup.add(e);
    }
    for (const [cz, startA] of [[t.northCenterZ, Math.PI], [t.southCenterZ, 0]] as const) {
      for (let i = 1; i < 12; i += 1) {
        const a = startA + (i / 12) * Math.PI;
        const d = new THREE.Mesh(curveDashGeo, whiteMat);
        d.rotation.x = -Math.PI / 2; d.rotation.z = -a;
        d.position.set(t.centerX + Math.cos(a) * t.curveRadius, 0.041, cz + Math.sin(a) * t.curveRadius);
        this.visualGroup.add(d);
      }
    }
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 12; col += 1) {
        const m = new THREE.Mesh(sqGeo, (row + col) % 2 === 0 ? whiteMat : darkMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(t.eastLineX - 5.75 + col * 1.05, 0.044, t.centerZ - 0.55 + row * 1.05);
        this.visualGroup.add(m);
      }
    }
  }

  private buildGuardrails(): void {
    const t = DRIVING_TRACK;
    const railMat = new THREE.MeshLambertMaterial({ color: 0x9aa4ad });
    this.disposables.push(railMat);

    const addBoxWall = (name: string, w: number, h: number, d: number, x: number, z: number): void => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, railMat);
      m.name = name; m.position.set(x, h * 0.5, z); m.receiveShadow = true;
      this.colliderGroup.add(m);
      this.disposables.push(geo);
    };

    const rampWallLen = t.minX - t.rampStartX + 0.5;
    addBoxWall('RampRailN', rampWallLen, 0.9, 0.45, t.rampStartX + rampWallLen * 0.5, t.rampCenterZ - t.rampHalfWidth - 0.3);
    addBoxWall('RampRailS', rampWallLen, 0.9, 0.45, t.rampStartX + rampWallLen * 0.5, t.rampCenterZ + t.rampHalfWidth + 0.3);
    addBoxWall('TrackRailWN', 0.48, 0.95, 29.0, t.minX - 0.32, -39.7);
    addBoxWall('TrackRailWS', 0.48, 0.95, 29.0, t.minX - 0.32, -0.3);
    addBoxWall('TrackRailE', 0.48, 0.95, t.straightHalfLen * 2, t.maxX + 0.32, t.centerZ);

    const segs = 14;
    const r = t.outerRadius + 0.45;
    const segLen = (Math.PI * r) / segs + 0.35;
    const segGeo = new THREE.BoxGeometry(0.45, 0.95, segLen);
    this.disposables.push(segGeo);
    const addArc = (cz: number, startA: number): void => {
      for (let i = 0; i < segs; i += 1) {
        const a = startA + ((i + 0.5) / segs) * Math.PI;
        const cx = t.centerX + Math.cos(a) * r;
        const pz = cz + Math.sin(a) * r;
        const ry = -a;
        const m = new THREE.Mesh(segGeo, railMat);
        m.position.set(cx, 0.475, pz); m.rotation.y = ry;
        this.visualGroup.add(m);
        const cos = Math.cos(ry); const sin = Math.sin(ry);
        const hw = 0.24; const hd = segLen * 0.5;
        const hx = hw * Math.abs(cos) + hd * Math.abs(sin);
        const hz = hw * Math.abs(sin) + hd * Math.abs(cos);
        this.dynamicColliders.push({
          box: new THREE.Box3(new THREE.Vector3(cx - hx, 0, pz - hz), new THREE.Vector3(cx + hx, 1.0, pz + hz)),
          active: true, obb: { cx, cz: pz, halfW: hw, halfD: hd, cos, sin, minY: 0, maxY: 1.0 },
        });
      }
    };
    addArc(t.northCenterZ, Math.PI);
    addArc(t.southCenterZ, 0);
  }

  private buildEntranceSign(): void {
    const sign = createZoneSign('DRIVING TRACK', '#38d39f', 3.4, 0.72, 2.35, this.disposables, this.fadeRegistry);
    sign.position.set(DRIVING_TRACK.signPos.x, 0, DRIVING_TRACK.signPos.z);
    sign.rotation.y = -Math.PI * 0.5;
    this.visualGroup.add(sign);
    registerZoneSignColliders(sign, 3.4, 0.72, 2.35, this.circleColliders, this.dynamicColliders);
  }
}
