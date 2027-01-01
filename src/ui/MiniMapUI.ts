import './minimap.css';
import type * as THREE from 'three';
import { createControlIcon } from './ControlIcons';
import { FullMapOverlay, type LiveMapProviders } from './FullMapOverlay';
import {
  drawMarkerShape,
  drawPlayerArrow,
  extractObstacleRects,
  MAP_STATIONS,
  type ObstacleRect,
} from './MapCanvasHelpers';
import { el } from './LogbookBackupTab';
import { drawAirstripRadar } from './AirstripMapLayer';
import { drawNpcBlipsRadar, drawTownZonesRadar } from './TownMapLayer';
import { drawDrivingYardRadar, drawVehiclesRadar } from './VehicleMapLayer';

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const REDRAW_INTERVAL_SEC = 0.08; // ~12 Hz crisp mobile updates

/** BGMI-style live top-right Mini-Map radar with compass strip, docked LOGBOOK + gear buttons, and Full-Screen Map trigger. */
export class MiniMapUI {
  private readonly dock: HTMLDivElement;
  private readonly mapBtn: HTMLButtonElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly compassEl: HTMLDivElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly obstacles: readonly ObstacleRect[];
  private readonly providers: LiveMapProviders;
  private readonly fullMap: FullMapOverlay;

  private elapsed = 0;
  private npcTickAccum = 0;
  private lastBearing = -999;
  private lastDrawKey = '';
  private lastX = 0;
  private lastZ = 5.5;
  private lastYaw = 0;
  private lastCarrying = false;

  constructor(
    container: HTMLElement,
    obstacles: readonly THREE.Box3[],
    onOpenSettings: () => void,
    providers: LiveMapProviders = {},
  ) {
    this.obstacles = extractObstacleRects(obstacles);
    this.providers = providers;
    this.fullMap = new FullMapOverlay(container, this.obstacles, providers);

    this.dock = el('div', 'oz-top-right-dock');

    this.mapBtn = el('button', 'oz-minimap');
    this.mapBtn.type = 'button';
    this.mapBtn.setAttribute('aria-label', 'Open full tactical map');
    this.mapBtn.title = 'Open Tactical Map';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'oz-minimap__canvas';
    this.ctx = this.canvas.getContext('2d');

    this.compassEl = el('div', 'oz-minimap__compass');
    this.compassEl.setAttribute('aria-hidden', 'true');
    this.mapBtn.append(this.canvas, this.compassEl);

    this.settingsBtn = el('button', 'oz-settings-btn');
    this.settingsBtn.type = 'button';
    this.settingsBtn.setAttribute('aria-label', 'Controls layout settings');
    this.settingsBtn.title = 'Controls & Graphics Settings';
    this.settingsBtn.appendChild(createControlIcon('gear'));

    this.dock.append(this.mapBtn);
    container.appendChild(this.dock);

    const stop = (e: Event): void => e.stopPropagation();
    this.mapBtn.addEventListener('pointerdown', stop);
    this.settingsBtn.addEventListener('pointerdown', stop);
    this.mapBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.fullMap.open(this.lastX, this.lastZ, this.lastYaw, this.lastCarrying);
    });
    this.settingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onOpenSettings();
    });
  }

  /** Returns the gear/settings button so it mounts cleanly in the compact top bar. */
  public getSettingsButton(): HTMLButtonElement {
    return this.settingsBtn;
  }

  public getMiniMapElement(): HTMLElement {
    return this.dock;
  }

  /** Legacy no-op kept for clean wiring compatibility. */
  public attachLogbookButton(_btn: HTMLButtonElement): void {
    // Mounted inside SpyWatchUI top bar in Piece 6.6
  }

  public isFullMapOpen(): boolean {
    return this.fullMap.isOpen();
  }

  public closeFullMap(): void {
    this.fullMap.close();
  }

  public refreshFullMapIfOpen(): void {
    if (this.fullMap.isOpen()) {
      this.fullMap.redraw(this.lastX, this.lastZ, this.lastYaw, this.lastCarrying);
    }
  }

  public update(deltaSeconds: number, x: number, z: number, yaw: number, carryingCrate: boolean): void {
    this.lastX = x;
    this.lastZ = z;
    this.lastYaw = yaw;
    this.lastCarrying = carryingCrate;

    this.elapsed += deltaSeconds;
    this.npcTickAccum += deltaSeconds;
    if (this.elapsed < REDRAW_INTERVAL_SEC) return;
    this.elapsed = 0;

    const npcPulse = this.providers.getNpcBlips ? Math.floor(this.npcTickAccum * 4) : 0;
    const bearing = ((Math.round((-yaw * 180) / Math.PI) % 360) + 360) % 360;
    const drawKey = `${x.toFixed(1)},${z.toFixed(1)},${Math.round(yaw * 20)},${carryingCrate ? 1 : 0},${npcPulse}`;
    if (drawKey === this.lastDrawKey) return;
    this.lastDrawKey = drawKey;

    if (bearing !== this.lastBearing) {
      this.lastBearing = bearing;
      const idx = Math.round(bearing / 45) % 8;
      const leftIdx = (idx + 7) % 8;
      const rightIdx = (idx + 1) % 8;
      this.compassEl.textContent = `${CARDINALS[leftIdx]}  ${CARDINALS[idx]} ${bearing}°  ${CARDINALS[rightIdx]}`;
    }

    this.drawRadar(x, z, yaw, carryingCrate);
  }

  public forceRedraw(x: number, z: number, yaw: number, carryingCrate: boolean): void {
    this.elapsed = REDRAW_INTERVAL_SEC;
    this.lastDrawKey = '';
    this.update(0, x, z, yaw, carryingCrate);
    this.refreshFullMapIfOpen();
  }

  public dispose(): void {
    this.fullMap.dispose();
    this.dock.remove();
  }

  private drawRadar(px: number, pz: number, yaw: number, carryingCrate: boolean): void {
    if (!this.ctx) return;
    const size = this.canvas.clientWidth || 126;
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

    const altM = this.providers.getAirMapData?.()?.plane.y ?? 0;
    const airZoom = altM > 6 || Boolean(this.providers.getAirMapData?.()?.plane.airborne);
    const radarRadiusM = airZoom ? Math.min(230, 145 + altM * 0.9) : 32;
    const scale = size / (radarRadiusM * 2);
    const cx = size * 0.5;
    const cy = size * 0.5 + 6;

    // Subtle ocean/coastline tint ring when airborne so map never looks like a blank grid
    if (airZoom) {
      ctx.fillStyle = '#183344';
      ctx.fillRect(0, 16, size, size - 16);
      ctx.fillStyle = '#1e3529';
      ctx.fillRect(cx + (-360 - px) * scale, cy + (-360 - pz) * scale, 720 * scale, 720 * scale);
      ctx.strokeStyle = 'rgba(120, 200, 225, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + (-360 - px) * scale, cy + (-360 - pz) * scale, 720 * scale, 720 * scale);
    }

    // Subtle North-up radar grid centered on player
    ctx.strokeStyle = 'rgba(180, 210, 225, 0.09)';
    ctx.lineWidth = 1;
    const gridStep = airZoom ? 60 : 6;
    const offX = ((px % gridStep) + gridStep) % gridStep;
    const offZ = ((pz % gridStep) + gridStep) % gridStep;
    for (let g = -radarRadiusM; g <= radarRadiusM; g += gridStep) {
      const gx = cx + (g - offX) * scale;
      const gz = cy + (g - offZ) * scale;
      ctx.beginPath(); ctx.moveTo(gx, 16); ctx.lineTo(gx, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, gz); ctx.lineTo(size, gz); ctx.stroke();
    }

    drawTownZonesRadar(ctx, cx, cy, px, pz, scale, size);
    drawDrivingYardRadar(ctx, cx, cy, px, pz, scale, size);
    if (this.providers.getAirMapData) drawAirstripRadar(ctx, this.providers.getAirMapData(), cx, cy, px, pz, scale, size);

    if (!airZoom) {
      ctx.strokeStyle = 'rgba(230, 237, 242, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx - px * scale, cy - pz * scale, 2.7 * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(130, 152, 168, 0.62)';
      for (let i = 0; i < this.obstacles.length; i += 1) {
        const o = this.obstacles[i];
        const rx = cx + (o.minX - px) * scale;
        const ry = cy + (o.minZ - pz) * scale;
        const rw = (o.maxX - o.minX) * scale;
        const rh = (o.maxZ - o.minZ) * scale;
        if (rx + rw < 0 || rx > size || ry + rh < 16 || ry > size) continue;
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    const pad = 7;
    if (!this.mapBtn.dataset.gpsDead) {
      for (let i = 0; i < MAP_STATIONS.length; i += 1) {
        const m = MAP_STATIONS[i];
        const sx = Math.min(size - pad, Math.max(pad, cx + (m.x - px) * scale));
        const sy = Math.min(size - pad, Math.max(22, cy + (m.z - pz) * scale));
        const r = m.id === 'oddjob_drop' && carryingCrate ? 4.4 : 3.2;
        drawMarkerShape(ctx, m.shape, sx, sy, r, m.color);
      }
      if (this.providers.getVehicleBlips) {
        const beacon = this.providers.getLessonBeacon ? this.providers.getLessonBeacon() : null;
        drawVehiclesRadar(ctx, this.providers.getVehicleBlips(), beacon, cx, cy, px, pz, scale, size);
      }
      if (this.providers.getNpcBlips) drawNpcBlipsRadar(ctx, this.providers.getNpcBlips(), cx, cy, px, pz, scale, size);
    }
    drawPlayerArrow(ctx, cx, cy, yaw, airZoom ? 4.2 : 5.0);
    if (this.mapBtn.dataset.gpsDead) {
      ctx.fillStyle = 'rgba(10,14,18,0.58)'; ctx.fillRect(0, 16, size, size - 16);
      ctx.fillStyle = '#ff9c99'; ctx.font = '800 8px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.fillText('PHONE 0% · GPS OFF', size * 0.5, size - 10);
    }
  }
}
