import type { PlaneMapBlip } from '../vehicles/PlaneController';
import { AIRSTRIP, FLIGHT_SCHOOL_ZONE } from '../world/AirstripData';

export interface AirMapData {
  readonly plane: PlaneMapBlip;
  readonly waypoints: ReadonlyArray<{ x: number; z: number; passed: boolean; active: boolean }>;
}

/** Draws South Training Airstrip (connector road, apron, hangar, runway 09/27), plane icon, and sky rings on MiniMap. */
export function drawAirstripRadar(
  ctx: CanvasRenderingContext2D,
  data: AirMapData,
  cx: number, cy: number, px: number, pz: number, scale: number, size: number,
): void {
  const toX = (wx: number) => cx + (wx - px) * scale;
  const toY = (wz: number) => cy + (wz - pz) * scale;
  drawStripGeometry(ctx, toX, toY, scale, 16, false);

  const pad = 7;
  // Flight School diamond marker clamped to radar rim
  const fx = Math.min(size - pad, Math.max(pad, toX(FLIGHT_SCHOOL_ZONE.x)));
  const fy = Math.min(size - pad, Math.max(22, toY(FLIGHT_SCHOOL_ZONE.z)));
  ctx.fillStyle = '#38d39f';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 3.6); ctx.lineTo(fx + 3.6, fy); ctx.lineTo(fx, fy + 3.6); ctx.lineTo(fx - 3.6, fy);
  ctx.closePath(); ctx.fill();

  // Active waypoint rings
  for (let i = 0; i < data.waypoints.length; i += 1) {
    const wp = data.waypoints[i];
    if (wp.passed) continue;
    const wx = Math.min(size - pad, Math.max(pad, toX(wp.x)));
    const wy = Math.min(size - pad, Math.max(22, toY(wp.z)));
    ctx.strokeStyle = wp.active ? '#f5b942' : 'rgba(110, 210, 255, 0.55)';
    ctx.lineWidth = wp.active ? 2 : 1.1;
    ctx.beginPath(); ctx.arc(wx, wy, wp.active ? 4.8 : 3.2, 0, Math.PI * 2); ctx.stroke();
  }

  // Aeroplane blip
  const p = data.plane;
  drawPlaneGlyph(ctx, Math.min(size - pad, Math.max(pad, toX(p.x))), Math.min(size - pad, Math.max(22, toY(p.z))), p.yaw, 5.5);
}

/** Draws South Training Airstrip, Hangar, Runway 09/27, plane icon, and sky rings on Full Tactical Map. */
export function drawAirstripFullMap(
  ctx: CanvasRenderingContext2D,
  data: AirMapData,
  toPxX: (wx: number) => number,
  toPxY: (wz: number) => number,
  scale: number,
): void {
  drawStripGeometry(ctx, toPxX, toPxY, scale, 0, true);

  for (let i = 0; i < data.waypoints.length; i += 1) {
    const wp = data.waypoints[i];
    if (wp.passed) continue;
    const wx = toPxX(wp.x); const wy = toPxY(wp.z);
    ctx.strokeStyle = wp.active ? '#f5b942' : 'rgba(110, 210, 255, 0.72)';
    ctx.lineWidth = wp.active ? 2.2 : 1.2;
    ctx.beginPath(); ctx.arc(wx, wy, wp.active ? 6.5 : 4.2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.font = '700 7px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`R${i + 1}`, wx, wy - 8);
  }

  drawPlaneGlyph(ctx, toPxX(data.plane.x), toPxY(data.plane.z), data.plane.yaw, 7.2);
}

function drawStripGeometry(
  ctx: CanvasRenderingContext2D,
  toX: (wx: number) => number,
  toY: (wz: number) => number,
  scale: number,
  clipTop: number,
  labels: boolean,
): void {
  const a = AIRSTRIP;
  ctx.save();
  if (clipTop > 0) {
    ctx.beginPath();
    ctx.rect(0, clipTop, ctx.canvas.width, ctx.canvas.height);
    ctx.clip();
  }

  // Connector road
  ctx.fillStyle = 'rgba(105, 118, 130, 0.55)';
  ctx.fillRect(toX(a.roadCenterX - a.roadHalfWidth), toY(a.roadStartZ), a.roadHalfWidth * 2 * scale, (a.roadEndZ - a.roadStartZ) * scale);

  // Apron
  ctx.fillStyle = 'rgba(110, 128, 144, 0.42)';
  ctx.fillRect(toX(a.apronMinX), toY(a.apronMinZ), (a.apronMaxX - a.apronMinX) * scale, (a.apronMaxZ - a.apronMinZ) * scale);
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.65)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(toX(a.apronMinX), toY(a.apronMinZ), (a.apronMaxX - a.apronMinX) * scale, (a.apronMaxZ - a.apronMinZ) * scale);

  // Hangar footprint
  ctx.fillStyle = 'rgba(72, 124, 160, 0.72)';
  ctx.fillRect(toX(a.hangarCenterX - a.hangarWidth * 0.5), toY(a.hangarCenterZ - a.hangarDepth * 0.5), a.hangarWidth * scale, a.hangarDepth * scale);

  // 200m Runway 09 / 27
  const rx = toX(a.runwayMinX);
  const ry = toY(a.runwayMinZ);
  const rw = a.runwayLength * scale;
  const rh = Math.max(4, a.runwayWidth * scale);
  ctx.fillStyle = '#242b33';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = 'rgba(235, 242, 248, 0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(rx + 4, ry + rh * 0.5); ctx.lineTo(rx + rw - 4, ry + rh * 0.5); ctx.stroke();
  ctx.setLineDash([]);

  if (labels) {
    ctx.fillStyle = '#6cf0c2';
    ctx.font = '700 7.2px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('FLIGHT SCHOOL', toX(a.hangarCenterX - a.hangarWidth * 0.5) - 3, toY(a.hangarCenterZ) + 4);
    ctx.fillStyle = '#eef5fa';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillText('09', toX(a.runwayMinX) - 3, toY(a.runwayCenterZ));
    ctx.textAlign = 'left';
    ctx.fillText('27', toX(a.runwayMaxX) + 3, toY(a.runwayCenterZ));
    ctx.fillStyle = '#ffe399';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('RUNWAY 09/27 (200m)', toX(a.runwayCenterX), toY(a.runwayMaxZ) + 4);
  }
  ctx.restore();
}

function drawPlaneGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, yaw: number, sz: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-yaw);
  ctx.fillStyle = '#ffd97d';
  ctx.strokeStyle = '#081016';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -sz * 1.1);
  ctx.lineTo(sz * 0.22, -sz * 0.15);
  ctx.lineTo(sz * 1.15, sz * 0.22);
  ctx.lineTo(sz * 0.22, sz * 0.35);
  ctx.lineTo(sz * 0.18, sz * 0.85);
  ctx.lineTo(sz * 0.5, sz * 1.05);
  ctx.lineTo(-sz * 0.5, sz * 1.05);
  ctx.lineTo(-sz * 0.18, sz * 0.85);
  ctx.lineTo(-sz * 0.22, sz * 0.35);
  ctx.lineTo(-sz * 1.15, sz * 0.22);
  ctx.lineTo(-sz * 0.22, -sz * 0.15);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}
