import './customizer.css';
import {
  clampPlacement,
  cloneProfileLayout,
  PROFILE_CONTROL_DEFS,
  type ControlProfileId,
  type LayoutOrientation,
  type ProfileLayout,
} from './ButtonLayoutDefaults';
import type { ButtonLayoutStore } from './ButtonLayoutStore';
import type { GraphicsQuality } from '../core/GraphicsSettings';
import { buildCustomizerPanel, type CustomizerPanelRefs, type CustomizerTabId } from './CustomizerPanel';
import { applyPreviewPlacement, clearCustomizerStage, renderCustomizerStage } from './CustomizerStage';
import { el } from './LogbookBackupTab';

export interface CustomizerHooks {
  getQuality: () => GraphicsQuality;
  setQuality: (quality: GraphicsQuality) => { antialiasPendingReload: boolean };
  getCodename: () => string;
  getRank: () => string;
  setCodename: (name: string) => void;
}

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** BGMI-style 5-tab interactive HUD, Controls, Graphics & Agent Profile Customizer. */
export class LayoutCustomizerUI {
  private readonly store: ButtonLayoutStore;
  private readonly hooks?: CustomizerHooks;
  private readonly overlay: HTMLDivElement;
  private readonly stage: HTMLDivElement;
  private readonly panel: CustomizerPanelRefs;
  private readonly itemEls = new Map<string, HTMLButtonElement>();
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private activeTab: CustomizerTabId = 'onFoot';
  private activeOrientation: LayoutOrientation = 'portrait';
  private selectedId = 'joystick';
  private draftShowFps = true;
  private draftCodename = 'Agent Zero';
  private drafts: Record<ControlProfileId, ProfileLayout> = { onFoot: {}, hud: {}, car: {}, aeroplane: {} };

  private dragPointerId: number | null = null;
  private dragId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  constructor(container: HTMLElement, store: ButtonLayoutStore, hooks?: CustomizerHooks) {
    this.store = store;
    this.hooks = hooks;
    this.overlay = el('div', 'oz-cust-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'HUD and Controls Customizer');
    this.stage = el('div', 'oz-cust-stage');

    this.panel = buildCustomizerPanel({
      onClose: () => this.close(),
      onSelectTab: (id) => this.switchTab(id),
      onChangeScale: (val) => this.updateSelected('scale', val),
      onChangeOpacity: (val) => this.updateSelected('opacity', val),
      onToggleFps: () => { this.draftShowFps = !this.draftShowFps; this.syncFpsToggle(); },
      onToggleGraphics: (q) => this.handleGraphicsToggle(q),
      onChangeCodename: (name) => { this.draftCodename = name; },
      getCodename: () => this.draftCodename,
      getRank: () => this.hooks?.getRank() ?? 'Recruit',
      getQuality: () => this.hooks?.getQuality() ?? 'balanced',
      onReset: () => this.handleReset(),
      onSave: () => void this.handleSaveAndExit(),
    });
    this.overlay.append(this.stage, this.panel.panel);
    container.appendChild(this.overlay);
    this.bindEvents();
  }

  public isOpen(): boolean { return this.openState; }

  public open(tab: CustomizerTabId = 'onFoot'): void {
    this.activeOrientation = this.store.currentOrientation;
    this.panel.oriEl.textContent = this.activeOrientation;
    this.draftShowFps = this.store.getShowFps();
    this.draftCodename = this.hooks?.getCodename() ?? 'Agent Zero';
    this.drafts = {
      onFoot: cloneProfileLayout(this.store.getProfileLayout('onFoot', this.activeOrientation)),
      hud: cloneProfileLayout(this.store.getProfileLayout('hud', this.activeOrientation)),
      car: cloneProfileLayout(this.store.getProfileLayout('car', this.activeOrientation)),
      aeroplane: cloneProfileLayout(this.store.getProfileLayout('aeroplane', this.activeOrientation)),
    };
    this.openState = true;
    this.overlay.classList.add('oz-cust-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.syncFpsToggle();
    this.syncProfile(false);
    this.switchTab(tab);
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false; this.dragPointerId = null; this.dragId = null;
    this.overlay.classList.remove('oz-cust-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private switchTab(tab: CustomizerTabId): void {
    this.activeTab = tab;
    for (const [id, btn] of this.panel.tabBtns) btn.classList.toggle('oz-cust-tab--active', id === tab);
    const isProfile = tab === 'profile';
    this.panel.profileTab.root.style.display = isProfile ? 'flex' : 'none';
    this.panel.hudToolsRow.style.display = tab === 'hud' ? 'flex' : 'none';
    this.panel.slidersWrap.style.display = isProfile ? 'none' : 'grid';
    this.panel.resetBtn.textContent = isProfile ? 'Reset Name' : 'Reset Current Tab';

    if (isProfile) {
      clearCustomizerStage(this.stage, this.itemEls);
      this.panel.selectedEl.textContent = 'Profile & Graphics';
      this.syncProfile(false);
      return;
    }
    const defs = PROFILE_CONTROL_DEFS[tab];
    this.selectedId = defs[0].id;
    renderCustomizerStage(this.stage, this.itemEls, tab, defs, this.drafts[tab], this.selectedId, this.handleItemDown);
    this.syncSliders();
  }

  private readonly handleItemDown = (e: PointerEvent, id: string, node: HTMLButtonElement): void => {
    if (this.activeTab === 'profile') return;
    e.preventDefault(); e.stopPropagation();
    this.selectedId = id;
    for (const [key, item] of this.itemEls) item.classList.toggle('oz-cust-item--selected', key === id);
    this.syncSliders();
    this.dragPointerId = e.pointerId; this.dragId = id;
    const rect = node.getBoundingClientRect();
    this.dragOffsetX = e.clientX - (rect.left + rect.width * 0.5);
    this.dragOffsetY = e.clientY - (rect.top + rect.height * 0.5);
    try { node.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  private updateSelected(field: 'scale' | 'opacity', value: number): void {
    if (this.activeTab === 'profile') return;
    const layout = this.drafts[this.activeTab];
    const current = layout[this.selectedId];
    if (!current) return;
    const next = clampPlacement({ ...current, [field]: value });
    layout[this.selectedId] = next;
    if (this.selectedId === 'use') { this.drafts.onFoot.use = { ...next }; this.drafts.hud.use = { ...next }; }
    const node = this.itemEls.get(this.selectedId);
    if (node) applyPreviewPlacement(node, next);
    this.syncSliders();
  }

  private syncSliders(): void {
    if (this.activeTab === 'profile') return;
    const def = PROFILE_CONTROL_DEFS[this.activeTab].find((d) => d.id === this.selectedId);
    const p = this.drafts[this.activeTab][this.selectedId];
    if (!p) return;
    this.panel.selectedEl.textContent = `Selected: ${def?.label ?? this.selectedId}`;
    this.panel.sizeSlider.value = String(p.scale);
    this.panel.sizeVal.textContent = `${p.scale.toFixed(2)}×`;
    this.panel.opacitySlider.value = String(p.opacity);
    this.panel.opacityVal.textContent = `${Math.round(p.opacity * 100)}%`;
  }

  private syncFpsToggle(): void {
    this.panel.fpsToggleBtn.textContent = this.draftShowFps ? 'Shown' : 'Hidden';
    this.panel.fpsToggleBtn.classList.toggle('oz-cust-tab--active', this.draftShowFps);
  }

  private syncProfile(pendingReload: boolean): void {
    this.panel.profileTab.sync(
      this.draftCodename, this.hooks?.getRank() ?? 'Recruit',
      this.hooks?.getQuality() ?? 'balanced', pendingReload,
    );
  }

  private handleGraphicsToggle(quality: GraphicsQuality): void {
    if (!this.hooks) return;
    this.syncProfile(this.hooks.setQuality(quality).antialiasPendingReload);
  }

  private handleReset(): void {
    if (this.activeTab === 'profile') {
      this.draftCodename = 'Agent Zero';
      this.panel.profileTab.nameInput.value = 'Agent Zero';
      return;
    }
    this.drafts[this.activeTab] = cloneProfileLayout(this.store.getDefaultProfileLayout(this.activeTab, this.activeOrientation));
    if (this.activeTab === 'hud' && this.drafts.hud.use) this.drafts.onFoot.use = { ...this.drafts.hud.use };
    if (this.activeTab === 'onFoot' && this.drafts.onFoot.use) this.drafts.hud.use = { ...this.drafts.onFoot.use };
    if (this.activeTab === 'hud') { this.draftShowFps = true; this.syncFpsToggle(); }
    renderCustomizerStage(this.stage, this.itemEls, this.activeTab, PROFILE_CONTROL_DEFS[this.activeTab], this.drafts[this.activeTab], this.selectedId, this.handleItemDown);
    this.syncSliders();
  }

  private async handleSaveAndExit(): Promise<void> {
    this.hooks?.setCodename(this.draftCodename.trim().slice(0, 24) || 'Agent Zero');
    await this.store.saveProfileLayouts(this.activeOrientation, this.drafts, this.draftShowFps);
    this.close();
  }

  private bindEvents(): void {
    const endDrag = (e: Event): void => {
      if ((e as PointerEvent).pointerId === this.dragPointerId) { this.dragPointerId = null; this.dragId = null; }
    };
    this.listen(this.overlay, 'pointerup', endDrag);
    this.listen(this.overlay, 'pointercancel', endDrag);
    this.listen(this.stage, 'lostpointercapture', endDrag);
    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) this.listen(this.overlay, STOP_EVENTS[i], stop);
    this.listen(this.stage, 'pointermove', (e) => {
      const pe = e as PointerEvent;
      if (this.activeTab === 'profile' || this.dragPointerId === null || pe.pointerId !== this.dragPointerId || !this.dragId) return;
      pe.preventDefault();
      const current = this.drafts[this.activeTab][this.dragId];
      if (!current) return;
      const next = clampPlacement({
        ...current,
        x: ((pe.clientX - this.dragOffsetX) / Math.max(window.innerWidth, 1)) * 100,
        y: ((pe.clientY - this.dragOffsetY) / Math.max(window.innerHeight, 1)) * 100,
      });
      this.drafts[this.activeTab][this.dragId] = next;
      if (this.dragId === 'use') { this.drafts.onFoot.use = { ...next }; this.drafts.hud.use = { ...next }; }
      const node = this.itemEls.get(this.dragId);
      if (node) applyPreviewPlacement(node, next);
    });
    this.listen(window, 'pointerup', endDrag);
    this.listen(window, 'pointercancel', endDrag);
    this.listen(window, 'keydown', (e) => { if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); } });
    this.listen(window, 'resize', () => { if (this.openState && this.store.currentOrientation !== this.activeOrientation) this.open(this.activeTab); });
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
