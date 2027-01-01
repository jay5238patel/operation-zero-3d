import * as THREE from 'three';
import type { CafeChairSlot } from '../world/MarketCafeteria';

export interface CafeTableDef {
  readonly x: number;
  readonly z: number;
}

/** 5 well-spaced outdoor Cafeteria tables inside Market Square (clear of counter z=-35.6 & curb z=-23.2). */
export const CAFE_TABLES: ReadonlyArray<CafeTableDef> = [
  { x: 8.6, z: -31.8 },
  { x: 12.2, z: -31.8 },
  { x: 15.8, z: -31.8 },
  { x: 10.2, z: -27.8 },
  { x: 14.6, z: -27.8 },
];

/** 14 sit-able chairs around the 5 Cafeteria tables (all clear of walkways and road curbs). */
export const CAFE_CHAIRS: ReadonlyArray<CafeChairSlot> = [
  // Table 0 (8.6, -31.8): 2 chairs
  { id: 'cafe_c0', label: 'Cafe Chair', x: 7.7, z: -31.8, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 7.7, exitZ: -30.8 },
  { id: 'cafe_c1', label: 'Cafe Chair', x: 9.5, z: -31.8, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 9.5, exitZ: -30.8 },
  // Table 1 (12.2, -31.8): 3 chairs
  { id: 'cafe_c2', label: 'Cafe Chair', x: 11.3, z: -31.8, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 11.3, exitZ: -30.8 },
  { id: 'cafe_c3', label: 'Cafe Chair', x: 13.1, z: -31.8, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 13.1, exitZ: -30.8 },
  { id: 'cafe_c4', label: 'Cafe Chair', x: 12.2, z: -30.9, floorY: 0, npcFacingYaw: Math.PI, exitX: 12.2, exitZ: -29.9 },
  // Table 2 (15.8, -31.8): 2 chairs
  { id: 'cafe_c5', label: 'Cafe Chair', x: 14.9, z: -31.8, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 14.9, exitZ: -30.8 },
  { id: 'cafe_c6', label: 'Cafe Chair', x: 16.7, z: -31.8, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 16.7, exitZ: -30.8 },
  // Table 3 (10.2, -27.8): 4 chairs
  { id: 'cafe_c7', label: 'Cafe Chair', x: 9.3, z: -27.8, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 9.3, exitZ: -26.8 },
  { id: 'cafe_c8', label: 'Cafe Chair', x: 11.1, z: -27.8, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 11.1, exitZ: -26.8 },
  { id: 'cafe_c9', label: 'Cafe Chair', x: 10.2, z: -28.7, floorY: 0, npcFacingYaw: 0, exitX: 10.2, exitZ: -29.7 },
  { id: 'cafe_c10', label: 'Cafe Chair', x: 10.2, z: -26.9, floorY: 0, npcFacingYaw: Math.PI, exitX: 10.2, exitZ: -25.9 },
  // Table 4 (14.6, -27.8): 3 chairs
  { id: 'cafe_c11', label: 'Cafe Chair', x: 13.7, z: -27.8, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 13.7, exitZ: -26.8 },
  { id: 'cafe_c12', label: 'Cafe Chair', x: 15.5, z: -27.8, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 15.5, exitZ: -26.8 },
  { id: 'cafe_c13', label: 'Cafe Chair', x: 14.6, z: -26.9, floorY: 0, npcFacingYaw: Math.PI, exitX: 14.6, exitZ: -25.9 },
];

export function buildCafeteriaSeatingMeshes(
  colliderGroup: THREE.Group,
  visualGroup: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  tableMat: THREE.Material,
  trimMat: THREE.Material,
  chairMat: THREE.Material,
  cupMat: THREE.Material,
): void {
  const tblGeo = new THREE.BoxGeometry(0.9, 0.74, 0.9);
  const topGeo = new THREE.BoxGeometry(1.0, 0.06, 1.0);
  const cupGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.11, 7);
  const seatGeo = new THREE.BoxGeometry(0.42, 0.44, 0.42);
  const backGeoNS = new THREE.BoxGeometry(0.42, 0.42, 0.06);
  const backGeoEW = new THREE.BoxGeometry(0.06, 0.42, 0.42);
  disposables.push(tblGeo, topGeo, cupGeo, seatGeo, backGeoNS, backGeoEW);

  for (let i = 0; i < CAFE_TABLES.length; i += 1) {
    const t = CAFE_TABLES[i];
    const base = new THREE.Mesh(tblGeo, tableMat);
    base.name = `CafeTable_${i}`;
    base.position.set(t.x, 0.37, t.z);
    base.castShadow = false;
    base.receiveShadow = true;
    colliderGroup.add(base);

    const top = new THREE.Mesh(topGeo, trimMat);
    top.position.set(t.x, 0.75, t.z);
    top.castShadow = false;
    visualGroup.add(top);

    const tCup = new THREE.Mesh(cupGeo, cupMat);
    tCup.position.set(t.x - 0.15, 0.835, t.z + 0.12);
    tCup.castShadow = false;
    visualGroup.add(tCup);
  }

  for (let i = 0; i < CAFE_CHAIRS.length; i += 1) {
    const c = CAFE_CHAIRS[i];
    const seat = new THREE.Mesh(seatGeo, chairMat);
    seat.name = `CafeChair_${i}`;
    seat.position.set(c.x, 0.22, c.z);
    seat.castShadow = false;
    colliderGroup.add(seat);

    const isEW = Math.abs(Math.sin(c.npcFacingYaw)) > 0.7;
    const back = new THREE.Mesh(isEW ? backGeoEW : backGeoNS, chairMat);
    const bx = -Math.sin(c.npcFacingYaw) * 0.18;
    const bz = -Math.cos(c.npcFacingYaw) * 0.18;
    back.position.set(c.x + bx, 0.63, c.z + bz);
    back.castShadow = false;
    visualGroup.add(back);
  }
}
