import type { MemoryStore } from '../memory/MemoryStore';
import {
  clampPlacement,
  cloneProfileLayout,
  createDefaultButtonLayouts,
  createDefaultOrientationLayouts,
  detectLayoutOrientation,
  sanitizeButtonLayouts,
  type ButtonLayouts,
  type ButtonPlacement,
  type ControlProfileId,
  type LayoutOrientation,
  type ProfileLayout,
} from './ButtonLayoutDefaults';

export type LayoutListener = (orientation: LayoutOrientation, layouts: ButtonLayouts) => void;

/** Persists and applies per-orientation button layouts (On-Foot, Car, Aeroplane) inside MemoryStore. */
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

  public get currentOrientation(): LayoutOrientation {
    return this.orientation;
  }

  public subscribe(listener: LayoutListener): () => void {
    this.listeners.add(listener);
    listener(this.orientation, this.ensureLayouts());
    return () => {
      this.listeners.delete(listener);
    };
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
        car: cloneProfileLayout(src.portrait.car),
        aeroplane: cloneProfileLayout(src.portrait.aeroplane),
      },
      landscape: {
        onFoot: cloneProfileLayout(src.landscape.onFoot),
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

    this.store.data.buttonLayouts = layouts;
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
    for (const listener of this.listeners) {
      listener(this.orientation, layouts);
    }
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
