import './spy-watch.css';
import type { ZonePopulationCounts } from '../npcs/NPCManager';
import { CalendarClock, TIME_PRESETS } from '../world/CalendarClock';
import { el } from './LogbookBackupTab';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

export interface SpyWatchCallbacks {
  getPopulationCounts: () => Readonly<ZonePopulationCounts>;
  onTimeJump: () => void;
}

/** Compact Spy Watch pill and time-control modal synced with CalendarClock. */
export class SpyWatchUI {
  private readonly clock: CalendarClock;
  private readonly callbacks: SpyWatchCallbacks;
  private readonly topBar: HTMLDivElement;
  private readonly pillBtn: HTMLButtonElement;
  private readonly pillDot: HTMLSpanElement;
  private readonly pillText: HTMLSpanElement;
  private readonly pillMode: HTMLSpanElement;
  private readonly overlay: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly modalTimeEl: HTMLDivElement;
  private readonly modalDateEl: HTMLSpanElement;
  private readonly modalPhaseEl: HTMLSpanElement;
  private readonly modalOfficeEl: HTMLSpanElement;
  private readonly modalPopEl: HTMLDivElement;
  private readonly realBtn: HTMLButtonElement;
  private readonly fastBtn: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private lastPillKey = '';
  private lastModalKey = '';

  constructor(container: HTMLElement, clock: CalendarClock, callbacks: SpyWatchCallbacks) {
    this.clock = clock;
    this.callbacks = callbacks;

    this.topBar = el('div', 'oz-top-bar');
    this.pillBtn = el('button', 'oz-watch-pill');
    this.pillBtn.type = 'button';
    this.pillBtn.setAttribute('aria-haspopup', 'dialog');
    this.pillBtn.setAttribute('aria-label', 'Open Spy Watch calendar and time controls');
    this.pillDot = el('span', 'oz-watch-pill__dot');
    this.pillDot.setAttribute('aria-hidden', 'true');
    this.pillText = el('span', '', 'SAT · 12:00 PM');
    this.pillMode = el('span', 'oz-watch-pill__mode', 'REAL');
    this.pillBtn.append(this.pillDot, this.pillText, this.pillMode);
    this.topBar.appendChild(this.pillBtn);

    this.overlay = el('div', 'oz-watch-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Spy Watch Time Controls');

    const modal = el('div', 'oz-watch-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    titleWrap.append(el('div', 'oz-logbook__title', 'Spy Watch'), el('div', 'oz-logbook__subtitle', 'Calendar & NPC Schedule Controls'));
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close Spy Watch');
    header.append(titleWrap, this.closeBtn);

    const body = el('div', 'oz-watch-body');
    const readout = el('div', 'oz-watch-readout');
    this.modalTimeEl = el('div', 'oz-watch-time', '12:00 PM');
    const meta = el('div', 'oz-watch-meta-row');
    this.modalDateEl = el('span', '', 'Saturday · 26 Dec');
    this.modalPhaseEl = el('span', 'oz-lb-badge', 'Day');
    this.modalOfficeEl = el('span', 'oz-office-badge oz-office-badge--closed', 'OFFICE CLOSED');
    meta.append(this.modalDateEl, this.modalPhaseEl, this.modalOfficeEl);
    readout.append(this.modalTimeEl, meta);

    const modeRow = el('div', 'oz-watch-mode-row');
    this.realBtn = el('button', 'oz-watch-btn', 'REAL (Live Clock)');
    this.realBtn.type = 'button';
    this.fastBtn = el('button', 'oz-watch-btn', 'FAST (10 min / sec)');
    this.fastBtn.type = 'button';
    modeRow.append(this.realBtn, this.fastBtn);

    const presetGrid = el('div', 'oz-watch-presets');
    for (let i = 0; i < TIME_PRESETS.length; i += 1) {
      const preset = TIME_PRESETS[i];
      const btn = el('button', 'oz-watch-btn', preset.label);
      btn.type = 'button';
      btn.setAttribute('data-preset-id', preset.id);
      this.listen(btn, 'click', () => {
        this.clock.applyPreset(preset.id);
        this.callbacks.onTimeJump();
        this.refresh(true);
      });
      presetGrid.appendChild(btn);
    }

    const syncBtn = el('button', 'oz-watch-btn oz-watch-btn--sync', 'Sync Real Device Time');
    syncBtn.type = 'button';
    this.modalPopEl = el('div', 'oz-watch-pop', '');

    body.append(readout, modeRow, presetGrid, syncBtn, this.modalPopEl);
    modal.append(header, body);
    this.overlay.appendChild(modal);
    container.append(this.topBar, this.overlay);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.pillBtn, STOP_EVENTS[i], stop);
      this.listen(this.overlay, STOP_EVENTS[i], stop);
    }
    this.listen(this.pillBtn, 'click', () => this.open());
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(this.realBtn, 'click', () => { this.clock.setMode('REAL'); this.refresh(true); });
    this.listen(this.fastBtn, 'click', () => { this.clock.setMode('FAST'); this.refresh(true); });
    this.listen(syncBtn, 'click', () => {
      this.clock.syncRealTime();
      this.callbacks.onTimeJump();
      this.refresh(true);
    });
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
    this.listen(window, 'resize', this.handleLayout);
    this.listen(window, 'orientationchange', this.handleLayout);

    this.refresh(true);
    this.positionPill();
    window.requestAnimationFrame(this.positionPill);
  }

  /** Attaches LOGBOOK and settings buttons beside the Spy Watch pill inside the compact top bar. */
  public attachTopBarActions(logbookBtn: HTMLButtonElement, settingsBtn: HTMLButtonElement): void {
    this.topBar.append(logbookBtn, settingsBtn);
    this.positionPill();
  }

  public getTopBarElement(): HTMLElement {
    return this.topBar;
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public open(): void {
    if (this.openState) return;
    this.openState = true;
    this.overlay.classList.add('oz-watch-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.refresh(true);
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay.classList.remove('oz-watch-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public refresh(force = false): void {
    const snap = this.clock.getSnapshot();
    const isRealLive = snap.mode === 'REAL' && snap.isSyncedReal;
    const pillKey = `${snap.dayNameShort}|${snap.timeText12h}|${snap.mode}|${isRealLive ? 1 : 0}|${snap.officeOpen ? 1 : 0}|${snap.officeLunchBreak ? 1 : 0}`;
    if (force || pillKey !== this.lastPillKey) {
      this.lastPillKey = pillKey;
      this.pillText.textContent = `${snap.dayNameShort} · ${snap.timeText12h}`;
      this.pillMode.textContent = isRealLive ? 'REAL' : 'SIM';
      this.pillMode.classList.toggle('oz-watch-pill__mode--fast', !isRealLive);
      this.pillDot.classList.toggle('oz-watch-pill__dot--fast', !isRealLive);
    }

    if (!this.openState && !force) return;
    const pop = this.callbacks.getPopulationCounts();
    const modalKey = `${pillKey}|${snap.phase}|${snap.dateShort}|${pop.houses}-${pop.office}-${pop.market}-${pop.park}`;
    if (!force && modalKey === this.lastModalKey) return;
    this.lastModalKey = modalKey;

    this.modalTimeEl.textContent = snap.timeText12h;
    this.modalDateEl.textContent = `${snap.dayNameFull} · ${snap.dateShort}`;
    this.modalPhaseEl.textContent = snap.phase;
    this.modalOfficeEl.textContent = !snap.officeOpen
      ? 'OFFICE CLOSED'
      : snap.officeLunchBreak ? 'LUNCH BREAK' : 'OFFICE OPEN';
    this.modalOfficeEl.className = !snap.officeOpen
      ? 'oz-office-badge oz-office-badge--closed'
      : 'oz-office-badge oz-office-badge--open';
    this.modalOfficeEl.style.color = snap.officeLunchBreak ? '#ffd67a' : '';
    this.realBtn.classList.toggle('oz-watch-btn--active', isRealLive);
    this.fastBtn.classList.toggle('oz-watch-btn--active', snap.mode === 'FAST');
    this.modalPopEl.textContent = `NPCs — Houses: ${pop.houses} · Office: ${pop.office} · Market: ${pop.market} · Park: ${pop.park}`;
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.topBar.remove();
    this.overlay.remove();
  }

  private readonly handleLayout = (): void => {
    this.positionPill();
    window.requestAnimationFrame(this.positionPill);
  };

  /** Places top pill bar centered at top edge in landscape, or cleanly beneath top HUD row in portrait. */
  private readonly positionPill = (): void => {
    if (this.topBar.classList.contains('oz-hud-placed')) return;
    if (window.innerWidth >= 560) {
      this.topBar.style.top = '';
      return;
    }
    const survRect = document.querySelector<HTMLElement>('.oz-surv-hud')?.getBoundingClientRect();
    const mapRect = document.querySelector<HTMLElement>('.oz-minimap')?.getBoundingClientRect();
    const bottom = Math.max(survRect?.bottom ?? 162, mapRect?.bottom ?? 120);
    this.topBar.style.top = `${Math.ceil(bottom + 6)}px`;
  };

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
