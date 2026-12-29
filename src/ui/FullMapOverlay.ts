import type { NPCMapBlip } from '../npcs/NPCManager';
import type { VehicleMapBlip } from '../vehicles/VehicleTypes';
import { TOWN_ZONES } from '../world/TownZones';
import { el } from './LogbookBackupTab';
import { drawMarkerShape, drawPlayerArrow, MAP_STATIONS, type ObstacleRect } from './MapCanvasHelpers';
import { drawAirstripFullMap, type AirMapData } from './AirstripMapLayer';
import { drawNpcBlipsFullMap, drawTownZonesFullMap } from './TownMapLayer';
import { drawVehiclesFullMap, type MapBeacon } from './VehicleMapLayer';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

export interface LiveMapProviders {
  getNpcBlips?: () => ReadonlyArray<NPCMapBlip>;
  getOfficeOpen?: () => boolean;
  getCafeteriaOpen?: () => boolean;
  getVehicleBlips?: () => ReadonlyArray<VehicleMapBlip>;
  getLessonBeacon?: () => MapBeacon | null;
  getAirMapData?: () => AirMapData;
}

/** Full-Screen Tactical Map overlay showing the yard, town zones, live NPCs, obstacles, stations, and coords. */
export class FullMapOverlay {
  private readonly overlay: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly coordsEl: HTMLSpanElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly obstacles: readonly ObstacleRect[];
  private readonly providers: LiveMapProviders;
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private lastX = 0;
  private lastZ = 5.5;
  private lastYaw = 0;
  private lastCarrying = false;

  constructor(
    container: HTMLElement,
    obstacles: readonly ObstacleRect[],
    providers: LiveMapProviders = {},
  ) {
    this.obstacles = obstacles;
    this.providers = providers;

    this.overlay = el('div', 'oz-map-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Tactical Yard Map');

    const modal = el('div', 'oz-map-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    titleWrap.appendChild(el('div', 'oz-logbook__title', 'Tactical Map'));
    this.coordsEl = el('span', 'oz-map-coords', 'X: 0.0  Z: 5.5');
    titleWrap.appendChild(this.coordsEl);

    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close tactical map');
    header.append(titleWrap, this.closeBtn);

    const body = el('div', 'oz-map-modal__body');
    const canvasWrap = el('div', 'oz-map-modal__canvas-wrap');
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'oz-map-modal__canvas';
    this.ctx = this.canvas.getContext('2d');
    canvasWrap.appendChild(this.canvas);

    const legend = el('div', 'oz-map-legend');
    for (let i = 0; i < MAP_STATIONS.length; i += 1) {
      const m = MAP_STATIONS[i];
      const item = el('div', 'oz-map-legend__item');
      const swatch = el('span', 'oz-map-legend__swatch');
      swatch.style.background = m.color;
      item.append(swatch, el('span', '', m.label));
      legend.appendChild(item);
    }
    for (let i = 0; i < TOWN_ZONES.length; i += 1) {
      const z = TOWN_ZONES[i];
      const item = el('div', 'oz-map-legend__item');
      const swatch = el('span', 'oz-map-legend__swatch');
      swatch.style.background = z.color;
      item.append(swatch, el('span', '', z.label));
      legend.appendChild(item);
    }
    const trackItem = el('div', 'oz-map-legend__item');
    const trackSwatch = el('span', 'oz-map-legend__swatch');
    trackSwatch.style.background = '#38d39f';
    trackItem.append(trackSwatch, el('span', '', 'Driving Track'));
    legend.appendChild(trackItem);

    const npcItem = el('div', 'oz-map-legend__item');
    const npcSwatch = el('span', 'oz-map-legend__swatch');
    npcSwatch.style.background = '#79c0ff';
    npcSwatch.style.borderRadius = '50%';
    npcItem.append(npcSwatch, el('span', '', 'Live NPCs'));
    legend.appendChild(npcItem);

    body.append(canvasWrap, legend);
    modal.append(header, body);
    this.overlay.appendChild(modal);
    container.appendChild(this.overlay);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) this.listen(this.overlay, STOP_EVENTS[i], stop);
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
    this.listen(window, 'resize', () => {
      if (this.openState) this.redraw(this.lastX, this.lastZ, this.lastYaw, this.lastCarrying);
    });
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public open(x: number, z: number, yaw: number, carryingCrate: boolean): void {
    this.openState = true;
    this.overlay.classList.add('oz-map-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.redraw(x, z, yaw, carryingCrate);
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay.classList.remove('oz-map-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public redraw(x: number, z: number, yaw: number, carryingCrate: boolean): void {
    this.lastX = x;
    this.lastZ = z;
    this.lastYaw = yaw;
    this.lastCarrying = carryingCrate;
    if (!this.openState || !this.ctx) return;

    const bearing = ((Math.round((-yaw * 180) / Math.PI) % 360) + 360) % 360;
    this.coordsEl.textContent = `X: ${x.toFixed(1)}  Z: ${z.toFixed(1)}  HDG: ${bearing}°`;

    const size = Math.max(200, Math.min(this.canvas.clientWidth || 300, this.canvas.clientHeight || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pxSize = Math.round(size * dpr);
    if (this.canvas.width !== pxSize || this.canvas.height !== pxSize) {
      this.canvas.width = pxSize;
      this.canvas.height = pxSize;
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f1820';
    ctx.fillRect(0, 0, size, size);

    const worldCX = 16;
    const worldCZ = 15;
    const halfSpan = 122;
    const scale = size / (halfSpan * 2);
    const toPxX = (wx: number): number => size * 0.5 + (wx - worldCX) * scale;
    const toPxY = (wz: number): number => size * 0.5 + (wz - worldCZ) * scale;

    ctx.strokeStyle = 'rgba(180, 210, 225, 0.09)';
    ctx.lineWidth = 1;
    for (let g = -96; g <= 128; g += 24) {
      const gx = toPxX(g); const gz = toPxY(g);
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, gz); ctx.lineTo(size, gz); ctx.stroke();
    }

    const officeOpen = this.providers.getOfficeOpen ? this.providers.getOfficeOpen() : false;
    const cafeOpen = this.providers.getCafeteriaOpen ? this.providers.getCafeteriaOpen() : false;
    drawTownZonesFullMap(ctx, toPxX, toPxY, officeOpen, cafeOpen);
    if (this.providers.getAirMapData) drawAirstripFullMap(ctx, this.providers.getAirMapData(), toPxX, toPxY, scale);

    ctx.strokeStyle = 'rgba(230, 237, 242, 0.35)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(toPxX(0), toPxY(0), 2.7 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(120, 142, 158, 0.62)';
    ctx.strokeStyle = 'rgba(210, 228, 240, 0.28)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < this.obstacles.length; i += 1) {
      const o = this.obstacles[i];
      const rx = toPxX(o.minX);
      const ry = toPxY(o.minZ);
      const rw = (o.maxX - o.minX) * scale;
      const rh = (o.maxZ - o.minZ) * scale;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }

    ctx.fillStyle = 'rgba(230, 242, 248, 0.85)';
    ctx.font = '700 10.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', size * 0.5, 4);
    ctx.textBaseline = 'bottom';
    ctx.fillText('S', size * 0.5, size - 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', 5, size * 0.5);
    ctx.textAlign = 'right';
    ctx.fillText('E', size - 5, size * 0.5);

    ctx.font = '600 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < MAP_STATIONS.length; i += 1) {
      const m = MAP_STATIONS[i];
      const mx = toPxX(m.x);
      const my = toPxY(m.z);
      const r = m.id === 'oddjob_drop' && carryingCrate ? 4.8 : 3.2;
      drawMarkerShape(ctx, m.shape, mx, my, r, m.color);
    }

    if (this.providers.getVehicleBlips) {
      const beacon = this.providers.getLessonBeacon ? this.providers.getLessonBeacon() : null;
      drawVehiclesFullMap(ctx, this.providers.getVehicleBlips(), beacon, toPxX, toPxY, scale);
    }

    if (this.providers.getNpcBlips) {
      drawNpcBlipsFullMap(ctx, this.providers.getNpcBlips(), toPxX, toPxY);
    }

    drawPlayerArrow(ctx, toPxX(x), toPxY(z), yaw, 6.2);
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
