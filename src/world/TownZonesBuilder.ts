import * as THREE from 'three';
import { createZoneSign, type Disposable } from './TownSignHelper';
import { MARKET_SLOTS } from './TownZones';

export interface TownBuildCtx {
  colliderGroup: THREE.Group;
  visualGroup: THREE.Group;
  disposables: Disposable[];
  addPad: (w: number, d: number, x: number, z: number, color: number) => void;
}

/** Builds Public Park (South perimeter) using shared geometries and materials. */
export function buildPublicPark(ctx: TownBuildCtx): void {
  ctx.addPad(34, 17, 0, 32, 0x4b7a52);
  ctx.addPad(28, 3.0, 0, 32, 0x9b9282);
  ctx.addPad(3.0, 16, 0, 32, 0x9b9282);

  const basinGeo = new THREE.CylinderGeometry(2.3, 2.5, 0.75, 16);
  const basinMat = new THREE.MeshStandardMaterial({ color: 0xb7bcc2, roughness: 0.8 });
  const waterGeo = new THREE.CylinderGeometry(1.9, 1.9, 0.14, 16);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4fa8cf, roughness: 0.15, metalness: 0.2 });
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.36, 2.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a35, roughness: 0.92 });
  const canopyGeo = new THREE.ConeGeometry(2.1, 4.4, 7);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b7a44, roughness: 0.88 });
  const benchGeo = new THREE.BoxGeometry(2.2, 0.55, 0.65);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7d5539, roughness: 0.85 });
  ctx.disposables.push(basinGeo, basinMat, waterGeo, waterMat, trunkGeo, trunkMat, canopyGeo, canopyMat, benchGeo, benchMat);

  const basin = new THREE.Mesh(basinGeo, basinMat);
  basin.position.set(0, 0.375, 32);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(0, 0.76, 32);
  ctx.visualGroup.add(basin, water);

  const trees = [[-12.5, 26.5], [12.5, 26.5], [-12.5, 37.5], [12.5, 37.5]];
  for (let i = 0; i < trees.length; i += 1) {
    const [tx, tz] = trees[i];
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 1.4, tz);
    trunk.castShadow = true;
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(tx, 4.4, tz);
    canopy.castShadow = true;
    ctx.visualGroup.add(trunk, canopy);
  }

  const benches = [[-6.5, 29.0], [6.5, 29.0], [-6.5, 35.0], [6.5, 35.0]];
  for (let i = 0; i < benches.length; i += 1) {
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.name = `ParkBench_${i}`;
    bench.position.set(benches[i][0], 0.275, benches[i][1]);
    bench.castShadow = true;
    bench.receiveShadow = true;
    ctx.colliderGroup.add(bench);
  }

  const sign = createZoneSign('PUBLIC PARK', '#5ec478', 6.4, 1.4, ctx.disposables);
  sign.position.set(0, 3.0, 24.0);
  sign.rotation.y = Math.PI;
  ctx.visualGroup.add(sign);
}

/** Builds Market Square (North perimeter, connecting seamlessly near Ration Stall). */
export function buildMarketSquare(ctx: TownBuildCtx): void {
  ctx.addPad(36, 17, 0, -32.5, 0x736c62);

  const counterGeo = new THREE.BoxGeometry(5.2, 1.25, 2.2);
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x87603e, roughness: 0.88 });
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x54483e, roughness: 0.75 });
  const awningGeo = new THREE.PlaneGeometry(5.6, 3.0);
  ctx.disposables.push(counterGeo, counterMat, postGeo, postMat, awningGeo);

  for (let i = 0; i < MARKET_SLOTS.length; i += 1) {
    const s = MARKET_SLOTS[i];
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.name = `MarketStall_${i}`;
    counter.position.set(s.x, 0.625, s.z);
    counter.castShadow = true;
    counter.receiveShadow = true;
    ctx.colliderGroup.add(counter);

    const awningMat = new THREE.MeshStandardMaterial({ color: s.awningColor, roughness: 0.8, side: THREE.DoubleSide });
    ctx.disposables.push(awningMat);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(s.x, 2.75, s.z + 0.35);
    awning.rotation.x = -Math.PI / 2 + 0.16;
    ctx.visualGroup.add(awning);

    const postL = new THREE.Mesh(postGeo, postMat);
    postL.position.set(s.x - 2.35, 1.4, s.z + 0.9);
    const postR = postL.clone();
    postR.position.x = s.x + 2.35;
    ctx.visualGroup.add(postL, postR);
  }

  const sign = createZoneSign('MARKET SQUARE', '#f0b650', 7.2, 1.5, ctx.disposables);
  sign.position.set(0, 4.1, -39.5);
  ctx.visualGroup.add(sign);
}
