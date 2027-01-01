import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import { PARK_BENCH_SEAT_Y, PARK_BENCHES } from './ParkBenchSlots';
import { buildParkFenceAndFlowerbeds } from './ParkFence';
import { createZoneSign, registerZoneSignColliders, type Disposable, type SignFadeEntry } from './TownSignHelper';
import { MARKET_SLOTS } from './TownZones';
import type { WorldTextures } from './WorldTextures';

export interface TownBuildCtx {
  colliderGroup: THREE.Group;
  visualGroup: THREE.Group;
  circleColliders: CircleCollider[];
  dynamicColliders: DynamicBoxCollider[];
  disposables: Disposable[];
  fadeRegistry: SignFadeEntry[];
  textures: WorldTextures;
  addPad: (w: number, d: number, x: number, z: number, tex: THREE.CanvasTexture | null, color: number, y?: number) => void;
}

function addContactShadow(
  ctx: TownBuildCtx,
  geo: THREE.CircleGeometry,
  mat: THREE.MeshBasicMaterial,
  x: number,
  z: number,
  sx: number,
  sz: number,
  y = 0.052,
): void {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  if (sx !== 1 || sz !== 1) m.scale.set(sx, sz, 1);
  ctx.visualGroup.add(m);
}

/** Builds Public Park (South perimeter) with layered foliage trees, curved tiered fountain, slatted benches, and grounded sign. */
export function buildPublicPark(ctx: TownBuildCtx): void {
  ctx.addPad(34, 17, 0, 32, ctx.textures.grass, 0x8fb076, 0.022);
  ctx.addPad(28, 3.0, 0, 32, ctx.textures.sidewalk, 0xffffff, 0.038);
  ctx.addPad(3.0, 16, 0, 32, ctx.textures.sidewalk, 0xffffff, 0.04);

  const shadowGeo = new THREE.CircleGeometry(1, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x090e12, transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  ctx.disposables.push(shadowGeo, shadowMat);

  // Curved multi-tier stone fountain + solid circular collider matching stone rim
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xc2beb6 });
  const rimGeo = new THREE.TorusGeometry(2.35, 0.22, 9, 24);
  const basinGeo = new THREE.CylinderGeometry(2.35, 2.55, 0.62, 22);
  const waterGeo = new THREE.CylinderGeometry(2.15, 2.15, 0.1, 20);
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x3ea4cf, transparent: true, opacity: 0.88 });
  const pedGeo = new THREE.CylinderGeometry(0.32, 0.52, 1.35, 10);
  const bowlGeo = new THREE.CylinderGeometry(0.95, 0.28, 0.28, 16);
  const spoutGeo = new THREE.CylinderGeometry(0.08, 0.2, 0.55, 8);
  const spoutMat = new THREE.MeshLambertMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.72 });
  const topWaterGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.08, 14);
  ctx.disposables.push(stoneMat, rimGeo, basinGeo, waterGeo, waterMat, pedGeo, bowlGeo, spoutGeo, spoutMat, topWaterGeo);

  const fBase = new THREE.Mesh(basinGeo, stoneMat);
  fBase.position.set(0, 0.31, 32);
  fBase.receiveShadow = true;
  const fRim = new THREE.Mesh(rimGeo, stoneMat);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.set(0, 0.62, 32);
  const fWater = new THREE.Mesh(waterGeo, waterMat);
  fWater.position.set(0, 0.59, 32);
  const fPed = new THREE.Mesh(pedGeo, stoneMat);
  fPed.position.set(0, 0.95, 32);
  const fBowl = new THREE.Mesh(bowlGeo, stoneMat);
  fBowl.position.set(0, 1.56, 32);
  const fTopWater = new THREE.Mesh(topWaterGeo, waterMat);
  fTopWater.position.set(0, 1.66, 32);
  const fSpout = new THREE.Mesh(spoutGeo, spoutMat);
  fSpout.position.set(0, 1.98, 32);
  ctx.visualGroup.add(fBase, fRim, fWater, fPed, fBowl, fTopWater, fSpout);
  addContactShadow(ctx, shadowGeo, shadowMat, 0, 32, 2.85, 2.85, 0.048);
  ctx.circleColliders.push({ x: 0, z: 32, radius: 2.62, maxY: 2.5 });

  // Layered rounded foliage trees with cheap flat contact shadows
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.7, 8);
  const trunkMat = new THREE.MeshLambertMaterial({ map: ctx.textures.bark });
  const leafMainGeo = new THREE.IcosahedronGeometry(1.48, 1);
  const leafPuffGeo = new THREE.IcosahedronGeometry(1.02, 1);
  const leafMatA = new THREE.MeshLambertMaterial({ color: 0x3d723e });
  const leafMatB = new THREE.MeshLambertMaterial({ color: 0x4f8947 });
  ctx.disposables.push(trunkGeo, trunkMat, leafMainGeo, leafPuffGeo, leafMatA, leafMatB);

  const trees = [[-12.5, 26.5], [12.5, 26.5], [-12.5, 37.5], [12.5, 37.5], [-13.5, 32], [13.5, 32]];
  for (let i = 0; i < trees.length; i += 1) {
    const [tx, tz] = trees[i];
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 1.35, tz);
    const crown = new THREE.Mesh(leafMainGeo, i % 2 === 0 ? leafMatA : leafMatB);
    crown.position.set(tx, 3.65, tz);
    crown.scale.set(1.05, 0.88, 1.05);
    const puffA = new THREE.Mesh(leafPuffGeo, i % 2 === 0 ? leafMatB : leafMatA);
    puffA.position.set(tx + 0.82, 3.2, tz + 0.45);
    const puffB = new THREE.Mesh(leafPuffGeo, leafMatA);
    puffB.position.set(tx - 0.78, 3.15, tz - 0.35);
    ctx.visualGroup.add(trunk, crown, puffA, puffB);
    addContactShadow(ctx, shadowGeo, shadowMat, tx, tz, 1.65, 1.65, 0.036);
    ctx.circleColliders.push({ x: tx, z: tz, radius: 0.34, maxY: 3.5 });
  }

  // Park benches (solid BoxGeometry colliders + flat contact shadows, 0.46m seat top matching NPC seated pose)
  const benchGeo = new THREE.BoxGeometry(2.2, PARK_BENCH_SEAT_Y, 0.65);
  const benchMat = new THREE.MeshLambertMaterial({ color: 0x7a5236 });
  const legGeo = new THREE.BoxGeometry(0.1, 0.42, 0.56);
  const backGeo = new THREE.BoxGeometry(2.2, 0.42, 0.08);
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x2a3136 });
  ctx.disposables.push(benchGeo, benchMat, legGeo, backGeo, ironMat);

  for (let i = 0; i < PARK_BENCHES.length; i += 1) {
    const b = PARK_BENCHES[i];
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.name = `ParkBench_${i}`;
    bench.position.set(b.x, PARK_BENCH_SEAT_Y * 0.5, b.z);
    bench.receiveShadow = true;
    ctx.colliderGroup.add(bench);

    const back = new THREE.Mesh(backGeo, benchMat);
    back.position.set(b.x, PARK_BENCH_SEAT_Y + 0.24, b.z + b.backOffsetZ);
    const legL = new THREE.Mesh(legGeo, ironMat);
    legL.position.set(b.x - 0.9, 0.21, b.z);
    const legR = new THREE.Mesh(legGeo, ironMat);
    legR.position.set(b.x + 0.9, 0.21, b.z);
    ctx.visualGroup.add(back, legL, legR);
    addContactShadow(ctx, shadowGeo, shadowMat, b.x, b.z, 1.32, 0.55, 0.036);
  }

  const sign = createZoneSign('PUBLIC PARK', '#5ec478', 2.6, 0.62, 2.15, ctx.disposables, ctx.fadeRegistry);
  sign.position.set(-4.5, 0, 24.6);
  sign.rotation.y = Math.PI;
  ctx.visualGroup.add(sign);
  registerZoneSignColliders(sign, 2.6, 0.62, 2.15, ctx.circleColliders, ctx.dynamicColliders);

  buildParkFenceAndFlowerbeds(ctx.visualGroup, ctx.dynamicColliders, ctx.disposables);
}

/** Builds Market Square (North perimeter) with warm tiled plaza, awnings, stacked goods, and grounded sign. */
export function buildMarketSquare(ctx: TownBuildCtx): void {
  ctx.addPad(36, 17, 0, -32.5, ctx.textures.marketPlaza, 0xffffff, 0.028);

  const counterGeo = new THREE.BoxGeometry(5.2, 1.25, 2.2);
  const counterMat = new THREE.MeshLambertMaterial({ color: 0x875f3c });
  const trimGeo = new THREE.BoxGeometry(5.32, 0.12, 2.34);
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x5c3e27 });
  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 2.75, 7);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x423a32 });
  const awningGeo = new THREE.BoxGeometry(5.55, 0.1, 3.0);
  const crateGeo = new THREE.BoxGeometry(0.75, 0.52, 0.75);
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xb98b52 });
  const stallShadowGeo = new THREE.PlaneGeometry(5.6, 2.65);
  const stallShadowMat = new THREE.MeshBasicMaterial({
    color: 0x090e12, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  ctx.disposables.push(counterGeo, counterMat, trimGeo, trimMat, postGeo, postMat, awningGeo, crateGeo, crateMat, stallShadowGeo, stallShadowMat);

  for (let i = 0; i < MARKET_SLOTS.length - 1; i += 1) {
    const s = MARKET_SLOTS[i];
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.name = `MarketStall_${i}`;
    counter.position.set(s.x, 0.625, s.z);
    counter.receiveShadow = true;
    ctx.colliderGroup.add(counter);

    const shadow = new THREE.Mesh(stallShadowGeo, stallShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(s.x, 0.036, s.z);

    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(s.x, 1.28, s.z);
    const awningMat = new THREE.MeshLambertMaterial({ color: s.awningColor });
    ctx.disposables.push(awningMat);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(s.x, 2.72, s.z + 0.35);
    awning.rotation.x = 0.16;

    const postL = new THREE.Mesh(postGeo, postMat);
    postL.position.set(s.x - 2.38, 1.375, s.z + 0.95);
    const postR = new THREE.Mesh(postGeo, postMat);
    postR.position.set(s.x + 2.38, 1.375, s.z + 0.95);

    const crateA = new THREE.Mesh(crateGeo, crateMat);
    crateA.position.set(s.x - 1.35, 1.56, s.z + 0.1);
    const crateB = new THREE.Mesh(crateGeo, crateMat);
    crateB.position.set(s.x + 1.25, 1.56, s.z - 0.15);
    crateB.rotation.y = 0.28;
    ctx.visualGroup.add(shadow, trim, awning, postL, postR, crateA, crateB);
  }

  const sign = createZoneSign('MARKET SQUARE', '#f0b650', 2.8, 0.64, 2.25, ctx.disposables, ctx.fadeRegistry);
  sign.position.set(0, 0, -24.6);
  ctx.visualGroup.add(sign);
  registerZoneSignColliders(sign, 2.8, 0.64, 2.25, ctx.circleColliders, ctx.dynamicColliders);
}
