import type { ButtonPlacement, ControlDef, LayoutOrientation, ProfileLayout } from './ButtonLayoutDefaults';

export const HUD_CONTROL_DEFS: ReadonlyArray<ControlDef> = [
  { id: 'minimap', label: 'Mini-Map', icon: 'map', shape: 'paddle', w: 106, h: 106 },
  { id: 'hpBar', label: 'HP Bar', icon: 'heart', shape: 'pill', w: 204, h: 34 },
  { id: 'survivalHud', label: 'Funds Card', icon: 'wallet', shape: 'paddle', w: 176, h: 78 },
  { id: 'topBar', label: 'Watch Bar', icon: 'clock', shape: 'pill', w: 248, h: 28 },
  { id: 'statusCard', label: 'Stance', icon: 'stance', shape: 'pill', w: 136, h: 34 },
  { id: 'debugHud', label: 'FPS Box', icon: 'fps', shape: 'paddle', w: 172, h: 38 },
  { id: 'use', label: 'Use Btn', icon: 'use', shape: 'pill', w: 126, h: 34 },
  { id: 'fullscreen', label: 'Fullscrn', icon: 'fullscreen', shape: 'circle', w: 32, h: 32 },
  { id: 'switchPanel', label: 'Switches', icon: 'switches', shape: 'pill', w: 158, h: 30 },
];

export const HUD_DEFAULT_PORTRAIT: Record<string, ButtonPlacement> = {
  minimap: { x: 82.5, y: 8.8, scale: 1, opacity: 1 },
  hpBar: { x: 50, y: 94, scale: 1, opacity: 1 },
  survivalHud: { x: 25.5, y: 15.5, scale: 1, opacity: 1 },
  topBar: { x: 50, y: 29, scale: 1, opacity: 1 },
  statusCard: { x: 50, y: 24.5, scale: 1, opacity: 1 },
  debugHud: { x: 26, y: 4.5, scale: 1, opacity: 1 },
  use: { x: 56, y: 60.5, scale: 1, opacity: 0.96 },
  fullscreen: { x: 58.5, y: 4.5, scale: 1, opacity: 0.92 },
  switchPanel: { x: 50, y: 36.5, scale: 1, opacity: 0.96 },
};

export const HUD_DEFAULT_LANDSCAPE: Record<string, ButtonPlacement> = {
  minimap: { x: 92.8, y: 16.5, scale: 1, opacity: 1 },
  hpBar: { x: 50, y: 91.5, scale: 1, opacity: 1 },
  survivalHud: { x: 13, y: 25, scale: 1, opacity: 1 },
  topBar: { x: 49, y: 5.5, scale: 1, opacity: 1 },
  statusCard: { x: 77.5, y: 9.0, scale: 1, opacity: 1 },
  debugHud: { x: 13.5, y: 6.5, scale: 1, opacity: 1 },
  use: { x: 67.5, y: 52, scale: 1, opacity: 0.96 },
  fullscreen: { x: 27.5, y: 6.5, scale: 1, opacity: 0.92 },
  switchPanel: { x: 50, y: 22.5, scale: 1, opacity: 0.96 },
};

export const MINIMAP_TOP_MARGIN_PX = 10;
export const STATUS_MINIMAP_GAP_PX = 14;

export function getMinimapRenderedSizePx(orientation: LayoutOrientation): number {
  return orientation === 'landscape' ? 97 : 111;
}

/** Clamps saved/default minimap vertical center so its top compass strip stays >=10px from top edge. */
export function clampMinimapPlacement(
  orientation: LayoutOrientation,
  hudLayout: ProfileLayout,
): void {
  const m = hudLayout.minimap;
  if (!m) return;
  const refH = orientation === 'landscape' ? 390 : 844;
  const halfH = (getMinimapRenderedSizePx(orientation) * m.scale) * 0.5;
  const minCenterY = ((MINIMAP_TOP_MARGIN_PX + halfH) / refH) * 100;
  const roundedMinY = Math.ceil(minCenterY * 10) / 10;
  if (m.y < roundedMinY) {
    hudLayout.minimap = { ...m, y: roundedMinY };
  }
}

/** Clamps saved/default statusCard so Landscape stays >=10px from top and >=14px left of Mini-Map. */
export function clampStatusCardPlacement(
  orientation: LayoutOrientation,
  hudLayout: ProfileLayout,
): void {
  const sc = hudLayout.statusCard;
  if (!sc) return;
  if (orientation !== 'landscape') return;
  const refW = 844;
  const refH = 390;
  const cardW = 114 * sc.scale;
  const cardH = 36 * sc.scale;
  const minY = Math.ceil(((MINIMAP_TOP_MARGIN_PX + cardH * 0.5) / refH) * 1000) / 10;
  const mm = hudLayout.minimap ?? HUD_DEFAULT_LANDSCAPE.minimap;
  const mmW = getMinimapRenderedSizePx('landscape') * mm.scale;
  const mmCenterX = Math.min(refW - 8 - mmW * 0.5, (mm.x / 100) * refW);
  const mmLeft = mmCenterX - mmW * 0.5;
  const maxX = Math.floor(((mmLeft - STATUS_MINIMAP_GAP_PX - cardW * 0.5) / refW) * 1000) / 10;
  const nextX = sc.x > maxX ? maxX : sc.x;
  const nextY = sc.y < minY ? minY : sc.y;
  if (nextX !== sc.x || nextY !== sc.y) {
    hudLayout.statusCard = { ...sc, x: nextX, y: nextY };
  }
}

export function createDefaultHudLayout(orientation: LayoutOrientation): ProfileLayout {
  const src = orientation === 'portrait' ? HUD_DEFAULT_PORTRAIT : HUD_DEFAULT_LANDSCAPE;
  const out: ProfileLayout = {};
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    out[k] = { ...src[k] };
  }
  return out;
}

/** One-time safe migration: shifts legacy default `use` button positions clear of Portrait Sprint-Lock padlock & AIM. */
export function migrateLegacyUsePlacement(orientation: LayoutOrientation, onFootLayout: ProfileLayout): void {
  const u = onFootLayout.use;
  if (!u) return;
  if (orientation === 'portrait') {
    const isLegacy71 = Math.abs(u.x - 76) <= 1 && Math.abs(u.y - 65.5) <= 1.2;
    const isLegacy80 = Math.abs(u.x - 46) <= 1.2 && Math.abs(u.y - 66.5) <= 1.2;
    if (isLegacy71 || isLegacy80) {
      onFootLayout.use = { ...u, x: 56, y: 60.5 };
    }
  } else {
    if (Math.abs(u.x - 84.5) <= 1 && Math.abs(u.y - 49) <= 1.2) {
      onFootLayout.use = { ...u, x: 67.5, y: 52 };
    }
  }
}

/** Legacy-safe clamp: ensures punch button is present, bounded, and never overlaps top-left AGENT ZERO card. */
export function clampPunchPlacement(orientation: LayoutOrientation, onFootLayout: ProfileLayout): void {
  const defX = orientation === 'portrait' ? 60 : 76.5;
  const defY = 83;
  const p = onFootLayout.punch;
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || (p.x < 34 && p.y < 38)) {
    onFootLayout.punch = { x: defX, y: defY, scale: 1, opacity: 0.96 };
    return;
  }
  const scale = Number.isFinite(p.scale) ? Math.min(Math.max(p.scale, 0.7), 1.4) : 1;
  const opacity = Number.isFinite(p.opacity) ? Math.min(Math.max(p.opacity, 0.35), 1) : 0.96;
  onFootLayout.punch = {
    x: Math.round(Math.min(Math.max(p.x, 4), 96) * 10) / 10,
    y: Math.round(Math.min(Math.max(p.y, 4), 96) * 10) / 10,
    scale: Math.round(scale * 100) / 100,
    opacity: Math.round(opacity * 100) / 100,
  };
}

/** Prevents legacy/saved fullscreen positions from overlapping bottom-right Aeroplane BRAKE / GAS buttons. */
export function clampFullscreenPlacement(orientation: LayoutOrientation, hudLayout: ProfileLayout): void {
  const fs = hudLayout.fullscreen;
  const def = orientation === 'portrait' ? HUD_DEFAULT_PORTRAIT.fullscreen : HUD_DEFAULT_LANDSCAPE.fullscreen;
  if (!fs || !Number.isFinite(fs.x) || !Number.isFinite(fs.y)) {
    hudLayout.fullscreen = { ...def };
    return;
  }
  if (fs.x > 68 && fs.y > 76) {
    hudLayout.fullscreen = { ...fs, x: def.x, y: def.y };
  }
}

/** Safe helper to apply center-anchored percentage position, scale, and opacity to a HUD element. */
export function applyHudPlacement(el: HTMLElement | null | undefined, placement: ButtonPlacement | undefined): void {
  if (!el || !placement) return;
  el.classList.add('oz-hud-placed');
  el.style.left = `${placement.x}%`;
  el.style.top = `${placement.y}%`;
  el.style.right = 'auto';
  el.style.bottom = 'auto';
  el.style.setProperty('--oz-scale', String(placement.scale));
  el.style.transform = `translate(-50%, -50%) scale(${placement.scale})`;
  el.style.transformOrigin = 'center center';
  el.style.opacity = String(placement.opacity);
}
