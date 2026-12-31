import * as THREE from 'three';

export interface OuterCityTextureSet {
  readonly aptMap: THREE.CanvasTexture;
  readonly aptEmissive: THREE.CanvasTexture;
  readonly towerMap: THREE.CanvasTexture;
  readonly towerEmissive: THREE.CanvasTexture;
  readonly shopMap: THREE.CanvasTexture;
  readonly shopEmissive: THREE.CanvasTexture;
  readonly whMap: THREE.CanvasTexture;
  readonly whEmissive: THREE.CanvasTexture;
  readonly mallMap: THREE.CanvasTexture;
  readonly mallEmissive: THREE.CanvasTexture;
  readonly mallSign: THREE.CanvasTexture;
  readonly roofTile: THREE.CanvasTexture;
  dispose(): void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

function makeFacadePair(
  baseHex: string,
  bandHex: string,
  winHex: string,
  litHex: string,
  cols: number,
  rows: number,
  litProb: number,
  seedOffset: number,
  hasStorefront = false,
): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const [dc, d] = makeCanvas(256, 256);
  const [ec, e] = makeCanvas(256, 256);
  d.fillStyle = baseHex;
  d.fillRect(0, 0, 256, 256);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 256, 256);

  const cellW = 256 / cols;
  const cellH = 256 / rows;
  let s = 1337 + seedOffset * 97;
  const rand = (): number => { s = (s * 16807) % 2147483647; return (s & 1023) / 1023; };

  for (let r = 0; r < rows; r += 1) {
    const ry = r * cellH;
    // Horizontal slab / cornice line
    d.fillStyle = bandHex;
    d.fillRect(0, ry + cellH - 5, 256, 5);
    const isGroundShop = hasStorefront && r === rows - 1;
    for (let c = 0; c < cols; c += 1) {
      const rx = c * cellW;
      const padX = isGroundShop ? 4 : Math.max(5, cellW * 0.2);
      const padY = isGroundShop ? 8 : Math.max(6, cellH * 0.22);
      const ww = cellW - padX * 2;
      const wh = cellH - padY - (isGroundShop ? 6 : Math.max(8, cellH * 0.26));
      d.fillStyle = '#1f2833';
      d.fillRect(rx + padX - 2, ry + padY - 2, ww + 4, wh + 4);
      d.fillStyle = isGroundShop ? '#4b7fa3' : winHex;
      d.fillRect(rx + padX, ry + padY, ww, wh);
      // Subtle window mullion
      d.fillStyle = bandHex;
      d.fillRect(rx + padX + ww * 0.5 - 1, ry + padY, 2, wh);
      if (isGroundShop || rand() < litProb) {
        e.fillStyle = isGroundShop ? '#ffe2a3' : litHex;
        e.fillRect(rx + padX + 1, ry + padY + 1, ww - 2, wh - 2);
      }
    }
  }
  return { map: toTex(dc), emissive: toTex(ec) };
}

function makeMallSignTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#112233';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f5b942';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffd97d';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CITY MALL', 256, 66);
  return toTex(c);
}

function makeRoofTileTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#8b4d3e';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y + 13, 128, 3);
    const off = (y / 16) % 2 === 0 ? 0 : 12;
    for (let x = off; x < 128; x += 24) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y + 1, 20, 11);
    }
  }
  return toTex(c, 2, 2);
}

/** Creates reusable procedural CanvasTextures with paired emissive night window maps (zero external URLs). */
export function createOuterCityTextures(): OuterCityTextureSet {
  const apt = makeFacadePair('#c5cbd1', '#8d969e', '#3c5870', '#ffdc9e', 4, 4, 0.58, 1);
  const tower = makeFacadePair('#91a3b3', '#526270', '#2b4d69', '#cdefff', 5, 6, 0.62, 2);
  const shop = makeFacadePair('#d9c8b4', '#9e8b76', '#3f6278', '#ffe3a8', 3, 2, 0.65, 3, true);
  const wh = makeFacadePair('#7b8690', '#4f5961', '#384c5c', '#ffd996', 4, 2, 0.35, 4);
  const mall = makeFacadePair('#dce3e8', '#42586b', '#4d8bb0', '#fff0c2', 6, 3, 0.85, 5, true);
  const mallSign = makeMallSignTex();
  const roofTile = makeRoofTileTex();
  const all = [
    apt.map, apt.emissive, tower.map, tower.emissive, shop.map, shop.emissive,
    wh.map, wh.emissive, mall.map, mall.emissive, mallSign, roofTile,
  ];
  return {
    aptMap: apt.map, aptEmissive: apt.emissive,
    towerMap: tower.map, towerEmissive: tower.emissive,
    shopMap: shop.map, shopEmissive: shop.emissive,
    whMap: wh.map, whEmissive: wh.emissive,
    mallMap: mall.map, mallEmissive: mall.emissive,
    mallSign, roofTile,
    dispose: () => { for (let i = 0; i < all.length; i += 1) all[i].dispose(); },
  };
}
