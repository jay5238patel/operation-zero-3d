import type { NPCMapBlip } from '../npcs/NPCManager';
import { EXPANDED_CITY_BLOCKS, OUTER_RING_ROADS } from '../world/ExpandedTown';
import { CAFETERIA_X, CAFETERIA_Z } from '../world/MarketCafeteria';
import { HOUSE_SLOTS } from '../world/ResidentialLayout';
import { TOWN_ZONES } from '../world/TownZones';

/** Shared canvas drawing helper for Expanded Town, CITY MALL, 11 Houses, Town Zones, Market Cafeteria, and live NPC dots. */
export function drawTownZonesRadar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  pz: number,
  scale: number,
  size: number,
): void {
  for (let i = 0; i < EXPANDED_CITY_BLOCKS.length; i += 1) {
    const b = EXPANDED_CITY_BLOCKS[i];
    const rx = cx + (b.x - b.w * 0.5 - px) * scale;
    const ry = cy + (b.z - b.d * 0.5 - pz) * scale;
    const rw = b.w * scale; const rh = b.d * scale;
    if (rx + rw < 0 || rx > size || ry + rh < 16 || ry > size) continue;
    ctx.fillStyle = b.kind === 'mall' ? 'rgba(245, 185, 66, 0.36)' : 'rgba(130, 145, 160, 0.25)';
    ctx.fillRect(rx, ry, rw, rh);
    if (b.kind === 'mall') {
      ctx.strokeStyle = '#ffd97d'; ctx.lineWidth = 1; ctx.strokeRect(rx, ry, rw, rh);
    }
  }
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
  // 11 individual house footprints on radar
  ctx.fillStyle = 'rgba(217, 138, 108, 0.55)';
  for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
    const h = HOUSE_SLOTS[i];
    const rx = cx + (h.x - 3.3 - px) * scale;
    const ry = cy + (h.z - 3.2 - pz) * scale;
    if (rx + 6 < 0 || rx > size || ry + 6 < 16 || ry > size) continue;
    ctx.fillRect(rx, ry, 6.6 * scale, 6.4 * scale);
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
  ctx.fillStyle = 'rgba(110, 126, 140, 0.34)';
  for (let i = 0; i < OUTER_RING_ROADS.length; i += 1) {
    const r = OUTER_RING_ROADS[i];
    ctx.fillRect(toPxX(r.x - r.w * 0.5), toPxY(r.z - r.d * 0.5), toPxX(r.x + r.w * 0.5) - toPxX(r.x - r.w * 0.5), toPxY(r.z + r.d * 0.5) - toPxY(r.z - r.d * 0.5));
  }
  for (let i = 0; i < EXPANDED_CITY_BLOCKS.length; i += 1) {
    const b = EXPANDED_CITY_BLOCKS[i];
    const bx = toPxX(b.x - b.w * 0.5);
    const by = toPxY(b.z - b.d * 0.5);
    const bw = toPxX(b.x + b.w * 0.5) - bx;
    const bh = toPxY(b.z + b.d * 0.5) - by;
    ctx.fillStyle = b.kind === 'mall' ? 'rgba(245, 185, 66, 0.34)' : 'rgba(155, 174, 190, 0.28)';
    ctx.strokeStyle = b.kind === 'mall' ? '#ffd97d' : 'rgba(180, 200, 215, 0.25)';
    ctx.lineWidth = b.kind === 'mall' ? 1.2 : 0.6;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    if (b.kind === 'mall') {
      ctx.font = '800 6.5px ui-monospace, monospace';
      ctx.fillStyle = '#ffe59c';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('CITY MALL', bx + bw * 0.5, by + bh * 0.5);
    }
  }

  ctx.font = '700 7px ui-monospace, monospace';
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

    ctx.fillStyle = z.id === 'office' ? (officeOpen ? '#7cf2cb' : '#ffa6a3') : z.color;
    if (z.id === 'houses') {
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('12 HOUSES', rx + rw * 0.5, ry - 2);
      ctx.fillStyle = 'rgba(217, 138, 108, 0.62)';
      for (let h = 0; h < HOUSE_SLOTS.length; h += 1) {
        const hs = HOUSE_SLOTS[h];
        const hx = toPxX(hs.x - 3.3); const hy = toPxY(hs.z - 3.2);
        ctx.fillRect(hx, hy, Math.max(2, toPxX(hs.x + 3.3) - hx), Math.max(2, toPxY(hs.z + 3.2) - hy));
      }
    } else if (z.id === 'office') {
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(officeOpen ? 'OFFICE' : 'OFF (CL)', rx + rw + 3, ry + rh - 8);
    } else if (z.id === 'market') {
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('MARKET', rx + rw * 0.5, ry - 2);
    } else {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText('PARK', rx + rw * 0.5, ry + rh + 2);
    }
  }

  // Compact CAFE marker tucked neatly beside Market square
  const cpx = toPxX(CAFETERIA_X);
  const cpy = toPxY(CAFETERIA_Z);
  ctx.fillStyle = cafeteriaOpen ? '#38d39f' : '#d96b38';
  ctx.strokeStyle = '#121820';
  ctx.lineWidth = 1;
  ctx.fillRect(cpx - 3.5, cpy - 3.5, 7, 7);
  ctx.strokeRect(cpx - 3.5, cpy - 3.5, 7, 7);
  ctx.font = '700 6.5px ui-monospace, monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = cafeteriaOpen ? '#9cf5d6' : '#ffd2a6';
  ctx.fillText('CAFE', cpx + 6, cpy);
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
