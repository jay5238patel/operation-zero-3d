import * as THREE from 'three';
import type { CircleCollider } from '../player/PlayerCollision';
import {
  DRIVING_TRACK,
  TRACK_PARKING_APRON,
  TRACK_PARKING_BAYS,
  TRACK_SLALOM_CONES,
} from './DrivingTrackData';
import type { Disposable } from './TownSignHelper';

/** Builds corner red/white curbs, infield precision parking bays, and solid slalom cones for DrivingTrack. */
export function buildTrackCurbsAndProps(
  visualGroup: THREE.Group,
  circleColliders: CircleCollider[],
  disposables: Disposable[],
): void {
  buildCornerCurbs(visualGroup, disposables);
  buildParkingBays(visualGroup, disposables);
  buildSlalomCones(visualGroup, circleColliders, disposables);
}

function buildCornerCurbs(visualGroup: THREE.Group, disposables: Disposable[]): void {
  const t = DRIVING_TRACK;
  const redMat = new THREE.MeshLambertMaterial({ color: 0xd93b34 });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf0f3f5 });
  const curbGeo = new THREE.BoxGeometry(0.7, 0.09, 2.8);
  disposables.push(redMat, whiteMat, curbGeo);

  const addTurnCurbs = (cz: number, startAngle: number, radius: number, segs: number): void => {
    for (let i = 0; i < segs; i += 1) {
      const a = startAngle + ((i + 0.5) / segs) * Math.PI;
      const m = new THREE.Mesh(curbGeo, i % 2 === 0 ? redMat : whiteMat);
      m.position.set(t.centerX + Math.cos(a) * radius, 0.045, cz + Math.sin(a) * radius);
      m.rotation.y = -a;
      m.userData.noCollide = true;
      visualGroup.add(m);
    }
  };
  addTurnCurbs(t.northCenterZ, Math.PI, t.outerRadius + 0.1, 28);
  addTurnCurbs(t.northCenterZ, Math.PI, t.innerRadius - 0.1, 16);
  addTurnCurbs(t.southCenterZ, 0, t.outerRadius + 0.1, 28);
  addTurnCurbs(t.southCenterZ, 0, t.innerRadius - 0.1, 16);
}

function buildParkingBays(visualGroup: THREE.Group, disposables: Disposable[]): void {
  const a = TRACK_PARKING_APRON;
  const padGeo = new THREE.PlaneGeometry(a.width, a.depth);
  const padMat = new THREE.MeshLambertMaterial({ color: 0x3b4149, polygonOffset: true, polygonOffsetFactor: -1 });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(a.centerX, 0.032, a.centerZ);
  pad.receiveShadow = true;
  visualGroup.add(pad);
  disposables.push(padGeo, padMat);

  for (let i = 0; i < TRACK_PARKING_BAYS.length; i += 1) {
    const b = TRACK_PARKING_BAYS[i];
    const mat = new THREE.MeshBasicMaterial({ color: b.color, polygonOffset: true, polygonOffsetFactor: -2 });
    disposables.push(mat);
    const bars: ReadonlyArray<[number, number, number, number]> = [
      [b.w, 0.15, b.x, b.z - b.d * 0.5],
      [b.w, 0.15, b.x, b.z + b.d * 0.5],
      [0.15, b.d, b.x + b.w * 0.5, b.z],
    ];
    for (let j = 0; j < bars.length; j += 1) {
      const [bw, bd, bx, bz] = bars[j];
      const g = new THREE.PlaneGeometry(bw, bd);
      const m = new THREE.Mesh(g, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, 0.043, bz);
      visualGroup.add(m);
      disposables.push(g);
    }
  }
}

function buildSlalomCones(
  visualGroup: THREE.Group,
  circleColliders: CircleCollider[],
  disposables: Disposable[],
): void {
  const baseGeo = new THREE.BoxGeometry(0.44, 0.06, 0.44);
  const coneGeo = new THREE.ConeGeometry(0.18, 0.58, 8);
  const stripeGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.11, 8);
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x20252c });
  const coneMat = new THREE.MeshLambertMaterial({ color: 0xf57c20 });
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf4f7f9 });
  disposables.push(baseGeo, coneGeo, stripeGeo, baseMat, coneMat, stripeMat);

  for (let i = 0; i < TRACK_SLALOM_CONES.length; i += 1) {
    const [cx, cz] = TRACK_SLALOM_CONES[i];
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(cx, 0.03, cz);
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(cx, 0.32, cz);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(cx, 0.36, cz);
    visualGroup.add(base, cone, stripe);
    circleColliders.push({ x: cx, z: cz, radius: 0.24, maxY: 0.7 });
  }
}
