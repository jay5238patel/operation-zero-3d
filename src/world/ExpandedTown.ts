import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import {
  buildOuterBlock,
  buildOuterSolidTrees,
  createOuterCityMaterials,
  type OuterCityMaterials,
} from './OuterBuildingsBuilder';
import { createOuterCityTextures, type OuterCityTextureSet } from './OuterCityTextures';
import { OuterEnterablesController } from './OuterShopInteriors';

export interface ExpandedBlockFootprint {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly kind: 'mall' | 'apt' | 'home' | 'warehouse';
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
 * Varied procedural outer city placements around the core town (±50m..±190m).
 * Keeps East Driving Track (x:60..128, z:-90..48) and South Airstrip/Runway (x:-125..140, z:60..140) completely clear.
 */
export const EXPANDED_CITY_BLOCKS: ReadonlyArray<ExpandedBlockFootprint> = [
  // North district (Hero City Shopping Mall + apartments, townhomes, depots)
  { x: -46, z: -78, w: 18, d: 14, kind: 'apt' },
  { x: -6, z: -80, w: 38, d: 16, kind: 'mall' },
  { x: 34, z: -78, w: 18, d: 14, kind: 'warehouse' },
  { x: -78, z: -78, w: 18, d: 16, kind: 'apt' }, { x: -44, z: -108, w: 22, d: 16, kind: 'apt' },
  { x: -10, z: -108, w: 20, d: 16, kind: 'apt' }, { x: 24, z: -108, w: 22, d: 16, kind: 'warehouse' },
  { x: 58, z: -108, w: 20, d: 14, kind: 'warehouse' },
  // West district (residential corner shops & mid-rise apartments)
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
  [-72, 52, 1.05], [-46, 48, 0.95], [-116, 86, 1.3], [-148, 86, 1.1],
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

/** Procedural outer city (enterable City Mall, Corner Shop, Apt Lobby, towers, warehouses, solid trees). */
export class ExpandedTown {
  public readonly visualGroup = new THREE.Group();
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  public readonly circleColliders: CircleCollider[] = [];
  public readonly outerEnterables = new OuterEnterablesController();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly textures: OuterCityTextureSet;
  private readonly mats: OuterCityMaterials;
  private readonly nightGlowFns: Array<(factor: number) => void> = [];
  private lastNightGlow = -1;

  constructor(scene: THREE.Scene) {
    this.visualGroup.name = 'ExpandedTownVisuals';
    this.textures = createOuterCityTextures();
    this.mats = createOuterCityMaterials(this.textures, this.disposables);
    this.buildRingRoads();
    for (let i = 0; i < EXPANDED_CITY_BLOCKS.length; i += 1) {
      buildOuterBlock(
        this.visualGroup, this.disposables, this.mats, this.dynamicColliders,
        EXPANDED_CITY_BLOCKS[i], i, (fn) => this.nightGlowFns.push(fn), this.outerEnterables,
      );
    }
    buildOuterSolidTrees(this.visualGroup, this.disposables, OUTER_TREES, this.circleColliders);
    scene.add(this.visualGroup);
    this.setNightGlow(0);
  }

  public setNightGlow(factor: number): void {
    const f = Math.round(Math.min(Math.max(factor, 0), 1) * 50) / 50;
    if (f === this.lastNightGlow) return;
    this.lastNightGlow = f;
    this.mats.apt.emissiveIntensity = 0.04 + f * 0.95;
    this.mats.tower.emissiveIntensity = 0.05 + f * 1.05;
    this.mats.shop.emissiveIntensity = 0.06 + f * 0.9;
    this.mats.warehouse.emissiveIntensity = 0.03 + f * 0.65;
    this.mats.mall.emissiveIntensity = 0.1 + f * 1.15;
    this.mats.glass.emissiveIntensity = 0.16 + f * 0.95;
    for (let i = 0; i < this.nightGlowFns.length; i += 1) this.nightGlowFns[i](f);
  }

  public dispose(): void {
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.textures.dispose();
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
}
