import * as THREE from 'three';
import {
  makeTexCanvas,
  paintBarkCanvas,
  paintOfficeFacadeCanvas,
  paintRoofTileCanvas,
  paintStuccoWallCanvas,
  sprinkleNoise,
} from './WorldTexturePainters';

function finalizeTexture(canvas: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}

/** Generates and caches lightweight procedural PBR-ready CanvasTextures for the mobile town world. */
export class WorldTextures {
  public readonly grass: THREE.CanvasTexture;
  public readonly concretePad: THREE.CanvasTexture;
  public readonly sidewalk: THREE.CanvasTexture;
  public readonly roadH: THREE.CanvasTexture;
  public readonly roadV: THREE.CanvasTexture;
  public readonly intersection: THREE.CanvasTexture;
  public readonly marketPlaza: THREE.CanvasTexture;
  public readonly stuccoWall: THREE.CanvasTexture;
  public readonly officeFacade: THREE.CanvasTexture;
  public readonly roofTile: THREE.CanvasTexture;
  public readonly bark: THREE.CanvasTexture;

  private readonly all: THREE.CanvasTexture[];

  constructor() {
    this.grass = this.buildGrass();
    this.concretePad = this.buildConcretePad();
    this.sidewalk = this.buildSidewalk();
    this.roadH = this.buildRoad(true);
    this.roadV = this.buildRoad(false);
    this.intersection = this.buildIntersection();
    this.marketPlaza = this.buildMarketPlaza();
    this.stuccoWall = finalizeTexture(paintStuccoWallCanvas(), 1, 1);
    this.officeFacade = finalizeTexture(paintOfficeFacadeCanvas(), 1, 1);
    this.roofTile = finalizeTexture(paintRoofTileCanvas(), 2, 2);
    this.bark = finalizeTexture(paintBarkCanvas(), 1, 2);
    this.all = [
      this.grass, this.concretePad, this.sidewalk, this.roadH, this.roadV, this.intersection,
      this.marketPlaza, this.stuccoWall, this.officeFacade, this.roofTile, this.bark,
    ];
  }

  public dispose(): void {
    for (let i = 0; i < this.all.length; i += 1) this.all[i].dispose();
    this.all.length = 0;
  }

  private buildGrass(): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(256, 256);
    if (ctx) {
      ctx.fillStyle = '#587846';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 28; i += 1) {
        const px = (i * 73) % 256;
        const py = (i * 137) % 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(105, 138, 72, 0.22)' : 'rgba(58, 86, 44, 0.2)';
        ctx.beginPath();
        ctx.arc(px, py, 20 + (i % 4) * 9, 0, Math.PI * 2);
        ctx.fill();
      }
      sprinkleNoise(ctx, 256, 256, 950, 17, 'rgba(38, 58, 28, 0.34)', 'rgba(134, 168, 92, 0.26)', 2.4);
    }
    return finalizeTexture(c, 36, 36);
  }

  private buildConcretePad(): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(256, 256);
    if (ctx) {
      ctx.fillStyle = '#8b8f8c';
      ctx.fillRect(0, 0, 256, 256);
      sprinkleNoise(ctx, 256, 256, 700, 41, 'rgba(58, 60, 58, 0.16)', 'rgba(220, 224, 218, 0.14)', 2.2);
      ctx.strokeStyle = 'rgba(62, 66, 64, 0.26)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 124, 124);
      ctx.strokeRect(130, 2, 124, 124);
      ctx.strokeRect(2, 130, 124, 124);
      ctx.strokeRect(130, 130, 124, 124);
    }
    return finalizeTexture(c, 7, 7);
  }

  private buildSidewalk(): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(128, 128);
    if (ctx) {
      ctx.fillStyle = '#b4b0a5';
      ctx.fillRect(0, 0, 128, 128);
      sprinkleNoise(ctx, 128, 128, 300, 88, 'rgba(90, 86, 78, 0.14)', 'rgba(240, 236, 226, 0.18)', 2);
      ctx.strokeStyle = 'rgba(85, 82, 74, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 62, 62);
      ctx.strokeRect(65, 1, 62, 62);
      ctx.strokeRect(1, 65, 62, 62);
      ctx.strokeRect(65, 65, 62, 62);
    }
    return finalizeTexture(c, 1, 1);
  }

  private buildRoad(horizontal: boolean): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(256, 256);
    if (ctx) {
      ctx.fillStyle = '#383c40';
      ctx.fillRect(0, 0, 256, 256);
      sprinkleNoise(ctx, 256, 256, 1100, 123, 'rgba(22, 24, 28, 0.34)', 'rgba(110, 116, 122, 0.18)', 2);
      ctx.fillStyle = 'rgba(20, 22, 26, 0.18)';
      if (horizontal) {
        ctx.fillRect(0, 44, 256, 36);
        ctx.fillRect(0, 176, 256, 36);
        ctx.fillStyle = 'rgba(232, 234, 228, 0.72)';
        ctx.fillRect(0, 10, 256, 6);
        ctx.fillRect(0, 240, 256, 6);
        ctx.fillStyle = 'rgba(242, 238, 220, 0.9)';
        ctx.fillRect(20, 124, 88, 8);
        ctx.fillRect(148, 124, 88, 8);
      } else {
        ctx.fillRect(44, 0, 36, 256);
        ctx.fillRect(176, 0, 36, 256);
        ctx.fillStyle = 'rgba(232, 234, 228, 0.72)';
        ctx.fillRect(10, 0, 6, 256);
        ctx.fillRect(240, 0, 6, 256);
        ctx.fillStyle = 'rgba(242, 238, 220, 0.9)';
        ctx.fillRect(124, 20, 8, 88);
        ctx.fillRect(124, 148, 8, 88);
      }
    }
    return finalizeTexture(c, 1, 1);
  }

  private buildIntersection(): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(256, 256);
    if (ctx) {
      ctx.fillStyle = '#363a3e';
      ctx.fillRect(0, 0, 256, 256);
      sprinkleNoise(ctx, 256, 256, 950, 199, 'rgba(22, 24, 28, 0.3)', 'rgba(110, 116, 122, 0.16)', 2);
      // Subtle crisp corner stop-bar edge markings (no clashing lane stripes)
      ctx.fillStyle = 'rgba(232, 234, 228, 0.45)';
      ctx.fillRect(10, 0, 6, 14);
      ctx.fillRect(240, 0, 6, 14);
      ctx.fillRect(10, 242, 6, 14);
      ctx.fillRect(240, 242, 6, 14);
      ctx.fillRect(0, 10, 14, 6);
      ctx.fillRect(0, 240, 14, 6);
      ctx.fillRect(242, 10, 14, 6);
      ctx.fillRect(242, 240, 14, 6);
    }
    return finalizeTexture(c, 1, 1);
  }

  private buildMarketPlaza(): THREE.CanvasTexture {
    const [c, ctx] = makeTexCanvas(256, 256);
    if (ctx) {
      ctx.fillStyle = '#c4a987';
      ctx.fillRect(0, 0, 256, 256);
      const colors = ['#c8ad8c', '#bfa07d', '#b89673', '#ceb496'];
      const step = 32;
      for (let y = 0; y < 256; y += step) {
        const shift = ((y / step) % 2) * (step * 0.5);
        for (let x = -step; x < 256 + step; x += step) {
          ctx.fillStyle = colors[Math.abs((x + y * 3) / step) % colors.length];
          ctx.fillRect(x + shift + 2, y + 2, step - 4, step - 4);
        }
      }
      sprinkleNoise(ctx, 256, 256, 480, 211, 'rgba(92, 68, 46, 0.14)', 'rgba(248, 236, 214, 0.14)', 2);
    }
    return finalizeTexture(c, 6, 3);
  }
}
