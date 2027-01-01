import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import type { ExpandedBlockFootprint } from './ExpandedTown';
import { buildMallSignGlowPool } from './LightGlows';
import type { OuterCityTextureSet } from './OuterCityTextures';

type Disposable = { dispose: () => void };

export interface OuterCityMaterials {
  readonly apt: THREE.MeshLambertMaterial;
  readonly tower: THREE.MeshLambertMaterial;
  readonly shop: THREE.MeshLambertMaterial;
  readonly warehouse: THREE.MeshLambertMaterial;
  readonly mall: THREE.MeshLambertMaterial;
  readonly trim: THREE.MeshLambertMaterial;
  readonly awningRed: THREE.MeshLambertMaterial;
  readonly awningBlue: THREE.MeshLambertMaterial;
  readonly awningGreen: THREE.MeshLambertMaterial;
  readonly roofTile: THREE.MeshLambertMaterial;
  readonly acUnit: THREE.MeshLambertMaterial;
  readonly glass: THREE.MeshPhongMaterial;
  readonly mallSignMat: THREE.MeshBasicMaterial;
  readonly tankMat: THREE.MeshLambertMaterial;
  readonly emissiveMats: Array<THREE.MeshLambertMaterial | THREE.MeshPhongMaterial>;
}

export function createOuterCityMaterials(tex: OuterCityTextureSet, disposables: Disposable[]): OuterCityMaterials {
  const apt = new THREE.MeshLambertMaterial({ map: tex.aptMap, emissive: 0xffffff, emissiveMap: tex.aptEmissive, emissiveIntensity: 0.08 });
  const tower = new THREE.MeshLambertMaterial({ map: tex.towerMap, emissive: 0xffffff, emissiveMap: tex.towerEmissive, emissiveIntensity: 0.08 });
  const shop = new THREE.MeshLambertMaterial({ map: tex.shopMap, emissive: 0xffffff, emissiveMap: tex.shopEmissive, emissiveIntensity: 0.08 });
  const warehouse = new THREE.MeshLambertMaterial({ map: tex.whMap, emissive: 0xffffff, emissiveMap: tex.whEmissive, emissiveIntensity: 0.06 });
  const mall = new THREE.MeshLambertMaterial({ map: tex.mallMap, emissive: 0xffffff, emissiveMap: tex.mallEmissive, emissiveIntensity: 0.14 });
  const trim = new THREE.MeshLambertMaterial({ color: 0x3b4652 });
  const awningRed = new THREE.MeshLambertMaterial({ color: 0xb8463e });
  const awningBlue = new THREE.MeshLambertMaterial({ color: 0x326a8f });
  const awningGreen = new THREE.MeshLambertMaterial({ color: 0x3b7a57 });
  const roofTile = new THREE.MeshLambertMaterial({ map: tex.roofTile, color: 0xd9a08a });
  const acUnit = new THREE.MeshLambertMaterial({ color: 0x9aa4ad });
  const glass = new THREE.MeshPhongMaterial({ color: 0x62a3cc, emissive: 0xffe4a8, emissiveIntensity: 0.22, specular: 0xc2e7ff, shininess: 95 });
  const mallSignMat = new THREE.MeshBasicMaterial({ map: tex.mallSign });
  const tankMat = new THREE.MeshLambertMaterial({ color: 0x5c6873 });
  const all: Disposable[] = [apt, tower, shop, warehouse, mall, trim, awningRed, awningBlue, awningGreen, roofTile, acUnit, glass, mallSignMat, tankMat];
  disposables.push(...all);
  return {
    apt, tower, shop, warehouse, mall, trim, awningRed, awningBlue, awningGreen,
    roofTile, acUnit, glass, mallSignMat, tankMat,
    emissiveMats: [apt, tower, shop, warehouse, mall, glass],
  };
}

function addBox(
  parent: THREE.Group, disposables: Disposable[],
  w: number, h: number, d: number, x: number, y: number, z: number,
  mat: THREE.Material, ry = 0,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (ry !== 0) m.rotation.y = ry;
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  disposables.push(geo);
  return m;
}

function pushBoxCollider(list: DynamicBoxCollider[], cx: number, cz: number, w: number, h: number, d: number): void {
  list.push({
    active: true,
    box: new THREE.Box3(
      new THREE.Vector3(cx - w * 0.5, 0, cz - d * 0.5),
      new THREE.Vector3(cx + w * 0.5, h, cz + d * 0.5),
    ),
  });
}

import { buildEnterableCityMall } from './MallInterior';
import { buildEnterableApartmentLobby, buildEnterableCornerShop, type OuterEnterablesController } from './OuterShopInteriors';

/** Builds the hero multi-story enterable City Shopping Mall with signs, glass storefront, awning, pillars, rooftop AC, & parking bays. */
export function buildCityMall(
  group: THREE.Group, disposables: Disposable[], mats: OuterCityMaterials,
  colliders: DynamicBoxCollider[], b: ExpandedBlockFootprint,
  onGlowCreated?: (fn: (factor: number) => void) => void,
  outerCtrl?: OuterEnterablesController,
): void {
  const h = 11.4;
  const frontZ = b.z + b.d * 0.5;
  if (outerCtrl) {
    buildEnterableCityMall(group, disposables, mats, colliders, b, outerCtrl.doors, outerCtrl.cullEntries);
  } else {
    addBox(group, disposables, b.w, h, b.d, b.x, h * 0.5, b.z, mats.mall);
    addBox(group, disposables, b.w + 0.8, 0.9, b.d + 0.8, b.x, h + 0.45, b.z, mats.trim);
    addBox(group, disposables, b.w * 0.65, 3.8, 0.35, b.x, 1.9, frontZ + 0.14, mats.glass);
    addBox(group, disposables, b.w * 0.72, 0.45, 3.4, b.x, 4.1, frontZ + 1.65, mats.trim);
    for (const px of [-b.w * 0.3, -b.w * 0.1, b.w * 0.1, b.w * 0.3]) {
      addBox(group, disposables, 0.55, 4.1, 0.55, b.x + px, 2.05, frontZ + 2.95, mats.trim);
    }
    pushBoxCollider(colliders, b.x, b.z, b.w, h, b.d);
  }
  // Glowing CITY MALL signs (front South fascia + elevated rooftop billboard)
  const signGeo = new THREE.PlaneGeometry(14.5, 3.4);
  const frontSign = new THREE.Mesh(signGeo, mats.mallSignMat);
  frontSign.position.set(b.x, 7.6, frontZ + 0.18);
  const roofSign = new THREE.Mesh(signGeo, mats.mallSignMat);
  roofSign.position.set(b.x, h + 2.55, frontZ - 0.5);
  group.add(frontSign, roofSign);
  disposables.push(signGeo);
  addBox(group, disposables, 14.9, 3.8, 0.5, b.x, h + 2.55, frontZ - 0.78, mats.trim);
  // Rooftop AC units
  addBox(group, disposables, 3.2, 1.3, 2.2, b.x - 10, h + 1.2, b.z, mats.acUnit);
  addBox(group, disposables, 3.2, 1.3, 2.2, b.x + 10, h + 1.2, b.z, mats.acUnit);

  // Paved exterior parking apron with bay stripes (South of mall, North of ring road z=-64)
  const apronGeo = new THREE.PlaneGeometry(b.w + 6, 7.2);
  const apronMat = new THREE.MeshLambertMaterial({ color: 0x3b4147, polygonOffset: true, polygonOffsetFactor: -1 });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(b.x, 0.028, frontZ + 4.1);
  group.add(apron);
  const lineGeo = new THREE.PlaneGeometry(0.18, 4.2);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe6e8e0, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let x = b.x - 16; x <= b.x + 16; x += 4) {
    const l = new THREE.Mesh(lineGeo, lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.036, frontZ + 4.8);
    group.add(l);
  }
  disposables.push(apronGeo, apronMat, lineGeo, lineMat);
  const mallGlow = buildMallSignGlowPool(group, b.x, frontZ, b.w, disposables);
  onGlowCreated?.((f) => mallGlow.setNightGlow(f));
}

/** Builds procedural apartment/office tower, corner shop/house, or commercial warehouse with solid AABB collider. */
export function buildOuterBlock(
  group: THREE.Group, disposables: Disposable[], mats: OuterCityMaterials,
  colliders: DynamicBoxCollider[], b: ExpandedBlockFootprint, index: number,
  onGlowCreated?: (fn: (factor: number) => void) => void,
  outerCtrl?: OuterEnterablesController,
): void {
  if (b.kind === 'mall') { buildCityMall(group, disposables, mats, colliders, b, onGlowCreated, outerCtrl); return; }
  if (outerCtrl && b.x === -84 && b.z === -16 && b.kind === 'home') {
    buildEnterableCornerShop(group, disposables, mats, colliders, b, outerCtrl.doors, outerCtrl.cullEntries);
    return;
  }
  if (outerCtrl && b.x === -46 && b.z === -78 && b.kind === 'apt') {
    buildEnterableApartmentLobby(group, disposables, mats, colliders, b, outerCtrl.doors, outerCtrl.cullEntries);
    return;
  }

  const awnings = [mats.awningRed, mats.awningBlue, mats.awningGreen];
  const awningMat = awnings[index % awnings.length];

  if (b.kind === 'apt') {
    const isTower = index % 2 === 0;
    const h = isTower ? 13.5 + (index % 3) * 2.8 : 10.2 + (index % 2) * 3.0;
    addBox(group, disposables, b.w, h, b.d, b.x, h * 0.5, b.z, isTower ? mats.tower : mats.apt);
    // Horizontal floor cornice bands & rooftop parapet
    addBox(group, disposables, b.w + 0.55, 0.38, b.d + 0.55, b.x, h * 0.5, b.z, mats.trim);
    addBox(group, disposables, b.w + 0.65, 0.65, b.d + 0.65, b.x, h + 0.32, b.z, mats.trim);
    // Rooftop water tank / stairwell penthouse
    addBox(group, disposables, 3.0, 2.1, 2.6, b.x + (index % 2 === 0 ? -3 : 3), h + 1.4, b.z, mats.acUnit);
    if (isTower) addBox(group, disposables, 1.8, 1.6, 1.8, b.x + 2.5, h + 1.15, b.z - 2.2, mats.tankMat);
    pushBoxCollider(colliders, b.x, b.z, b.w, h, b.d);
  } else if (b.kind === 'home') {
    const h = 5.4 + (index % 2) * 1.4;
    addBox(group, disposables, b.w, h, b.d, b.x, h * 0.5, b.z, mats.shop);
    const roofGeo = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, 2.4, 4);
    const roof = new THREE.Mesh(roofGeo, mats.roofTile);
    roof.position.set(b.x, h + 1.18, b.z);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d));
    group.add(roof);
    disposables.push(roofGeo);
    // Storefront awning facing nearest inner street
    const dirZ = b.z < 0 ? 1 : -1;
    addBox(group, disposables, b.w * 0.62, 0.24, 1.75, b.x, 2.75, b.z + dirZ * (b.d * 0.5 + 0.8), awningMat);
    pushBoxCollider(colliders, b.x, b.z, b.w, h, b.d);
  } else {
    const h = 6.8 + (index % 2) * 1.5;
    addBox(group, disposables, b.w, h, b.d, b.x, h * 0.5, b.z, mats.warehouse);
    addBox(group, disposables, b.w + 0.45, 0.55, b.d + 0.45, b.x, h + 0.26, b.z, mats.trim);
    addBox(group, disposables, 4.4, 3.2, 0.25, b.x, 1.6, b.z + b.d * 0.5 + 0.05, mats.acUnit);
    addBox(group, disposables, 2.2, 1.0, 1.8, b.x - 3.5, h + 0.85, b.z, mats.tankMat);
    pushBoxCollider(colliders, b.x, b.z, b.w, h, b.d);
  }
}

/** Builds layered low-poly trees with solid circular trunk colliders (castShadow = false for mobile FPS). */
export function buildOuterSolidTrees(
  group: THREE.Group, disposables: Disposable[],
  trees: ReadonlyArray<readonly [number, number, number]>,
  circles: CircleCollider[],
): void {
  const n = trees.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.1, 6);
  const crownLoGeo = new THREE.IcosahedronGeometry(1.95, 0);
  const crownHiGeo = new THREE.IcosahedronGeometry(1.38, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c432c });
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x457941 });
  disposables.push(trunkGeo, crownLoGeo, crownHiGeo, trunkMat, crownMat);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
  const crownsLo = new THREE.InstancedMesh(crownLoGeo, crownMat, n);
  const crownsHi = new THREE.InstancedMesh(crownHiGeo, crownMat, n);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < n; i += 1) {
    const [tx, tz, sc] = trees[i];
    dummy.position.set(tx, 1.55 * sc, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.85 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    dummy.updateMatrix();
    crownsLo.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x3d733a : 0x4d8746);
    crownsLo.setColorAt(i, color);

    dummy.position.set(tx + 0.35 * sc, 5.1 * sc, tz - 0.25 * sc);
    dummy.scale.set(sc * 0.95, sc * 0.82, sc * 0.95);
    dummy.updateMatrix();
    crownsHi.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x53944c : 0x437c3f);
    crownsHi.setColorAt(i, color);

    circles.push({ x: tx, z: tz, radius: 0.38 * sc, maxY: 4.5 * sc });
  }
  trunks.instanceMatrix.needsUpdate = true;
  crownsLo.instanceMatrix.needsUpdate = true;
  crownsHi.instanceMatrix.needsUpdate = true;
  if (crownsLo.instanceColor) crownsLo.instanceColor.needsUpdate = true;
  if (crownsHi.instanceColor) crownsHi.instanceColor.needsUpdate = true;
  group.add(trunks, crownsLo, crownsHi);
}
