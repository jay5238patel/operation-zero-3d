import * as THREE from 'three';
import { NPC_ROSTER } from '../npcs/NPCRoster';
import type { Disposable } from './TownSignHelper';

export interface HouseSharedLampAssets {
  rodGeo: THREE.CylinderGeometry;
  shadeGeo: THREE.ConeGeometry;
  bulbGeo: THREE.SphereGeometry;
  plaqueGeo: THREE.BoxGeometry;
  faceGeo: THREE.PlaneGeometry;
  fixtureMat: THREE.MeshLambertMaterial;
  shadeMat: THREE.MeshLambertMaterial;
  bulbMat: THREE.MeshBasicMaterial;
  plaqueBackMat: THREE.MeshLambertMaterial;
}

export function createHouseLampAssets(disposables: Disposable[]): HouseSharedLampAssets {
  const assets: HouseSharedLampAssets = {
    rodGeo: new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6),
    shadeGeo: new THREE.ConeGeometry(0.28, 0.2, 10, 1, true),
    bulbGeo: new THREE.SphereGeometry(0.125, 10, 8),
    plaqueGeo: new THREE.BoxGeometry(1.94, 0.31, 0.05),
    faceGeo: new THREE.PlaneGeometry(1.86, 0.25),
    fixtureMat: new THREE.MeshLambertMaterial({ color: 0x2a2f35 }),
    shadeMat: new THREE.MeshLambertMaterial({ color: 0x6b5638, side: THREE.DoubleSide }),
    bulbMat: new THREE.MeshBasicMaterial({ color: 0xfff2c2 }),
    plaqueBackMat: new THREE.MeshLambertMaterial({ color: 0x16202a }),
  };
  disposables.push(...Object.values(assets));
  return assets;
}

/** Builds a visible ceiling pendant lamp fixture with its own toggleable self-lit warm bulb (#fff2c2). */
export function buildIndoorCeilingLamp(
  visualGroup: THREE.Group,
  assets: HouseSharedLampAssets,
  disposables: Disposable[],
  hx: number,
  hz: number,
): THREE.MeshBasicMaterial {
  const lx = hx - 1.15;
  const rod = new THREE.Mesh(assets.rodGeo, assets.fixtureMat);
  rod.position.set(lx, 3.88, hz);

  const shade = new THREE.Mesh(assets.shadeGeo, assets.shadeMat);
  shade.position.set(lx, 3.56, hz);

  const bulbMat = assets.bulbMat.clone();
  disposables.push(bulbMat);
  const bulb = new THREE.Mesh(assets.bulbGeo, bulbMat);
  bulb.position.set(lx, 3.47, hz);

  visualGroup.add(rod, shade, bulb);
  return bulbMat;
}

/** Returns exact uppercase resident display text from NPC_ROSTER for a house index (e.g. "ROHAN & VIKRAM"). */
export function getHouseResidentLabel(houseIndex: number): string {
  const names: string[] = [];
  for (let i = 0; i < NPC_ROSTER.length; i += 1) {
    if (NPC_ROSTER[i].homeIndex === houseIndex) {
      names.push(NPC_ROSTER[i].name.split(' ')[0].toUpperCase());
    }
  }
  if (names.length === 0) return `HOUSE #${houseIndex + 1}`;
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** Mounts a high-contrast self-lit Door Nameplate above a house front door, readable even at 2:00 AM. */
export function buildHouseDoorNameplate(
  visualGroup: THREE.Group,
  assets: HouseSharedLampAssets,
  disposables: Disposable[],
  houseIndex: number,
  hx: number,
  hz: number,
): void {
  const label = getHouseResidentLabel(houseIndex);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0e1722';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#f5cb6e';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = '#f5cb6e';
    ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HOUSE #${houseIndex + 1}`, canvas.width * 0.5, 22);

    ctx.fillStyle = '#fff8e2';
    const fontSize = label.length > 22 ? 22 : label.length > 16 ? 26 : 30;
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(label, canvas.width * 0.5, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  disposables.push(tex, faceMat);

  const plaque = new THREE.Mesh(assets.plaqueGeo, assets.plaqueBackMat);
  plaque.position.set(hx + 3.33, 3.22, hz);
  plaque.rotation.y = Math.PI / 2;

  const face = new THREE.Mesh(assets.faceGeo, faceMat);
  face.position.set(hx + 3.362, 3.22, hz);
  face.rotation.y = Math.PI / 2;

  visualGroup.add(plaque, face);
}
