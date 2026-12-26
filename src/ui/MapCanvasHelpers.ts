import type * as THREE from 'three';

export interface MapMarker {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly color: string;
  readonly shape: 'dot' | 'diamond' | 'square';
}

export interface ObstacleRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const MAP_STATIONS: ReadonlyArray<MapMarker> = [
  { id: 'water_camp', label: 'Water Camp', x: -12, z: -2, color: '#53c5e6', shape: 'dot' },
  { id: 'oddjob_pickup', label: 'Odd-Job Yard', x: 12, z: -1, color: '#f5b942', shape: 'square' },
  { id: 'oddjob_drop', label: 'Drop Zone', x: 12, z: -12, color: '#38d39f', shape: 'diamond' },
  { id: 'ration_stall', label: 'Ration Stall', x: 0, z: -16, color: '#ff944d', shape: 'square' },
  { id: 'shelter_cot', label: 'Safe Shelter', x: -12, z: 12, color: '#a799f7', shape: 'dot' },
];

export function extractObstacleRects(obstacles: readonly THREE.Box3[]): ObstacleRect[] {
  const rects: ObstacleRect[] = [];
  for (let i = 0; i < obstacles.length; i += 1) {
    const b = obstacles[i];
    if (b.max.x - b.min.x < 0.25 || b.max.z - b.min.z < 0.25) continue;
    rects.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
  }
  return rects;
}

export function drawMarkerShape(
  ctx: CanvasRenderingContext2D,
  shape: MapMarker['shape'],
  px: number,
  py: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(8, 12, 16, 0.9)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  if (shape === 'diamond') {
    ctx.moveTo(px, py - r * 1.25);
    ctx.lineTo(px + r * 1.25, py);
    ctx.lineTo(px, py + r * 1.25);
    ctx.lineTo(px - r * 1.25, py);
    ctx.closePath();
  } else if (shape === 'square') {
    ctx.rect(px - r, py - r, r * 2, r * 2);
  } else {
    ctx.arc(px, py, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
}

export function drawPlayerArrow(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  yaw: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(px, py);
  // yaw=0 faces -Z (UP/North); +yaw turns CCW (West), canvas +rotate is CW
  ctx.rotate(-yaw);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(10, 16, 22, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.25);
  ctx.lineTo(size * 0.85, size * 0.95);
  ctx.lineTo(0, size * 0.45);
  ctx.lineTo(-size * 0.85, size * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
