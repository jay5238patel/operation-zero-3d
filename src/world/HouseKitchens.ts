import * as THREE from 'three';
import { INTERIOR_FLOOR_Y } from './EnterableFurniture';
import type { Disposable } from './TownSignHelper';

export interface HouseKitchenAssets {
  counterGeo: THREE.BoxGeometry;
  counterTopGeo: THREE.BoxGeometry;
  fridgeGeo: THREE.BoxGeometry;
  stoveBaseGeo: THREE.BoxGeometry;
  burnerGeo: THREE.CylinderGeometry;
  sinkGeo: THREE.BoxGeometry;
  faucetGeo: THREE.CylinderGeometry;
  shelfGeo: THREE.BoxGeometry;
  mugGeo: THREE.CylinderGeometry;
  plateGeo: THREE.CylinderGeometry;
  nightstandGeo: THREE.BoxGeometry;
  partitionGeo: THREE.BoxGeometry;
  bathSinkGeo: THREE.BoxGeometry;
  mirrorGeo: THREE.PlaneGeometry;
  toiletBaseGeo: THREE.BoxGeometry;
  toiletTankGeo: THREE.BoxGeometry;
  handleGeo: THREE.BoxGeometry;
  cabinetMat: THREE.MeshLambertMaterial;
  marbleMat: THREE.MeshLambertMaterial;
  fridgeMat: THREE.MeshLambertMaterial;
  steelMat: THREE.MeshLambertMaterial;
  burnerMat: THREE.MeshLambertMaterial;
  ceramicMat: THREE.MeshLambertMaterial;
  partitionMat: THREE.MeshLambertMaterial;
  mirrorMat: THREE.MeshBasicMaterial;
  mugMat: THREE.MeshLambertMaterial;
  nightstandMat: THREE.MeshLambertMaterial;
}

export function createHouseKitchenAssets(disposables: Disposable[]): HouseKitchenAssets {
  const a: HouseKitchenAssets = {
    counterGeo: new THREE.BoxGeometry(2.06, 0.82, 0.6),
    counterTopGeo: new THREE.BoxGeometry(2.12, 0.05, 0.64),
    fridgeGeo: new THREE.BoxGeometry(0.6, 1.38, 0.62),
    stoveBaseGeo: new THREE.BoxGeometry(0.64, 0.06, 0.44),
    burnerGeo: new THREE.CylinderGeometry(0.08, 0.09, 0.03, 9),
    sinkGeo: new THREE.BoxGeometry(0.5, 0.05, 0.38),
    faucetGeo: new THREE.CylinderGeometry(0.018, 0.022, 0.2, 6),
    shelfGeo: new THREE.BoxGeometry(1.5, 0.05, 0.26),
    mugGeo: new THREE.CylinderGeometry(0.045, 0.04, 0.1, 7),
    plateGeo: new THREE.CylinderGeometry(0.11, 0.09, 0.025, 9),
    nightstandGeo: new THREE.BoxGeometry(0.46, 0.48, 0.44),
    partitionGeo: new THREE.BoxGeometry(0.1, 1.82, 1.24),
    bathSinkGeo: new THREE.BoxGeometry(0.52, 0.14, 0.38),
    mirrorGeo: new THREE.PlaneGeometry(0.48, 0.56),
    toiletBaseGeo: new THREE.BoxGeometry(0.38, 0.42, 0.5),
    toiletTankGeo: new THREE.BoxGeometry(0.36, 0.44, 0.18),
    handleGeo: new THREE.BoxGeometry(0.035, 0.26, 0.035),
    cabinetMat: new THREE.MeshLambertMaterial({ color: 0x6b4d35 }),
    marbleMat: new THREE.MeshLambertMaterial({ color: 0xe6e4de }),
    fridgeMat: new THREE.MeshLambertMaterial({ color: 0xdce4ea }),
    steelMat: new THREE.MeshLambertMaterial({ color: 0x8f9ba6 }),
    burnerMat: new THREE.MeshLambertMaterial({ color: 0x262a2e }),
    ceramicMat: new THREE.MeshLambertMaterial({ color: 0xf4f7fa }),
    partitionMat: new THREE.MeshLambertMaterial({ color: 0xd6d2c8 }),
    mirrorMat: new THREE.MeshBasicMaterial({ color: 0x9ccbe0 }),
    mugMat: new THREE.MeshLambertMaterial({ color: 0xc96b45 }),
    nightstandMat: new THREE.MeshLambertMaterial({ color: 0x5c422c }),
  };
  disposables.push(...Object.values(a));
  return a;
}

/**
 * Adds a complete Mini-Kitchen (NE), bedside table (SW), and compact Bath/Wash Nook (SE)
 * inside every residential house — zero shadows on minor props, solid colliders, clear doorway & bed path.
 */
export function buildHouseKitchenAndBath(
  colliderGroup: THREE.Group,
  interiorVis: THREE.Group,
  a: HouseKitchenAssets,
  houseIndex: number,
  hx: number,
  hz: number,
): void {
  const fy = INTERIOR_FLOOR_Y;

  // --- MINI-KITCHEN (NE corner: clear of door z=-0.825 & center relax spot) ---
  const kx = hx + 1.6;
  const kz = hz - 2.58;
  const counter = new THREE.Mesh(a.counterGeo, a.cabinetMat);
  counter.name = `House${houseIndex}_KitchenCounter`;
  counter.position.set(kx, fy + 0.41, kz);
  counter.castShadow = false;
  colliderGroup.add(counter);

  const top = new THREE.Mesh(a.counterTopGeo, a.marbleMat);
  top.position.set(kx, fy + 0.845, kz);
  top.castShadow = false;
  interiorVis.add(top);

  // 2-burner gas stove (West half of counter)
  const stove = new THREE.Mesh(a.stoveBaseGeo, a.steelMat);
  stove.position.set(kx - 0.56, fy + 0.9, kz);
  const b1 = new THREE.Mesh(a.burnerGeo, a.burnerMat);
  b1.position.set(kx - 0.72, fy + 0.94, kz);
  const b2 = new THREE.Mesh(a.burnerGeo, a.burnerMat);
  b2.position.set(kx - 0.4, fy + 0.94, kz);
  interiorVis.add(stove, b1, b2);

  // Kitchen sink + faucet (East half of counter)
  const sink = new THREE.Mesh(a.sinkGeo, a.steelMat);
  sink.position.set(kx + 0.56, fy + 0.89, kz);
  const faucet = new THREE.Mesh(a.faucetGeo, a.steelMat);
  faucet.position.set(kx + 0.56, fy + 0.99, kz - 0.16);
  interiorVis.add(sink, faucet);

  // Wall shelf + mug + plate props
  const shelf = new THREE.Mesh(a.shelfGeo, a.cabinetMat);
  shelf.position.set(kx, fy + 1.62, hz - 2.78);
  const mug = new THREE.Mesh(a.mugGeo, a.mugMat);
  mug.position.set(kx - 0.42, fy + 1.695, hz - 2.76);
  const plate = new THREE.Mesh(a.plateGeo, a.ceramicMat);
  plate.position.set(kx + 0.34, fy + 1.655, hz - 2.76);
  interiorVis.add(shelf, mug, plate);

  // Solid Mini-Fridge immediately West of countertop
  const fridge = new THREE.Mesh(a.fridgeGeo, a.fridgeMat);
  fridge.name = `House${houseIndex}_Fridge`;
  fridge.position.set(hx + 0.16, fy + 0.69, kz);
  fridge.castShadow = false;
  colliderGroup.add(fridge);
  const fHandle = new THREE.Mesh(a.handleGeo, a.steelMat);
  fHandle.position.set(hx - 0.04, fy + 0.88, kz + 0.325);
  interiorVis.add(fHandle);

  // --- BEDSIDE TABLE (SW, beside bed & phone charger) ---
  const ns = new THREE.Mesh(a.nightstandGeo, a.nightstandMat);
  ns.name = `House${houseIndex}_Nightstand`;
  ns.position.set(hx - 2.66, fy + 0.24, hz + 0.95);
  ns.castShadow = false;
  colliderGroup.add(ns);

  // --- COMPACT BATHROOM / WASH NOOK (SE corner, open North entry clear of switch panel) ---
  const part = new THREE.Mesh(a.partitionGeo, a.partitionMat);
  part.name = `House${houseIndex}_BathPartition`;
  part.position.set(hx + 0.98, fy + 0.91, hz + 2.28);
  part.castShadow = false;
  colliderGroup.add(part);

  const bSink = new THREE.Mesh(a.bathSinkGeo, a.ceramicMat);
  bSink.name = `House${houseIndex}_WashSink`;
  bSink.position.set(hx + 1.66, fy + 0.78, hz + 2.66);
  bSink.castShadow = false;
  colliderGroup.add(bSink);

  const bFaucet = new THREE.Mesh(a.faucetGeo, a.steelMat);
  bFaucet.position.set(hx + 1.66, fy + 0.92, hz + 2.78);
  const mirror = new THREE.Mesh(a.mirrorGeo, a.mirrorMat);
  mirror.position.set(hx + 1.66, fy + 1.38, hz + 2.88);
  mirror.rotation.y = Math.PI;
  interiorVis.add(bFaucet, mirror);

  const tBase = new THREE.Mesh(a.toiletBaseGeo, a.ceramicMat);
  tBase.name = `House${houseIndex}_Fixture`;
  tBase.position.set(hx + 2.52, fy + 0.21, hz + 2.54);
  tBase.castShadow = false;
  colliderGroup.add(tBase);

  const tTank = new THREE.Mesh(a.toiletTankGeo, a.ceramicMat);
  tTank.position.set(hx + 2.52, fy + 0.62, hz + 2.74);
  interiorVis.add(tTank);
}
