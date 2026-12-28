import './spy-logbook.css';
import type { MemoryStore } from '../memory/MemoryStore';
import type { NoteCategory } from '../memory/MemorySchema';
import { buildBackupTab, copyJsonText, el, readImportJson, triggerJsonDownload } from './LogbookBackupTab';
import { buildIntelTab, buildSkillsTab, buildStatsTab } from './LogbookTabs';

type TabId = 'skills' | 'stats' | 'intel' | 'backup';

const TAB_DEFS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'skills', label: 'Skills' },
  { id: 'stats', label: 'Stats' },
  { id: 'intel', label: 'Intel' },
  { id: 'backup', label: 'Backup' },
];
const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

export interface SpyLogbookOptions {
  onReset?: () => void;
  onOpenControls?: () => void;
  externalToggle?: boolean;
}

/** Mobile-friendly Spy Logbook toggle button and tabbed modal overlay. */
export class SpyLogbookUI {
  private readonly store: MemoryStore;
  private readonly onReset?: () => void;
  private readonly externalToggle: boolean;
  private readonly toggleBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly overlay: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly tabButtons = new Map<TabId, HTMLButtonElement>();
  private readonly unsubscribe: () => void;
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private activeTab: TabId = 'skills';
  private statusMessage = '';
  private statusIsError = false;
  private confirmingReset = false;
  private exportPreview = '';

  constructor(container: HTMLElement, store: MemoryStore, options: SpyLogbookOptions = {}) {
    this.store = store;
    this.onReset = options.onReset;
    this.externalToggle = Boolean(options.externalToggle);

    this.toggleBtn = el('button', 'oz-logbook-toggle');
    this.toggleBtn.type = 'button';
    this.toggleBtn.setAttribute('aria-haspopup', 'dialog');
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    const dot = el('span', 'oz-logbook-toggle__dot');
    dot.setAttribute('aria-hidden', 'true');
    this.toggleBtn.append(dot, el('span', '', 'LOGBOOK'));

    this.overlay = el('div', 'oz-logbook__overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Spy Logbook');

    const modal = el('div', 'oz-logbook__modal');
    const header = el('div', 'oz-logbook__header');
    const titleWrap = el('div', '');
    this.subtitleEl = el('div', 'oz-logbook__subtitle', `${store.data.profile.codename} · Permanent Memory`);
    titleWrap.append(el('div', 'oz-logbook__title', 'Spy Logbook'), this.subtitleEl);
    const headerRight = el('div', 'oz-lb-btn-row');
    if (options.onOpenControls) {
      const ctrlBtn = el('button', 'oz-lb-btn', 'Controls');
      ctrlBtn.type = 'button';
      ctrlBtn.addEventListener('click', () => { this.close(); options.onOpenControls?.(); });
      headerRight.appendChild(ctrlBtn);
    }
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close logbook');
    headerRight.appendChild(this.closeBtn);
    header.append(titleWrap, headerRight);
    const tabBar = el('div', 'oz-logbook__tabs');
    for (let i = 0; i < TAB_DEFS.length; i += 1) {
      const def = TAB_DEFS[i];
      const btn = el('button', 'oz-logbook__tab', def.label);
      btn.type = 'button';
      btn.addEventListener('click', () => { this.activeTab = def.id; this.confirmingReset = false; this.renderActiveTab(); });
      this.tabButtons.set(def.id, btn);
      tabBar.appendChild(btn);
    }
    this.body = el('div', 'oz-logbook__body');
    modal.append(header, tabBar, this.body);
    this.overlay.appendChild(modal);
    container.append(...(this.externalToggle ? [this.overlay] : [this.toggleBtn, this.overlay]));
    this.bindEvents();
    this.unsubscribe = this.store.subscribe((m) => {
      this.subtitleEl.textContent = `${m.profile.codename} · Permanent Memory`;
      if (this.openState && this.activeTab !== 'intel' && this.activeTab !== 'backup') this.renderActiveTab();
    });
    if (!this.externalToggle) { this.positionToggle(); window.requestAnimationFrame(() => this.positionToggle()); }
  }
  public getToggleButton(): HTMLButtonElement { return this.toggleBtn; }
  public isOpen(): boolean { return this.openState; }

  public open(): void {
    if (this.openState) return;
    this.openState = true;
    this.confirmingReset = false; this.statusMessage = ''; this.statusIsError = false; this.exportPreview = '';
    this.subtitleEl.textContent = `${this.store.data.profile.codename} · Permanent Memory`;
    this.toggleBtn.setAttribute('aria-expanded', 'true');
    this.overlay.classList.add('oz-logbook__overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.renderActiveTab();
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.confirmingReset = false;
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    this.overlay.classList.remove('oz-logbook__overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    this.unsubscribe();
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.toggleBtn.remove();
    this.overlay.remove();
  }

  private renderActiveTab(): void {
    for (const [id, btn] of this.tabButtons) {
      btn.classList.toggle('oz-logbook__tab--active', id === this.activeTab);
    }
    this.body.replaceChildren();
    const memory = this.store.data;
    if (this.activeTab === 'skills') {
      buildSkillsTab(this.body, memory);
    } else if (this.activeTab === 'stats') {
      buildStatsTab(this.body, memory, this.store.storageBackend, this.store.isDirty);
    } else if (this.activeTab === 'intel') {
      buildIntelTab(this.body, memory, {
        onAddNote: (title, category, content, npcName) => this.handleAddNote(title, category, content, npcName),
      });
    } else {
      buildBackupTab(this.body, memory, {
        backend: this.store.storageBackend,
        isDirty: this.store.isDirty,
        statusMessage: this.statusMessage,
        statusIsError: this.statusIsError,
        confirmingReset: this.confirmingReset,
        exportPreview: this.exportPreview,
        onSaveNow: () => void this.handleSaveNow(),
        onExport: () => {
          this.exportPreview = this.store.exportJson();
          const ok = triggerJsonDownload(this.exportPreview);
          this.setStatus(ok ? 'Exported JSON save file.' : 'Preview generated below — copy JSON to back up.', false);
        },
        onCopyPreview: () => void this.handleCopyPreview(),
        onImportFile: (file) => void this.handleImportFile(file),
        onRequestReset: () => { this.confirmingReset = true; this.renderActiveTab(); },
        onCancelReset: () => { this.confirmingReset = false; this.renderActiveTab(); },
        onConfirmReset: () => void this.handleConfirmReset(),
      });
    }
  }

  private handleAddNote(title: string, category: NoteCategory, content: string, npcName: string): string | null {
    if (!this.store.addIntelNote(title, category, content, npcName)) return 'Title and note content are required.';
    this.renderActiveTab();
    return null;
  }

  private async handleSaveNow(): Promise<void> {
    const ok = await this.store.saveNow();
    this.setStatus(ok ? 'Character memory saved.' : 'Failed to save character memory.', !ok);
  }

  private async handleCopyPreview(): Promise<void> {
    if (!this.exportPreview) return;
    const res = await copyJsonText(this.exportPreview);
    this.setStatus(res.message, res.isError);
  }

  private async handleImportFile(file: File): Promise<void> {
    const read = await readImportJson(file);
    if (!read.ok) { this.setStatus(read.error, true); return; }
    const res = this.store.importJson(read.text);
    this.setStatus(res.ok ? 'Save imported successfully.' : res.error ?? 'Import failed.', !res.ok);
  }

  private async handleConfirmReset(): Promise<void> {
    this.confirmingReset = false;
    this.exportPreview = '';
    await this.store.reset();
    if (this.onReset) this.onReset();
    this.setStatus('Character memory reset to Recruit defaults.', false);
  }

  private setStatus(message: string, isError: boolean): void {
    this.statusMessage = message;
    this.statusIsError = isError;
    if (this.openState && this.activeTab === 'backup') this.renderActiveTab();
  }

  private readonly positionToggle = (): void => {
    if (this.externalToggle) return;
    const rect = document.querySelector<HTMLElement>('.oz-status')?.getBoundingClientRect();
    if (rect && rect.height > 0 && rect.width > 0) {
      this.toggleBtn.style.top = `${Math.ceil(rect.bottom + 8)}px`;
      this.toggleBtn.style.width = `${Math.round(rect.width)}px`;
    }
  };

  private bindEvents(): void {
    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.toggleBtn, STOP_EVENTS[i], stop);
      this.listen(this.overlay, STOP_EVENTS[i], stop);
    }
    this.listen(this.overlay, 'keydown', stop);
    this.listen(this.overlay, 'keyup', stop);
    this.listen(this.toggleBtn, 'click', () => this.open());
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listenCapture(window, 'keydown', (e) => {
      if (!this.openState) return;
      const ke = e as KeyboardEvent;
      if (ke.key === 'Escape') { ke.preventDefault(); ke.stopPropagation(); this.close(); return; }
      if (!this.overlay.contains(ke.target as Node | null)) ke.stopPropagation();
    });
    this.listenCapture(window, 'keyup', (e) => {
      if (this.openState && !this.overlay.contains(e.target as Node | null)) e.stopPropagation();
    });
    this.listen(window, 'resize', this.positionToggle);
    this.listen(window, 'orientationchange', this.positionToggle);
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: true });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }

  private listenCapture(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { capture: true });
    this.cleanups.push(() => t.removeEventListener(type, fn, { capture: true }));
  }
}
