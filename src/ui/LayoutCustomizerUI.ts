import './customizer.css';
import {
  clampPlacement,
  cloneProfileLayout,
  PROFILE_CONTROL_DEFS,
  type ButtonPlacement,
  type ControlDef,
  type ControlProfileId,
  type LayoutOrientation,
  type ProfileLayout,
} from './ButtonLayoutDefaults';
import type { ButtonLayoutStore } from './ButtonLayoutStore';
import type { GraphicsQuality } from '../core/GraphicsSettings';
import { createControlIcon } from './ControlIcons';
import { buildCustomizerPanel, type CustomizerPanelRefs } from './CustomizerPanel';
import { el } from './LogbookBackupTab';

export interface GraphicsToggleHooks {
  getQuality: () => GraphicsQuality;
  setQuality: (quality: GraphicsQuality) => { antialiasPendingReload: boolean };
}

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** BGMI-style interactive drag-and-drop Controls Layout Customizer with On-Foot, Car, and Aeroplane profiles. */
export class LayoutCustomizerUI {
  private readonly store: ButtonLayoutStore;
  private readonly graphicsHooks?: GraphicsToggleHooks;
  private readonly overlay: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly panel: CustomizerPanelRefs;
  private readonly itemEls = new Map<string, HTMLButtonElement>();
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private activeProfile: ControlProfileId = 'onFoot';
  private activeOrientation: LayoutOrientation = 'portrait';
  private selectedId = 'joystick';
  private drafts: Record<ControlProfileId, ProfileLayout> = { onFoot: {}, car: {}, aeroplane: {} };

  private dragPointerId: number | null = null;
  private dragId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  constructor(container: HTMLElement, store: ButtonLayoutStore, graphicsHooks?: GraphicsToggleHooks) {
    this.store = store;
    this.graphicsHooks = graphicsHooks;

    this.overlay = el('div', 'oz-cust-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Controls Layout Customizer');

    this.stage = el('div', 'oz-cust-stage');
    this.stage.append(
      el('div', 'oz-cust-ghost oz-cust-ghost--hp', 'HP Bar'),
      el('div', 'oz-cust-ghost oz-cust-ghost--map', 'Mini-Map'),
    );

    this.panel = buildCustomizerPanel({
      onClose: () => this.close(),
      onSelectProfile: (id) => this.switchProfile(id),
      onChangeScale: (val) => this.updateSelected('scale', val),
      onChangeOpacity: (val) => this.updateSelected('opacity', val),
      onToggleGraphics: (q) => this.handleGraphicsToggle(q),
      onReset: () => this.handleReset(),
      onSave: () => void this.handleSaveAndExit(),
    });

    this.overlay.append(this.stage, this.panel.panel);
    container.appendChild(this.overlay);
    this.syncGraphicsButtons(false);
    this.bindEvents();
  }

  public isOpen(): boolean { return this.openState; }

  public open(profile: ControlProfileId = 'onFoot'): void {
    this.activeOrientation = this.store.currentOrientation;
    this.panel.oriEl.textContent = this.activeOrientation;
    this.drafts = {
      onFoot: cloneProfileLayout(this.store.getProfileLayout('onFoot', this.activeOrientation)),
      car: cloneProfileLayout(this.store.getProfileLayout('car', this.activeOrientation)),
      aeroplane: cloneProfileLayout(this.store.getProfileLayout('aeroplane', this.activeOrientation)),
    };
    this.openState = true;
    this.overlay.classList.add('oz-cust-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.syncGraphicsButtons(false);
    this.switchProfile(profile);
  }

  private handleGraphicsToggle(quality: GraphicsQuality): void {
    if (!this.graphicsHooks) return;
    this.syncGraphicsButtons(this.graphicsHooks.setQuality(quality).antialiasPendingReload);
  }

  private syncGraphicsButtons(pendingReload: boolean): void {
    const q = this.graphicsHooks?.getQuality() ?? 'smooth';
    this.panel.gfxSmoothBtn.classList.toggle('oz-cust-tab--active', q === 'smooth');
    this.panel.gfxSharpBtn.classList.toggle('oz-cust-tab--active', q === 'sharp');
    this.panel.gfxHintEl.textContent = pendingReload ? 'Reload for AA change' : q === 'smooth' ? '1.0x DPR · Fast' : 'Up to 1.5x DPR';
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.dragPointerId = null;
    this.dragId = null;
    this.overlay.classList.remove('oz-cust-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private switchProfile(profile: ControlProfileId): void {
    this.activeProfile = profile;
    for (const [id, btn] of this.panel.tabBtns) btn.classList.toggle('oz-cust-tab--active', id === profile);
    const defs = PROFILE_CONTROL_DEFS[profile];
    this.selectedId = defs[0].id;
    this.renderStage(defs);
    this.syncSliders();
  }

  private renderStage(defs: ReadonlyArray<ControlDef>): void {
    const oldItems = this.stage.querySelectorAll('.oz-cust-item');
    for (let i = 0; i < oldItems.length; i += 1) oldItems[i].remove();
    this.itemEls.clear();

    const layout = this.drafts[this.activeProfile];
    for (let i = 0; i < defs.length; i += 1) {
      const def = defs[i];
      const placement = layout[def.id] ?? { x: 50, y: 60, scale: 1, opacity: 0.9 };
      const btn = el('button', `oz-cust-item oz-cust-item--${def.shape}`);
      btn.type = 'button';
      btn.setAttribute('data-control-id', def.id);
      btn.setAttribute('aria-label', `${def.label} control`);
      btn.style.width = `${def.w}px`;
      btn.style.height = `${def.h}px`;
      btn.appendChild(createControlIcon(def.icon, 'oz-cust-item__icon'));
      if (def.shape !== 'circle' || this.activeProfile !== 'onFoot') {
        btn.appendChild(el('span', 'oz-cust-item__label', def.label));
      }
      this.applyPreview(btn, placement);
      btn.classList.toggle('oz-cust-item--selected', def.id === this.selectedId);
      btn.addEventListener('pointerdown', (e) => this.startDrag(e, def.id, btn));
      this.itemEls.set(def.id, btn);
      this.stage.appendChild(btn);
    }
  }

  private startDrag(e: PointerEvent, id: string, node: HTMLButtonElement): void {
    e.preventDefault();
    e.stopPropagation();
    this.selectControl(id);
    this.dragPointerId = e.pointerId;
    this.dragId = id;
    const rect = node.getBoundingClientRect();
    this.dragOffsetX = e.clientX - (rect.left + rect.width * 0.5);
    this.dragOffsetY = e.clientY - (rect.top + rect.height * 0.5);
    try { node.setPointerCapture(e.pointerId); } catch { /* ignore synthetic events */ }
  }

  private selectControl(id: string): void {
    this.selectedId = id;
    for (const [key, node] of this.itemEls) node.classList.toggle('oz-cust-item--selected', key === id);
    this.syncSliders();
  }

  private updateSelected(field: 'scale' | 'opacity', value: number): void {
    const layout = this.drafts[this.activeProfile];
    const current = layout[this.selectedId];
    if (!current) return;
    const next = clampPlacement({ ...current, [field]: value });
    layout[this.selectedId] = next;
    const node = this.itemEls.get(this.selectedId);
    if (node) this.applyPreview(node, next);
    this.syncSliders();
  }

  private syncSliders(): void {
    const def = PROFILE_CONTROL_DEFS[this.activeProfile].find((d) => d.id === this.selectedId);
    const p = this.drafts[this.activeProfile][this.selectedId];
    if (!p) return;
    this.panel.selectedEl.textContent = `Selected: ${def?.label ?? this.selectedId}`;
    this.panel.sizeSlider.value = String(p.scale);
    this.panel.sizeVal.textContent = `${p.scale.toFixed(2)}×`;
    this.panel.opacitySlider.value = String(p.opacity);
    this.panel.opacityVal.textContent = `${Math.round(p.opacity * 100)}%`;
  }

  private applyPreview(node: HTMLElement, p: ButtonPlacement): void {
    node.style.left = `${p.x}%`;
    node.style.top = `${p.y}%`;
    node.style.setProperty('--oz-scale', String(p.scale));
    node.style.opacity = String(p.opacity);
  }

  private handleReset(): void {
    this.drafts[this.activeProfile] = cloneProfileLayout(this.store.getDefaultProfileLayout(this.activeProfile, this.activeOrientation));
    this.renderStage(PROFILE_CONTROL_DEFS[this.activeProfile]);
    this.syncSliders();
  }

  private async handleSaveAndExit(): Promise<void> {
    await this.store.saveProfileLayouts(this.activeOrientation, this.drafts);
    this.close();
  }

  private bindEvents(): void {
    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) this.listen(this.overlay, STOP_EVENTS[i], stop);
    this.listen(this.stage, 'pointermove', (e) => {
      const pe = e as PointerEvent;
      if (this.dragPointerId === null || pe.pointerId !== this.dragPointerId || !this.dragId) return;
      pe.preventDefault();
      const current = this.drafts[this.activeProfile][this.dragId];
      if (!current) return;
      const next = clampPlacement({
        ...current,
        x: ((pe.clientX - this.dragOffsetX) / Math.max(window.innerWidth, 1)) * 100,
        y: ((pe.clientY - this.dragOffsetY) / Math.max(window.innerHeight, 1)) * 100,
      });
      this.drafts[this.activeProfile][this.dragId] = next;
      const node = this.itemEls.get(this.dragId);
      if (node) this.applyPreview(node, next);
    });
    const endDrag = (e: Event): void => {
      if ((e as PointerEvent).pointerId === this.dragPointerId) { this.dragPointerId = null; this.dragId = null; }
    };
    this.listen(window, 'pointerup', endDrag);
    this.listen(window, 'pointercancel', endDrag);
    this.listen(window, 'keydown', (e) => { if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); } });
    this.listen(window, 'resize', () => { if (this.openState && this.store.currentOrientation !== this.activeOrientation) this.open(this.activeProfile); });
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
