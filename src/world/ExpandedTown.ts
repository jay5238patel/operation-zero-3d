import * as THREE from 'three';

export interface ExpandedBlockFootprint {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly kind: 'apt' | 'home' | 'warehouse';
}

export interface OuterRoadSegment {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

/** Outer ring road segments around the core town (leaving Driving Track & South Airstrip open). */
export const OUTER_RING_ROADS: ReadonlyArray<OuterRoadSegment> = [
  { x: -16, z: -60, w: 120, d: 8 },  // North ring boulevard
  { x: -64, z: -2, w: 8, d: 124 },   // West ring boulevard
  { x: -24, z: 56, w: 88, d: 8 },    // SW ring connector (stops clear of apron)
  { x: 54, z: -40, w: 8, d: 44 },    // NE ring leg (north of track ramp)
  { x: 54, z: 22, w: 8, d: 76 },     // SE ring leg (south of track ramp, stops clear of runway)
];

/**
 * Lightweight city block placements around the core town (±50m..±190m).
 * Keeps East Driving Track (x:60..128, z:-90..48) and South Airstrip/Runway (x:-125..140, z:60..140) completely clear.
 */
export const EXPANDED_CITY_BLOCKS: ReadonlyArray<ExpandedBlockFootprint> = [
  // North district (apartments & townhomes)
  { x: -46, z: -78, w: 18, d: 14, kind: 'apt' }, { x: -20, z: -78, w: 20, d: 14, kind: 'apt' },
  { x: 8, z: -78, w: 16, d: 12, kind: 'home' }, { x: 34, z: -78, w: 18, d: 14, kind: 'warehouse' },
  { x: -78, z: -78, w: 18, d: 16, kind: 'apt' }, { x: -44, z: -108, w: 22, d: 16, kind: 'apt' },
  { x: -10, z: -108, w: 20, d: 16, kind: 'apt' }, { x: 24, z: -108, w: 22, d: 16, kind: 'warehouse' },
  { x: 58, z: -108, w: 20, d: 14, kind: 'warehouse' },
  // West district (residential & mid-rise apartments)
  { x: -84, z: -44, w: 16, d: 18, kind: 'apt' }, { x: -84, z: -16, w: 14, d: 14, kind: 'home' },
  { x: -84, z: 12, w: 14, d: 14, kind: 'home' }, { x: -84, z: 40, w: 16, d: 18, kind: 'apt' },
  { x: -116, z: -48, w: 20, d: 18, kind: 'apt' }, { x: -116, z: -14, w: 18, d: 16, kind: 'apt' },
  { x: -116, z: 20, w: 18, d: 16, kind: 'home' }, { x: -116, z: 54, w: 20, d: 18, kind: 'warehouse' },
  { x: -152, z: -28, w: 22, d: 18, kind: 'warehouse' }, { x: -152, z: 14, w: 20, d: 16, kind: 'apt' },
  // SW & Far-SE clusters (outside runway approaches & clear of apron)
  { x: -56, z: 72, w: 18, d: 14, kind: 'home' }, { x: -84, z: 72, w: 16, d: 14, kind: 'home' },
  { x: 74, z: 68, w: 20, d: 16, kind: 'warehouse' }, { x: 108, z: 68, w: 18, d: 14, kind: 'warehouse' },
  { x: -36, z: 158, w: 20, d: 14, kind: 'home' }, { x: 14, z: 158, w: 22, d: 14, kind: 'warehouse' },
  { x: 64, z: 158, w: 18, d: 14, kind: 'home' },
  // Far East industrial beyond Driving Track
  { x: 148, z: -48, w: 22, d: 18, kind: 'warehouse' }, { x: 148, z: -10, w: 20, d: 18, kind: 'warehouse' },
  { x: 148, z: 26, w: 22, d: 16, kind: 'apt' },
];

const OUTER_TREES: ReadonlyArray<readonly [number, number, number]> = [
  [-58, -94, 1.2], [-30, -94, 1.0], [2, -94, 1.15], [46, -94, 1.1],
  [-98, -60, 1.25], [-98, -28, 1.05], [-98, 2, 1.1], [-98, 30, 1.2], [-98, 56, 1.0],
  [-134, -40, 1.2], [-134, 4, 1.15], [-134, 44, 1.1],
  [-68, 52, 1.05], [-46, 52, 0.95], [-116, 86, 1.3], [-148, 86, 1.1],
  [66, -78, 1.15], [88, -96, 1.2], [134, -76, 1.1], [136, 48, 1.15],
  [66, 50, 1.0], [126, 68, 1.1], [-66, 142, 1.2], [0, 142, 1.0],
  [52, 142, 1.1], [120, 142, 1.25], [-164, -76, 1.35], [-168, 56, 1.3],
  [172, -72, 1.3], [176, 8, 1.2], [172, 54, 1.25], [20, -142, 1.35],
  [-48, -142, 1.2], [-108, -138, 1.25], [82, -138, 1.2],
  // Scenic perimeter windbreak ring near ±240m..±320m
  [-240, -180, 1.6], [-210, -230, 1.5], [-110, -245, 1.6], [0, -250, 1.7], [110, -240, 1.5],
  [215, -210, 1.6], [245, -110, 1.55], [250, 10, 1.6], [245, 130, 1.5], [210, 220, 1.6],
  [90, 240, 1.5], [-30, 245, 1.65], [-150, 235, 1.55], [-235, 175, 1.6], [-255, 50, 1.6],
  [-250, -70, 1.55],
];

const DUMMY = new THREE.Object3D();
const COLOR = new THREE.Color();

/** Lightweight instanced surrounding city blocks, ring roads, and perimeter trees (zero dynamic shadows). */
export class ExpandedTown {
  public readonly visualGroup = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.visualGroup.name = 'ExpandedTownVisuals';
    this.buildRingRoads();
    this.buildOuterBlocks();
    this.buildOuterTrees();
    scene.add(this.visualGroup);
  }

  public dispose(): void {
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }

  private buildRingRoads(): void {
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x3b4046, polygonOffset: true, polygonOffsetFactor: -1 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe6e8e0, polygonOffset: true, polygonOffsetFactor: -2 });
    const roadGeo = new THREE.PlaneGeometry(1, 1);
    const dashGeo = new THREE.PlaneGeometry(1, 1);
    this.disposables.push(roadMat, dashMat, roadGeo, dashGeo);

    for (let i = 0; i < OUTER_RING_ROADS.length; i += 1) {
      const r = OUTER_RING_ROADS[i];
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(r.x, 0.025, r.z);
      road.scale.set(r.w, r.d, 1);
      road.receiveShadow = false;
      road.castShadow = false;
      this.visualGroup.add(road);

      const horiz = r.w > r.d;
      const line = new THREE.Mesh(dashGeo, dashMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(r.x, 0.032, r.z);
      line.scale.set(horiz ? r.w - 4 : 0.22, horiz ? 0.22 : r.d - 4, 1);
      this.visualGroup.add(line);
    }
  }

  private buildOuterBlocks(): void {
    const n = EXPANDED_CITY_BLOCKS.length;
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.BoxGeometry(1.04, 0.14, 1.04);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x5c6670 });
    this.disposables.push(bodyGeo, roofGeo, bodyMat, roofMat);

    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, n);
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, n);
    bodies.castShadow = false; bodies.receiveShadow = false;
    roofs.castShadow = false; roofs.receiveShadow = false;

    const aptColors = [0xc9d0d6, 0xd8cfc2, 0xbec8d1, 0xd4c6b8];
    const homeColors = [0xdfd5c5, 0xd5dcd4, 0xe2d2c0];
    const whColors = [0x7e8a94, 0x707d87, 0x89847c];

    for (let i = 0; i < n; i += 1) {
      const b = EXPANDED_CITY_BLOCKS[i];
      const h = b.kind === 'apt' ? 10.5 + (i % 3) * 3.8 : b.kind === 'warehouse' ? 6.8 + (i % 2) * 1.4 : 4.6 + (i % 2) * 1.2;
      DUMMY.position.set(b.x, h * 0.5, b.z);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(b.w, h, b.d);
      DUMMY.updateMatrix();
      bodies.setMatrixAt(i, DUMMY.matrix);

      const pal = b.kind === 'apt' ? aptColors : b.kind === 'home' ? homeColors : whColors;
      COLOR.setHex(pal[i % pal.length]);
      bodies.setColorAt(i, COLOR);

      DUMMY.position.set(b.x, h + 0.08, b.z);
      DUMMY.scale.set(b.w, 1, b.d);
      DUMMY.updateMatrix();
      roofs.setMatrixAt(i, DUMMY.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    this.visualGroup.add(bodies, roofs);
  }

  private buildOuterTrees(): void {
    const n = OUTER_TREES.length;
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.9, 0);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c432c });
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x457941 });
    this.disposables.push(trunkGeo, crownGeo, trunkMat, crownMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, n);
    trunks.castShadow = false; trunks.receiveShadow = false;
    crowns.castShadow = false; crowns.receiveShadow = false;

    for (let i = 0; i < n; i += 1) {
      const [tx, tz, sc] = OUTER_TREES[i];
      DUMMY.position.set(tx, 1.5 * sc, tz);
      DUMMY.rotation.set(0, i * 0.7, 0);
      DUMMY.scale.set(sc, sc, sc);
      DUMMY.updateMatrix();
      trunks.setMatrixAt(i, DUMMY.matrix);

      DUMMY.position.set(tx, 4.1 * sc, tz);
      DUMMY.scale.set(sc * 1.15, sc * 0.92, sc * 1.15);
      DUMMY.updateMatrix();
      crowns.setMatrixAt(i, DUMMY.matrix);
      COLOR.setHex(i % 2 === 0 ? 0x457941 : 0x558d4d);
      crowns.setColorAt(i, COLOR);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.visualGroup.add(trunks, crowns);
  }
}
