import type { NPCMapBlip } from '../npcs/NPCManager';
import { CAFETERIA_X, CAFETERIA_Z } from '../world/MarketCafeteria';
import { TOWN_ZONES } from '../world/TownZones';

/** Shared canvas drawing helper for Town Zones, Market Cafeteria marker, and live civilian NPC dots on MiniMap & FullMap. */
export function drawTownZonesRadar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  pz: number,
  scale: number,
  size: number,
): void {
  for (let i = 0; i < TOWN_ZONES.length; i += 1) {
    const z = TOWN_ZONES[i];
    const rx = cx + (z.minX - px) * scale;
    const ry = cy + (z.minZ - pz) * scale;
    const rw = (z.maxX - z.minX) * scale;
    const rh = (z.maxZ - z.minZ) * scale;
    if (rx + rw < 0 || rx > size || ry + rh < 16 || ry > size) continue;
    ctx.fillStyle = z.fillRgba;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = z.color;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(rx, ry, rw, rh);
  }
  // Market Cafeteria marker on Mini-Map radar
  const cpx = cx + (CAFETERIA_X - px) * scale;
  const cpy = cy + (CAFETERIA_Z - pz) * scale;
  if (cpx >= 6 && cpx <= size - 6 && cpy >= 20 && cpy <= size - 6) {
    ctx.fillStyle = '#d96b38';
    ctx.strokeStyle = '#fff1cf';
    ctx.lineWidth = 1;
    ctx.fillRect(cpx - 3.5, cpy - 3.5, 7, 7);
    ctx.strokeRect(cpx - 3.5, cpy - 3.5, 7, 7);
  }
}

export function drawNpcBlipsRadar(
  ctx: CanvasRenderingContext2D,
  blips: ReadonlyArray<NPCMapBlip>,
  cx: number,
  cy: number,
  px: number,
  pz: number,
  scale: number,
  size: number,
): void {
  for (let i = 0; i < blips.length; i += 1) {
    const b = blips[i];
    const sx = cx + (b.x - px) * scale;
    const sy = cy + (b.z - pz) * scale;
    if (sx < 2 || sx > size - 2 || sy < 18 || sy > size - 2) continue;
    ctx.fillStyle = b.sleeping ? 'rgba(160, 178, 196, 0.78)' : b.color;
    ctx.strokeStyle = 'rgba(8, 12, 16, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawTownZonesFullMap(
  ctx: CanvasRenderingContext2D,
  toPxX: (wx: number) => number,
  toPxY: (wz: number) => number,
  officeOpen: boolean,
  cafeteriaOpen = false,
): void {
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let i = 0; i < TOWN_ZONES.length; i += 1) {
    const z = TOWN_ZONES[i];
    const rx = toPxX(z.minX);
    const ry = toPxY(z.minZ);
    const rw = toPxX(z.maxX) - rx;
    const rh = toPxY(z.maxZ) - ry;

    ctx.fillStyle = z.fillRgba;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = z.id === 'office' ? (officeOpen ? '#38d39f' : '#ef5350') : z.color;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(rx, ry, rw, rh);

    const lbl = z.id === 'office' ? `OFFICE (${officeOpen ? 'OPEN' : 'CLOSED'})` : z.shortLabel;
    ctx.fillStyle = z.id === 'office' ? (officeOpen ? '#7cf2cb' : '#ffa6a3') : z.color;
    ctx.fillText(lbl, rx + rw * 0.5, ry + 3);
  }

  // Dedicated CAFETERIA badge on Full Tactical Map
  const cpx = toPxX(CAFETERIA_X);
  const cpy = toPxY(CAFETERIA_Z);
  ctx.fillStyle = cafeteriaOpen ? '#38d39f' : '#d96b38';
  ctx.strokeStyle = '#121820';
  ctx.lineWidth = 1.1;
  ctx.fillRect(cpx - 4.5, cpy - 4.5, 9, 9);
  ctx.strokeRect(cpx - 4.5, cpy - 4.5, 9, 9);
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = cafeteriaOpen ? '#9cf5d6' : '#ffd2a6';
  ctx.fillText(cafeteriaOpen ? 'CAFE (OPEN)' : 'CAFETERIA', cpx, cpy + 7);
}

export function drawNpcBlipsFullMap(
  ctx: CanvasRenderingContext2D,
  blips: ReadonlyArray<NPCMapBlip>,
  toPxX: (wx: number) => number,
  toPxY: (wz: number) => number,
): void {
  for (let i = 0; i < blips.length; i += 1) {
    const b = blips[i];
    const sx = toPxX(b.x);
    const sy = toPxY(b.z);
    ctx.fillStyle = b.sleeping ? 'rgba(165, 182, 198, 0.85)' : b.color;
    ctx.strokeStyle = 'rgba(6, 10, 14, 0.92)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
