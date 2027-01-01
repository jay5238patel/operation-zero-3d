import type { MemoryStore } from '../memory/MemoryStore';
import {
  clampPlacement,
  cloneProfileLayout,
  createDefaultButtonLayouts,
  createDefaultOrientationLayouts,
  detectLayoutOrientation,
  PROFILE_CONTROL_DEFS,
  sanitizeButtonLayouts,
  type ButtonLayouts,
  type ButtonPlacement,
  type ControlProfileId,
  type LayoutOrientation,
  type ProfileLayout,
} from './ButtonLayoutDefaults';
import {
  clampFullscreenPlacement,
  clampMinimapPlacement,
  clampPunchPlacement,
  clampStatusCardPlacement,
  migrateLegacyUsePlacement,
} from './HudLayoutDefaults';

export type LayoutListener = (orientation: LayoutOrientation, layouts: ButtonLayouts) => void;

/** Persists and applies per-orientation layouts (On-Foot, HUD, Car, Aeroplane) inside MemoryStore. */
export class ButtonLayoutStore {
  private readonly store: MemoryStore;
  private readonly listeners = new Set<LayoutListener>();
  private readonly unsubscribeStore: () => void;
  private orientation: LayoutOrientation = detectLayoutOrientation();
  private lastEmittedOrientation: LayoutOrientation = this.orientation;

  constructor(store: MemoryStore) {
    this.store = store;
    this.ensureLayouts();
    this.unsubscribeStore = this.store.subscribe(() => {
      this.ensureLayouts();
      this.emit();
    });
    window.addEventListener('resize', this.handleViewportChange, { passive: true });
    window.addEventListener('orientationchange', this.handleViewportChange, { passive: true });
  }

  public get currentOrientation(): LayoutOrientation { return this.orientation; }

  public getShowFps(): boolean {
    return this.store.data.showFps !== false;
  }

  public async setShowFps(visible: boolean): Promise<boolean> {
    this.store.data.showFps = visible;
    this.emit();
    return this.store.saveNow();
  }

  public subscribe(listener: LayoutListener): () => void {
    this.listeners.add(listener);
    listener(this.orientation, this.ensureLayouts());
    return () => { this.listeners.delete(listener); };
  }

  public getProfileLayout(
    profile: ControlProfileId,
    orientation: LayoutOrientation = this.orientation,
  ): ProfileLayout {
    return cloneProfileLayout(this.ensureLayouts()[orientation][profile]);
  }

  public getAllLayouts(): ButtonLayouts {
    const src = this.ensureLayouts();
    return {
      portrait: {
        onFoot: cloneProfileLayout(src.portrait.onFoot),
        hud: cloneProfileLayout(src.portrait.hud),
        car: cloneProfileLayout(src.portrait.car),
        aeroplane: cloneProfileLayout(src.portrait.aeroplane),
      },
      landscape: {
        onFoot: cloneProfileLayout(src.landscape.onFoot),
        hud: cloneProfileLayout(src.landscape.hud),
        car: cloneProfileLayout(src.landscape.car),
        aeroplane: cloneProfileLayout(src.landscape.aeroplane),
      },
    };
  }

  public getDefaultProfileLayout(
    profile: ControlProfileId,
    orientation: LayoutOrientation = this.orientation,
  ): ProfileLayout {
    return createDefaultOrientationLayouts(orientation)[profile];
  }

  public async saveProfileLayouts(
    orientation: LayoutOrientation,
    updates: Partial<Record<ControlProfileId, ProfileLayout>>,
    showFps?: boolean,
  ): Promise<boolean> {
    const layouts = this.ensureLayouts();
    const target = layouts[orientation];
    const profiles = Object.keys(updates) as ControlProfileId[];
    for (let i = 0; i < profiles.length; i += 1) {
      const profileId = profiles[i];
      const next = updates[profileId];
      if (!next) continue;
      const sanitized: ProfileLayout = {};
      const keys = Object.keys(next);
      for (let j = 0; j < keys.length; j += 1) {
        const k = keys[j];
        sanitized[k] = clampPlacement(next[k]);
      }
      target[profileId] = sanitized;
    }

    // Keep `use` button strictly single-source-of-truth synced between onFoot and hud
    if (updates.onFoot?.use) target.hud.use = clampPlacement(updates.onFoot.use);
    else if (updates.hud?.use) target.onFoot.use = clampPlacement(updates.hud.use);

    this.store.data.buttonLayouts = layouts;
    if (typeof showFps === 'boolean') this.store.data.showFps = showFps;
    this.emit();
    return this.store.saveNow();
  }

  public async resetProfile(
    profile: ControlProfileId,
    orientation: LayoutOrientation = this.orientation,
  ): Promise<boolean> {
    const defaults = createDefaultOrientationLayouts(orientation)[profile];
    return this.saveProfileLayouts(orientation, { [profile]: defaults });
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleViewportChange);
    window.removeEventListener('orientationchange', this.handleViewportChange);
    this.unsubscribeStore();
    this.listeners.clear();
  }

  private ensureLayouts(): ButtonLayouts {
    if (!this.store.data.buttonLayouts) {
      this.store.data.buttonLayouts = createDefaultButtonLayouts();
    } else {
      this.store.data.buttonLayouts = sanitizeButtonLayouts(this.store.data.buttonLayouts);
    }
    migrateLandscapeCarLayout(this.store.data.buttonLayouts.landscape.car);
    migrateLegacyUsePlacement('portrait', this.store.data.buttonLayouts.portrait.onFoot);
    migrateLegacyUsePlacement('landscape', this.store.data.buttonLayouts.landscape.onFoot);
    clampPunchPlacement('portrait', this.store.data.buttonLayouts.portrait.onFoot);
    clampPunchPlacement('landscape', this.store.data.buttonLayouts.landscape.onFoot);
    clampMinimapPlacement('portrait', this.store.data.buttonLayouts.portrait.hud);
    clampMinimapPlacement('landscape', this.store.data.buttonLayouts.landscape.hud);
    clampStatusCardPlacement('portrait', this.store.data.buttonLayouts.portrait.hud);
    clampStatusCardPlacement('landscape', this.store.data.buttonLayouts.landscape.hud);
    clampFullscreenPlacement('portrait', this.store.data.buttonLayouts.portrait.hud);
    clampFullscreenPlacement('landscape', this.store.data.buttonLayouts.landscape.hud);
    this.store.data.buttonLayouts.portrait.hud.use = { ...this.store.data.buttonLayouts.portrait.onFoot.use };
    this.store.data.buttonLayouts.landscape.hud.use = { ...this.store.data.buttonLayouts.landscape.onFoot.use };
    return this.store.data.buttonLayouts;
  }

  private readonly handleViewportChange = (): void => {
    const next = detectLayoutOrientation();
    this.orientation = next;
    if (next !== this.lastEmittedOrientation) {
      this.lastEmittedOrientation = next;
      this.emit();
    }
  };

  private emit(): void {
    const layouts = this.ensureLayouts();
    for (const listener of this.listeners) listener(this.orientation, layouts);
  }
}

/** Applies center-anchored percentage position, scale, and opacity to a HUD control element. */
export function applyPlacementToElement(el: HTMLElement, placement: ButtonPlacement | undefined): void {
  if (!placement) return;
  const p = clampPlacement(placement);
  el.classList.add('oz-placed');
  el.style.left = `${p.x}%`;
  el.style.top = `${p.y}%`;
  el.style.setProperty('--oz-scale', String(p.scale));
  el.style.opacity = String(p.opacity);
}

const REF_LAND_W = 844;
const REF_LAND_H = 390;
const MINIMAP_LEFT_PX = REF_LAND_W - 10 - 97;
const MINIMAP_CLEAR_TOP_PX = 10 + 97 + 16;

function migrateLandscapeCarLayout(carLayout: ProfileLayout): void {
  const exit = carLayout.exit;
  if (exit && Math.abs(exit.x - 91) <= 1.5 && Math.abs(exit.y - 36) <= 2.5) {
    carLayout.exit = clampPlacement({ ...exit, x: 70.5, y: 56 });
  }
  const defs = PROFILE_CONTROL_DEFS.car;
  for (let i = 0; i < defs.length; i += 1) {
    const def = defs[i];
    const pl = carLayout[def.id];
    if (!pl) continue;
    const halfW = (def.w * pl.scale) * 0.5;
    const halfH = (def.h * pl.scale) * 0.5;
    const rightPx = (pl.x / 100) * REF_LAND_W + halfW;
    const topPx = (pl.y / 100) * REF_LAND_H - halfH;
    if (rightPx > MINIMAP_LEFT_PX - 8 && topPx < MINIMAP_CLEAR_TOP_PX) {
      const safeY = ((MINIMAP_CLEAR_TOP_PX + halfH) / REF_LAND_H) * 100;
      carLayout[def.id] = clampPlacement({ ...pl, y: Math.max(pl.y, safeY) });
    }
  }
}
