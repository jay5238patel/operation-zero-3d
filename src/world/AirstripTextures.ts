import * as THREE from 'three';

/** Creates a crisp CanvasTexture for Runway 09 / 27 threshold numbers & piano-key stripes. */
export function createRunwayThresholdTexture(headingLabel: '09' | '27'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle longitudinal asphalt wear streaks
    ctx.fillStyle = 'rgba(20, 24, 28, 0.35)';
    ctx.fillRect(108, 0, 40, 256);

    // Crisp white piano-key threshold stripes along the left (west) edge; caller rotates 180° for 27
    ctx.fillStyle = '#edf2f6';
    for (let i = 0; i < 8; i += 1) {
      const y = 14 + i * 30;
      if (i === 3 || i === 4) {
        ctx.fillRect(12, y, 52, 16);
      } else {
        ctx.fillRect(12, y, 66, 16);
      }
    }

    // Large aviation runway designator oriented to be read by approaching aircraft
    ctx.save();
    ctx.translate(168, 128);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '800 92px ui-monospace, SFMono-Regular, Menlo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headingLabel, 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/** Creates a compact fascia plaque for the steel Hangar front beam. */
export function createHangarSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18222b';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#f5b942';
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 86, 512, 10);
    ctx.fillStyle = '#f4f8fb';
    ctx.font = '800 44px ui-monospace, SFMono-Regular, Menlo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HANGAR 01 · OPS', 256, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a flat procedural distant horizon ring texture so high-altitude flight has land + coast framing. */
export function createHorizonCoastTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d6c8e';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle sunlit ocean wave ripples
    ctx.fillStyle = 'rgba(130, 195, 224, 0.14)';
    for (let y = 8; y < 256; y += 22) {
      ctx.fillRect((y * 7) % 180, y, 52, 4);
      ctx.fillRect((y * 13 + 90) % 200, y + 9, 38, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}
