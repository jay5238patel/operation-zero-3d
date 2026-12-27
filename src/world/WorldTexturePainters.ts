export function makeTexCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function sprinkleNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  seedStart: number,
  darkRgba: string,
  lightRgba: string,
  maxSize = 3,
): void {
  let seed = seedStart;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? darkRgba : lightRgba;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * maxSize, 1 + rand() * maxSize);
  }
}

export function paintStuccoWallCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeTexCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#ebe4d6';
    ctx.fillRect(0, 0, 128, 128);
    sprinkleNoise(ctx, 128, 128, 520, 307, 'rgba(130, 118, 102, 0.12)', 'rgba(255, 252, 245, 0.22)', 2.4);
    ctx.fillStyle = 'rgba(110, 102, 92, 0.2)';
    ctx.fillRect(0, 108, 128, 20);
  }
  return c;
}

export function paintOfficeFacadeCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeTexCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = '#475c70';
    ctx.fillRect(0, 0, 256, 256);
    const cw = 256 / 6;
    const rh = 256 / 4;
    for (let r = 0; r < 4; r += 1) {
      for (let col = 0; col < 6; col += 1) {
        const x = col * cw + 4;
        const y = r * rh + 10;
        const w = cw - 8;
        const h = rh - 20;
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, (r + col) % 3 === 0 ? '#7bb3d9' : '#6598bf');
        grad.addColorStop(1, '#315370');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#2c3d4c';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = 'rgba(220, 242, 255, 0.24)';
        ctx.fillRect(x + 2, y + 2, w - 4, 6);
      }
      ctx.fillStyle = '#384b5c';
      ctx.fillRect(0, r * rh, 256, 8);
    }
  }
  return c;
}

export function paintRoofTileCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeTexCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#d4c9be';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      ctx.fillStyle = 'rgba(55, 42, 34, 0.2)';
      ctx.fillRect(0, y + 13, 128, 3);
      const shift = ((y / 16) % 2) * 12;
      for (let x = shift; x < 128; x += 24) ctx.fillRect(x, y, 2, 16);
    }
  }
  return c;
}

export function paintBarkCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeTexCanvas(128, 128);
  if (ctx) {
    ctx.fillStyle = '#6b4d38';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(42, 28, 18, 0.34)' : 'rgba(132, 98, 72, 0.24)';
      ctx.fillRect(x, 0, 3 + (x % 3), 128);
    }
    sprinkleNoise(ctx, 128, 128, 220, 509, 'rgba(34, 22, 14, 0.28)', 'rgba(148, 114, 86, 0.16)', 3);
  }
  return c;
}
