import * as THREE from 'three';
import { createZoneSign, type Disposable, type SignFadeEntry } from './TownSignHelper';
import { MARKET_SLOTS } from './TownZones';
import type { WorldTextures } from './WorldTextures';

export interface TownBuildCtx {
  colliderGroup: THREE.Group;
  visualGroup: THREE.Group;
  disposables: Disposable[];
  fadeRegistry: SignFadeEntry[];
  textures: WorldTextures;
  addPad: (w: number, d: number, x: number, z: number, tex: THREE.CanvasTexture | null, color: number, y?: number) => void;
}

/** Builds Public Park (South perimeter) with layered foliage trees, curved tiered fountain, slatted benches, and grounded sign. */
export function buildPublicPark(ctx: TownBuildCtx): void {
  ctx.addPad(34, 17, 0, 32, ctx.textures.grass, 0x8fb076, 0.014);
  ctx.addPad(28, 3.0, 0, 32, ctx.textures.sidewalk, 0xffffff, 0.019);
  ctx.addPad(3.0, 16, 0, 32, ctx.textures.sidewalk, 0xffffff, 0.019);

  // Curved multi-tier stone fountain
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc2beb6, roughness: 0.78, metalness: 0.05 });
  const rimGeo = new THREE.TorusGeometry(2.35, 0.22, 10, 28);
  const basinGeo = new THREE.CylinderGeometry(2.35, 2.55, 0.62, 24);
  const waterGeo = new THREE.CylinderGeometry(2.15, 2.15, 0.1, 24);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3ea4cf, roughness: 0.12, metalness: 0.28, transparent: true, opacity: 0.88 });
  const pedGeo = new THREE.CylinderGeometry(0.32, 0.52, 1.35, 12);
  const bowlGeo = new THREE.CylinderGeometry(0.95, 0.28, 0.28, 18);
  const spoutGeo = new THREE.CylinderGeometry(0.08, 0.2, 0.55, 10);
  const spoutMat = new THREE.MeshStandardMaterial({ color: 0xdff5ff, roughness: 0.15, transparent: true, opacity: 0.72 });
  ctx.disposables.push(stoneMat, rimGeo, basinGeo, waterGeo, waterMat, pedGeo, bowlGeo, spoutGeo, spoutMat);

  const fBase = new THREE.Mesh(basinGeo, stoneMat);
  fBase.position.set(0, 0.31, 32);
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  const fRim = new THREE.Mesh(rimGeo, stoneMat);
  fRim.rotation.x = Math.PI / 2;
  fRim.position.set(0, 0.62, 32);
  const fWater = new THREE.Mesh(waterGeo, waterMat);
  fWater.position.set(0, 0.59, 32);
  const fPed = new THREE.Mesh(pedGeo, stoneMat);
  fPed.position.set(0, 0.95, 32);
  fPed.castShadow = true;
  const fBowl = new THREE.Mesh(bowlGeo, stoneMat);
  fBowl.position.set(0, 1.56, 32);
  const fTopWater = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 16), waterMat);
  fTopWater.position.set(0, 1.66, 32);
  const fSpout = new THREE.Mesh(spoutGeo, spoutMat);
  fSpout.position.set(0, 1.98, 32);
  ctx.disposables.push(fTopWater.geometry);
  ctx.visualGroup.add(fBase, fRim, fWater, fPed, fBowl, fTopWater, fSpout);

  // Layered rounded foliage trees reusing shared geometries & bark texture
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.7, 9);
  const trunkMat = new THREE.MeshStandardMaterial({ map: ctx.textures.bark, roughness: 0.94 });
  const leafMainGeo = new THREE.IcosahedronGeometry(1.48, 1);
  const leafPuffGeo = new THREE.IcosahedronGeometry(1.02, 1);
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x3d723e, roughness: 0.88 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x4f8947, roughness: 0.86 });
  ctx.disposables.push(trunkGeo, trunkMat, leafMainGeo, leafPuffGeo, leafMatA, leafMatB);

  const trees = [[-12.5, 26.5], [12.5, 26.5], [-12.5, 37.5], [12.5, 37.5], [-13.5, 32], [13.5, 32]];
  for (let i = 0; i < trees.length; i += 1) {
    const [tx, tz] = trees[i];
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 1.35, tz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(leafMainGeo, i % 2 === 0 ? leafMatA : leafMatB);
    crown.position.set(tx, 3.65, tz);
    crown.scale.set(1.05, 0.88, 1.05);
    crown.castShadow = true;
    const puffA = new THREE.Mesh(leafPuffGeo, i % 2 === 0 ? leafMatB : leafMatA);
    puffA.position.set(tx + 0.82, 3.2, tz + 0.45);
    puffA.castShadow = true;
    const puffB = new THREE.Mesh(leafPuffGeo, leafMatA);
    puffB.position.set(tx - 0.78, 3.15, tz - 0.35);
    ctx.visualGroup.add(trunk, crown, puffA, puffB);
  }

  // Park benches (keep solid BoxGeometry collider footprint identical to original)
  const benchGeo = new THREE.BoxGeometry(2.2, 0.55, 0.65);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.86 });
  const legGeo = new THREE.BoxGeometry(0.1, 0.42, 0.56);
  const backGeo = new THREE.BoxGeometry(2.2, 0.38, 0.08);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a3136, roughness: 0.55, metalness: 0.55 });
  ctx.disposables.push(benchGeo, benchMat, legGeo, backGeo, ironMat);

  const benches = [[-6.5, 29.0], [6.5, 29.0], [-6.5, 35.0], [6.5, 35.0]];
  for (let i = 0; i < benches.length; i += 1) {
    const [bx, bz] = benches[i];
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.name = `ParkBench_${i}`;
    bench.position.set(bx, 0.275, bz);
    bench.castShadow = true;
    bench.receiveShadow = true;
    ctx.colliderGroup.add(bench);

    const back = new THREE.Mesh(backGeo, benchMat);
    back.position.set(bx, 0.72, bz + (bz > 32 ? 0.28 : -0.28));
    back.castShadow = true;
    const legL = new THREE.Mesh(legGeo, ironMat);
    legL.position.set(bx - 0.9, 0.21, bz);
    const legR = new THREE.Mesh(legGeo, ironMat);
    legR.position.set(bx + 0.9, 0.21, bz);
    ctx.visualGroup.add(back, legL, legR);
  }

  // Grounded compact entrance sign (height ~2.3m, no giant floating billboard)
  const sign = createZoneSign('PUBLIC PARK', '#5ec478', 2.6, 0.62, 2.15, ctx.disposables, ctx.fadeRegistry);
  sign.position.set(0, 0, 24.4);
  sign.rotation.y = Math.PI;
  ctx.visualGroup.add(sign);
}

/** Builds Market Square (North perimeter) with warm tiled plaza, awnings, stacked goods, and grounded sign. */
export function buildMarketSquare(ctx: TownBuildCtx): void {
  ctx.addPad(36, 17, 0, -32.5, ctx.textures.marketPlaza, 0xffffff, 0.015);

  const counterGeo = new THREE.BoxGeometry(5.2, 1.25, 2.2);
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x875f3c, roughness: 0.88 });
  const trimGeo = new THREE.BoxGeometry(5.32, 0.12, 2.34);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c3e27, roughness: 0.82 });
  const postGeo = new THREE.CylinderGeometry(0.075, 0.085, 2.75, 7);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x423a32, roughness: 0.72, metalness: 0.25 });
  const awningGeo = new THREE.BoxGeometry(5.55, 0.1, 3.0);
  const crateGeo = new THREE.BoxGeometry(0.75, 0.52, 0.75);
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb98b52, roughness: 0.9 });
  ctx.disposables.push(counterGeo, counterMat, trimGeo, trimMat, postGeo, postMat, awningGeo, crateGeo, crateMat);

  for (let i = 0; i < MARKET_SLOTS.length; i += 1) {
    const s = MARKET_SLOTS[i];
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.name = `MarketStall_${i}`;
    counter.position.set(s.x, 0.625, s.z);
    counter.castShadow = true;
    counter.receiveShadow = true;
    ctx.colliderGroup.add(counter);

    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(s.x, 1.28, s.z);
    const awningMat = new THREE.MeshStandardMaterial({ color: s.awningColor, roughness: 0.76 });
    ctx.disposables.push(awningMat);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(s.x, 2.72, s.z + 0.35);
    awning.rotation.x = 0.16;
    awning.castShadow = true;

    const postL = new THREE.Mesh(postGeo, postMat);
    postL.position.set(s.x - 2.38, 1.375, s.z + 0.95);
    const postR = new THREE.Mesh(postGeo, postMat);
    postR.position.set(s.x + 2.38, 1.375, s.z + 0.95);

    const crateA = new THREE.Mesh(crateGeo, crateMat);
    crateA.position.set(s.x - 1.35, 1.56, s.z + 0.1);
    const crateB = new THREE.Mesh(crateGeo, crateMat);
    crateB.position.set(s.x + 1.25, 1.56, s.z - 0.15);
    crateB.rotation.y = 0.28;
    ctx.visualGroup.add(trim, awning, postL, postR, crateA, crateB);
  }

  // Grounded compact entrance sign
  const sign = createZoneSign('MARKET SQUARE', '#f0b650', 2.8, 0.64, 2.25, ctx.disposables, ctx.fadeRegistry);
  sign.position.set(0, 0, -24.6);
  ctx.visualGroup.add(sign);
}
