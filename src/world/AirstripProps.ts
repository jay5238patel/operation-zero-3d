import * as THREE from 'three';
import type { CircleCollider } from '../player/PlayerCollision';
import { AIRSTRIP } from './AirstripData';
import { createHangarSignTexture, createHorizonCoastTexture } from './AirstripTextures';
import type { Disposable } from './TownSignHelper';

export interface AirstripPropsHandles {
  readonly windsockPivot: THREE.Group;
  readonly edgeLampMats: THREE.MeshBasicMaterial[];
}

/** Builds walk-in Steel Hangar (solid walls + pillars, open South bay), animated windsock, runway lights, and coast ring. */
export function buildAirstripProps(
  colliderGroup: THREE.Group,
  visualGroup: THREE.Group,
  circleColliders: CircleCollider[],
  disposables: Disposable[],
): AirstripPropsHandles {
  buildHangar(colliderGroup, visualGroup, disposables);
  const windsockPivot = buildWindsock(visualGroup, circleColliders, disposables);
  const edgeLampMats = buildRunwayEdgeLights(visualGroup, disposables);
  buildHorizonCoast(visualGroup, disposables);
  return { windsockPivot, edgeLampMats };
}

function buildHangar(colliderGroup: THREE.Group, visualGroup: THREE.Group, disposables: Disposable[]): void {
  const { hangarCenterX: hx, hangarCenterZ: hz, hangarWidth: hw, hangarDepth: hd, hangarHeight: hh } = AIRSTRIP;
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x4b5d6c });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x2f3b46 });
  const beamMat = new THREE.MeshLambertMaterial({ color: 0x26313a });
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x767d84, polygonOffset: true, polygonOffsetFactor: -2 });
  const signTex = createHangarSignTexture();
  const signMat = new THREE.MeshLambertMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.22 });
  disposables.push(wallMat, roofMat, beamMat, floorMat, signTex, signMat);

  const addSolid = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.name = name; m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    colliderGroup.add(m);
    disposables.push(geo);
  };

  // Solid rear/side walls + front steel corner pillars (leaving tall 15m clear bay facing +Z)
  addSolid('HangarBackWall', hw, hh, 0.45, hx, hh * 0.5, hz - hd * 0.5, wallMat);
  addSolid('HangarLeftWall', 0.45, hh, hd, hx - hw * 0.5, hh * 0.5, hz, wallMat);
  addSolid('HangarRightWall', 0.45, hh, hd, hx + hw * 0.5, hh * 0.5, hz, wallMat);
  addSolid('HangarFrontPillarL', 1.4, hh, 0.55, hx - hw * 0.5 + 0.7, hh * 0.5, hz + hd * 0.5, beamMat);
  addSolid('HangarFrontPillarR', 1.4, hh, 0.55, hx + hw * 0.5 - 0.7, hh * 0.5, hz + hd * 0.5, beamMat);

  const roofGeo = new THREE.BoxGeometry(hw + 1.0, 0.45, hd + 1.2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(hx, hh + 0.22, hz);
  const headerGeo = new THREE.BoxGeometry(hw, 1.4, 0.5);
  const header = new THREE.Mesh(headerGeo, beamMat);
  header.position.set(hx, hh - 0.7, hz + hd * 0.5);
  const plaqueGeo = new THREE.PlaneGeometry(8.5, 1.5);
  const plaque = new THREE.Mesh(plaqueGeo, signMat);
  plaque.position.set(hx, hh - 0.65, hz + hd * 0.5 + 0.28);
  const floorGeo = new THREE.PlaneGeometry(hw - 0.6, hd - 0.4);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(hx, 0.055, hz);
  floor.receiveShadow = true;

  visualGroup.add(roof, header, plaque, floor);
  disposables.push(roofGeo, headerGeo, plaqueGeo, floorGeo);
}

function buildWindsock(visualGroup: THREE.Group, circleColliders: CircleCollider[], disposables: Disposable[]): THREE.Group {
  const { x, z } = AIRSTRIP.windsockPos;
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 6.0, 8);
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xe2e8ee });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(x, 3.0, z);
  visualGroup.add(pole);
  circleColliders.push({ x, z, radius: 0.22, maxY: 6.0 });

  const pivot = new THREE.Group();
  pivot.position.set(x, 5.85, z);
  const orangeMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b, side: THREE.DoubleSide });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf5f8fb, side: THREE.DoubleSide });
  disposables.push(poleGeo, poleMat, orangeMat, whiteMat);
  for (let i = 0; i < 5; i += 1) {
    const r0 = 0.38 - i * 0.045;
    const r1 = 0.335 - i * 0.045;
    const segGeo = new THREE.CylinderGeometry(r1, r0, 0.48, 8, 1, true);
    segGeo.rotateZ(-Math.PI / 2);
    const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? orangeMat : whiteMat);
    seg.position.set(0.32 + i * 0.47, 0, 0);
    pivot.add(seg);
    disposables.push(segGeo);
  }
  visualGroup.add(pivot);
  return pivot;
}

function buildRunwayEdgeLights(visualGroup: THREE.Group, disposables: Disposable[]): THREE.MeshBasicMaterial[] {
  const a = AIRSTRIP;
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfff6da, transparent: true, opacity: 0.65 });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x38e08e, transparent: true, opacity: 0.85 });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff4b4b, transparent: true, opacity: 0.85 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.72 });
  const lampGeo = new THREE.SphereGeometry(0.22, 6, 5);
  disposables.push(whiteMat, greenMat, redMat, amberMat, lampGeo);

  const addLamp = (lx: number, lz: number, mat: THREE.MeshBasicMaterial): void => {
    const m = new THREE.Mesh(lampGeo, mat);
    m.position.set(lx, 0.24, lz);
    visualGroup.add(m);
  };
  for (let x = a.runwayMinX + 4; x <= a.runwayMaxX - 4; x += 14) {
    addLamp(x, a.runwayMinZ + 0.35, whiteMat);
    addLamp(x, a.runwayMaxZ - 0.35, whiteMat);
  }
  for (let z = a.runwayMinZ + 2; z <= a.runwayMaxZ - 2; z += 3.0) {
    addLamp(a.runwayMinX + 0.5, z, greenMat);
    addLamp(a.runwayMaxX - 0.5, z, redMat);
  }
  for (let x = a.apronMinX + 2; x <= a.apronMaxX - 2; x += 12) addLamp(x, a.apronMinZ + 0.5, amberMat);
  return [whiteMat, greenMat, redMat, amberMat];
}

function buildHorizonCoast(visualGroup: THREE.Group, disposables: Disposable[]): void {
  const coastTex = createHorizonCoastTexture();
  const coastGeo = new THREE.RingGeometry(245, 580, 36);
  const coastMat = new THREE.MeshBasicMaterial({ map: coastTex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  const coast = new THREE.Mesh(coastGeo, coastMat);
  coast.rotation.x = -Math.PI / 2;
  coast.position.y = 0.008;
  visualGroup.add(coast);
  disposables.push(coastTex, coastGeo, coastMat);
}
