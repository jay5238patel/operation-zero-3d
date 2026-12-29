import { DRIVING_SCHOOL_ZONE, DRIVING_YARD, type VehicleMapBlip } from '../vehicles/VehicleTypes';
import { DRIVING_TRACK, TRACK_PARKING_APRON } from '../world/DrivingTrackData';

export interface MapBeacon {
  readonly x: number;
  readonly z: number;
  readonly color: number;
  readonly label: string;
}

/** Shared canvas renderer for Driving Yard, Out-of-City Track, Car/Bike icons, and Lesson beacons. */
export function drawDrivingYardRadar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  pz: number,
  scale: number,
  size: number,
): void {
  const rx = cx + (DRIVING_YARD.minX - px) * scale;
  const ry = cy + (DRIVING_YARD.minZ - pz) * scale;
  const rw = DRIVING_YARD.width * scale;
  const rh = DRIVING_YARD.depth * scale;
  if (rx + rw >= 0 && rx <= size && ry + rh >= 16 && ry <= size) {
    ctx.fillStyle = 'rgba(245, 185, 66, 0.14)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.72)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(rx, ry, rw, rh);
  }
  drawTrackShape(ctx, (wx) => cx + (wx - px) * scale, (wz) => cy + (wz - pz) * scale, scale, 16);
}

function drawTrackShape(
  ctx: CanvasRenderingContext2D,
  toPxX: (wx: number) => number,
  toPxY: (wz: number) => number,
  scale: number,
  clipTop: number,
): void {
  const t = DRIVING_TRACK;
  // Ramp connector road
  const rampX = toPxX(t.rampStartX);
  const rampY = toPxY(t.rampCenterZ - t.rampHalfWidth);
  const rampW = (t.westLineX - t.rampStartX) * scale;
  const rampH = t.rampHalfWidth * 2 * scale;
  if (rampY + rampH >= clipTop) {
    ctx.fillStyle = 'rgba(56, 211, 159, 0.16)';
    ctx.fillRect(rampX, rampY, rampW, rampH);
    ctx.strokeStyle = 'rgba(56, 211, 159, 0.65)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(rampX, rampY, rampW, rampH);
  }

  // Stadium oval circuit
  const tcx = toPxX(t.centerX);
  const ncy = toPxY(t.northCenterZ);
  const scy = toPxY(t.southCenterZ);
  const roadPx = Math.max(2, t.roadWidth * scale);
  ctx.save();
  if (clipTop > 0) {
    ctx.beginPath();
    ctx.rect(0, clipTop, ctx.canvas.width, ctx.canvas.height);
    ctx.clip();
  }
  ctx.beginPath();
  ctx.arc(tcx, ncy, t.curveRadius * scale, Math.PI, Math.PI * 2);
  ctx.arc(tcx, scy, t.curveRadius * scale, 0, Math.PI);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(56, 211, 159, 0.25)';
  ctx.lineWidth = roadPx;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 240, 236, 0.52)';
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = Math.max(0.8, 0.12 * scale);
  ctx.stroke();
  ctx.setLineDash([]);

  // Infield precision parking apron
  const a = TRACK_PARKING_APRON;
  ctx.fillStyle = 'rgba(245, 185, 66, 0.2)';
  ctx.fillRect(toPxX(a.centerX - a.width * 0.5), toPxY(a.centerZ - a.depth * 0.5), a.width * scale, a.depth * scale);
  ctx.restore();
}

export function drawVehiclesRadar(
  ctx: CanvasRenderingContext2D,
  blips: ReadonlyArray<VehicleMapBlip>,
  beacon: MapBeacon | null,
  cx: number,
  cy: number,
  px: number,
  pz: number,
  scale: number,
  size: number,
): void {
  const pad = 7;
  // Driving School marker
  const dsx = Math.min(size - pad, Math.max(pad, cx + (DRIVING_SCHOOL_ZONE.x - px) * scale));
  const dsy = Math.min(size - pad, Math.max(22, cy + (DRIVING_SCHOOL_ZONE.z - pz) * scale));
  ctx.fillStyle = '#f5b942';
  ctx.strokeStyle = 'rgba(8, 12, 16, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(dsx, dsy - 4.2); ctx.lineTo(dsx + 4.2, dsy); ctx.lineTo(dsx, dsy + 4.2); ctx.lineTo(dsx - 4.2, dsy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Parked / driven vehicles
  for (let i = 0; i < blips.length; i += 1) {
    const v = blips[i];
    if (v.active) continue;
    const vx = Math.min(size - pad, Math.max(pad, cx + (v.x - px) * scale));
    const vy = Math.min(size - pad, Math.max(22, cy + (v.z - pz) * scale));
    drawVehicleChip(ctx, vx, vy, v.yaw, v.kind, false);
  }

  // Active Driving School checkpoint / brake / parking beacon (clamped to edge)
  if (beacon) {
    const bx = Math.min(size - pad, Math.max(pad, cx + (beacon.x - px) * scale));
    const by = Math.min(size - pad, Math.max(22, cy + (beacon.z - pz) * scale));
    const hex = `#${beacon.color.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = hex;
    ctx.fillStyle = hex;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawVehiclesFullMap(
  ctx: CanvasRenderingContext2D,
  blips: ReadonlyArray<VehicleMapBlip>,
  beacon: MapBeacon | null,
  toPxX: (wx: number) => number,
  toPxY: (wz: number) => number,
  scale = 2,
): void {
  const rx = toPxX(DRIVING_YARD.minX);
  const ry = toPxY(DRIVING_YARD.minZ);
  const rw = toPxX(DRIVING_YARD.maxX) - rx;
  const rh = toPxY(DRIVING_YARD.maxZ) - ry;
  ctx.fillStyle = 'rgba(245, 185, 66, 0.14)';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = '#f5b942';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffd67a';
  ctx.fillText('YARD', rx + rw * 0.5, ry - 9);

  drawTrackShape(ctx, toPxX, toPxY, scale, 0);
  ctx.fillStyle = '#6cf0c2';
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillText('DRIVING TRACK', toPxX(DRIVING_TRACK.centerX), toPxY(DRIVING_TRACK.minZ) + 4);
  ctx.fillStyle = '#ffd67a';
  ctx.font = '600 6.5px ui-monospace, monospace';
  ctx.fillText('BAYS', toPxX(TRACK_PARKING_APRON.centerX), toPxY(TRACK_PARKING_APRON.centerZ) - 3);

  const dsx = toPxX(DRIVING_SCHOOL_ZONE.x);
  const dsy = toPxY(DRIVING_SCHOOL_ZONE.z);
  ctx.fillStyle = '#f5b942';
  ctx.strokeStyle = 'rgba(8, 12, 16, 0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(dsx, dsy - 5); ctx.lineTo(dsx + 5, dsy); ctx.lineTo(dsx, dsy + 5); ctx.lineTo(dsx - 5, dsy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 6.8px sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < blips.length; i += 1) {
    const v = blips[i];
    const vx = toPxX(v.x);
    const vy = toPxY(v.z);
    drawVehicleChip(ctx, vx, vy, v.yaw, v.kind, true);
    ctx.fillStyle = v.kind === 'car' ? '#9be0ff' : '#ffb0ab';
    ctx.fillText(v.kind === 'car' ? 'Car' : 'Bike', vx, vy - 11);
  }

  if (beacon) {
    const bx = toPxX(beacon.x);
    const by = toPxY(beacon.z);
    const hex = `#${beacon.color.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = hex;
    ctx.fillStyle = hex;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillText(beacon.label, bx, by + 9);
  }
}

function drawVehicleChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  yaw: number,
  kind: 'car' | 'bike',
  large: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-yaw);
  const w = kind === 'car' ? (large ? 6.5 : 5) : (large ? 3.5 : 2.8);
  const h = kind === 'car' ? (large ? 11 : 8.5) : (large ? 9 : 7);
  ctx.fillStyle = kind === 'car' ? '#5cb8e6' : '#ef655e';
  ctx.strokeStyle = '#081016';
  ctx.lineWidth = 1;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}
