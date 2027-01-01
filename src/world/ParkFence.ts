import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import type { Disposable } from './TownSignHelper';

export interface FlowerbedSpot {
  readonly x: number;
  readonly z: number;
}

/** 6 decorative flowerbed planters inside the Public Park tended by Ramesh (clear of benches, fountain, gates). */
export const PARK_FLOWERBEDS: ReadonlyArray<FlowerbedSpot> = [
  { x: -10.5, z: 26.2 },
  { x: 10.5, z: 26.2 },
  { x: -10.5, z: 37.8 },
  { x: 10.5, z: 37.8 },
  { x: -4.2, z: 38.0 },
  { x: 4.2, z: 38.0 },
];

/** All 12 plant watering targets in sequence (6 park trees + 6 flowerbeds). */
export const PARK_WATER_TARGETS: ReadonlyArray<FlowerbedSpot> = [
  { x: -12.5, z: 26.5 },
  { x: -10.5, z: 26.2 },
  { x: -13.5, z: 32.0 },
  { x: -12.5, z: 37.5 },
  { x: -10.5, z: 37.8 },
  { x: -4.2, z: 38.0 },
  { x: 4.2, z: 38.0 },
  { x: 10.5, z: 37.8 },
  { x: 12.5, z: 37.5 },
  { x: 13.5, z: 32.0 },
  { x: 12.5, z: 26.5 },
  { x: 10.5, z: 26.2 },
];

/** Public Park gate openings aligned cleanly with paved walkways (4.4m wide for players & NPCs). */
export const PARK_GATES = {
  north: { x: 0, z: 23.6 },
  south: { x: 0, z: 40.4 },
  west: { x: -16.9, z: 32.0 },
  east: { x: 16.9, z: 32.0 },
} as const;

interface FenceSpan { x1: number; z1: number; x2: number; z2: number; }

const FENCE_SPANS: ReadonlyArray<FenceSpan> = [
  // North edge (gate x:-2.2..2.2)
  { x1: -16.9, z1: 23.6, x2: -2.2, z2: 23.6 },
  { x1: 2.2, z1: 23.6, x2: 16.9, z2: 23.6 },
  // South edge (gate x:-2.2..2.2)
  { x1: -16.9, z1: 40.4, x2: -2.2, z2: 40.4 },
  { x1: 2.2, z1: 40.4, x2: 16.9, z2: 40.4 },
  // West edge (gate z:29.8..34.2)
  { x1: -16.9, z1: 23.6, x2: -16.9, z2: 29.8 },
  { x1: -16.9, z1: 34.2, x2: -16.9, z2: 40.4 },
  // East edge (gate z:29.8..34.2)
  { x1: 16.9, z1: 23.6, x2: 16.9, z2: 29.8 },
  { x1: 16.9, z1: 34.2, x2: 16.9, z2: 40.4 },
];

/** Builds wrought-iron perimeter Park fencing on low stone curb with open walkway gates + 6 flowerbed planters (castShadow=false). */
export function buildParkFenceAndFlowerbeds(
  visualGroup: THREE.Group,
  dynamicColliders: DynamicBoxCollider[],
  disposables: Disposable[],
): void {
  const curbMat = new THREE.MeshLambertMaterial({ color: 0xaeb0ab });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x262e35 });
  const capMat = new THREE.MeshLambertMaterial({ color: 0x3b4852 });
  const soilMat = new THREE.MeshLambertMaterial({ color: 0x523c28 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x4b8a42 });
  const flowerMats = [
    new THREE.MeshLambertMaterial({ color: 0xf28b82 }),
    new THREE.MeshLambertMaterial({ color: 0xfcc934 }),
    new THREE.MeshLambertMaterial({ color: 0xd7aefb }),
  ];
  const postGeo = new THREE.BoxGeometry(0.14, 1.32, 0.14);
  const finialGeo = new THREE.SphereGeometry(0.08, 6, 5);
  const picketGeo = new THREE.BoxGeometry(0.04, 0.96, 0.04);
  disposables.push(curbMat, ironMat, capMat, soilMat, leafMat, ...flowerMats, postGeo, finialGeo, picketGeo);

  for (let i = 0; i < FENCE_SPANS.length; i += 1) {
    const s = FENCE_SPANS[i];
    const horizontal = Math.abs(s.z2 - s.z1) < 0.01;
    const len = horizontal ? Math.abs(s.x2 - s.x1) : Math.abs(s.z2 - s.z1);
    const cx = (s.x1 + s.x2) * 0.5;
    const cz = (s.z1 + s.z2) * 0.5;
    const w = horizontal ? len : 0.24;
    const d = horizontal ? 0.24 : len;

    const curbGeo = new THREE.BoxGeometry(w, 0.22, d);
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(cx, 0.11, cz);
    curb.castShadow = false;
    curb.receiveShadow = true;

    const railGeo = new THREE.BoxGeometry(horizontal ? len : 0.06, 0.06, horizontal ? 0.06 : len);
    const topRail = new THREE.Mesh(railGeo, ironMat);
    topRail.position.set(cx, 1.18, cz);
    const midRail = new THREE.Mesh(railGeo, ironMat);
    midRail.position.set(cx, 0.58, cz);
    visualGroup.add(curb, topRail, midRail);
    disposables.push(curbGeo, railGeo);

    // End posts & gate pillars
    for (const [px, pz] of [[s.x1, s.z1], [s.x2, s.z2]]) {
      const post = new THREE.Mesh(postGeo, capMat);
      post.position.set(px, 0.66, pz);
      const fin = new THREE.Mesh(finialGeo, ironMat);
      fin.position.set(px, 1.38, pz);
      visualGroup.add(post, fin);
    }

    // Slim wrought-iron pickets spaced every ~0.85m
    const count = Math.max(2, Math.floor(len / 0.85));
    for (let k = 1; k < count; k += 1) {
      const t = k / count;
      const pk = new THREE.Mesh(picketGeo, ironMat);
      pk.position.set(s.x1 + (s.x2 - s.x1) * t, 0.72, s.z1 + (s.z2 - s.z1) * t);
      visualGroup.add(pk);
    }

    // Solid collider matching exact fence span (leaving all 4 gates completely open)
    dynamicColliders.push({
      active: true,
      box: new THREE.Box3(
        new THREE.Vector3(cx - w * 0.5, 0, cz - d * 0.5),
        new THREE.Vector3(cx + w * 0.5, 1.35, cz + d * 0.5),
      ),
    });
  }

  // Decorative flowerbed planters around the park (castShadow = false)
  const rimGeo = new THREE.BoxGeometry(1.5, 0.24, 1.0);
  const soilGeo = new THREE.BoxGeometry(1.32, 0.06, 0.82);
  const bushGeo = new THREE.IcosahedronGeometry(0.26, 0);
  const bloomGeo = new THREE.SphereGeometry(0.085, 6, 5);
  disposables.push(rimGeo, soilGeo, bushGeo, bloomGeo);

  for (let i = 0; i < PARK_FLOWERBEDS.length; i += 1) {
    const f = PARK_FLOWERBEDS[i];
    const rim = new THREE.Mesh(rimGeo, curbMat);
    rim.position.set(f.x, 0.12, f.z);
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.set(f.x, 0.24, f.z);
    visualGroup.add(rim, soil);

    for (const bx of [-0.36, 0, 0.36]) {
      const bush = new THREE.Mesh(bushGeo, leafMat);
      bush.position.set(f.x + bx, 0.4, f.z + (bx === 0 ? -0.1 : 0.08));
      bush.scale.set(1.05, 0.82, 1.05);
      const bloom = new THREE.Mesh(bloomGeo, flowerMats[(i + (bx > 0 ? 1 : 0)) % flowerMats.length]);
      bloom.position.set(f.x + bx, 0.58, f.z + (bx === 0 ? -0.08 : 0.06));
      visualGroup.add(bush, bloom);
    }
    dynamicColliders.push({
      active: true,
      box: new THREE.Box3(
        new THREE.Vector3(f.x - 0.75, 0, f.z - 0.5),
        new THREE.Vector3(f.x + 0.75, 0.65, f.z + 0.5),
      ),
    });
  }
}
