import type { NPCInspectResult } from '../npcs/NPCManager';
import { el } from './LogbookBackupTab';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Compact modal displaying an inspected NPC's identity, job, current routine, and Intel Logbook status. */
export class NPCInspectUI {
  private readonly overlay: HTMLDivElement;
  private readonly nameEl: HTMLDivElement;
  private readonly jobEl: HTMLSpanElement;
  private readonly routineEl: HTMLSpanElement;
  private readonly zoneEl: HTMLSpanElement;
  private readonly timeEl: HTMLSpanElement;
  private readonly phoneEl: HTMLSpanElement;
  private readonly statusEl: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];
  private openState = false;

  constructor(container: HTMLElement) {
    this.overlay = el('div', 'oz-npc-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Civilian Profile');

    const modal = el('div', 'oz-npc-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    this.nameEl = el('div', 'oz-logbook__title', 'Unknown Civilian');
    titleWrap.append(this.nameEl, el('div', 'oz-logbook__subtitle', 'Field Observation'));
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close civilian profile');
    header.append(titleWrap, this.closeBtn);

    const body = el('div', 'oz-npc-body');
    const jobRow = this.makeRow('Job');
    this.jobEl = jobRow.val;
    const routineRow = this.makeRow('Routine');
    this.routineEl = routineRow.val;
    const zoneRow = this.makeRow('Location');
    this.zoneEl = zoneRow.val;
    const phoneRow = this.makeRow('Mobile Phone');
    this.phoneEl = phoneRow.val;
    const timeRow = this.makeRow('Observed At');
    this.timeEl = timeRow.val;

    this.statusEl = el('div', 'oz-npc-status', 'Logged to Intel Logbook');
    const doneBtn = el('button', 'oz-watch-btn oz-watch-btn--active', 'Done');
    doneBtn.type = 'button';

    body.append(jobRow.row, routineRow.row, zoneRow.row, phoneRow.row, timeRow.row, this.statusEl, doneBtn);
    modal.append(header, body);
    this.overlay.appendChild(modal);
    container.appendChild(this.overlay);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) this.listen(this.overlay, STOP_EVENTS[i], stop);
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(doneBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public open(info: NPCInspectResult): void {
    this.nameEl.textContent = info.name;
    this.jobEl.textContent = info.job;
    this.routineEl.textContent = info.isSleeping ? 'Sleeping at Home' : info.routineLabel;
    this.zoneEl.textContent = info.zoneLabel;
    const pct = Math.round(info.phonePct ?? 100);
    this.phoneEl.textContent = info.phoneCharging ? `${pct}% ⚡ Charging` : `${pct}%`;
    this.phoneEl.style.color = pct <= 20 ? '#ff9c99' : info.phoneCharging ? '#6ef0c0' : '#ffe399';
    this.timeEl.textContent = info.timeStampLabel;
    this.statusEl.textContent = info.isSleeping
      ? `Sleeping at Home · ${info.newlyLogged ? 'Logged to Intel' : 'Known'}`
      : info.newlyLogged
        ? 'Logged to Intel Logbook (Permanent)'
        : 'Already Known in Intel Logbook';
    this.statusEl.className = info.newlyLogged ? 'oz-npc-status' : 'oz-npc-status oz-npc-status--known';

    this.openState = true;
    this.overlay.classList.add('oz-npc-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay.classList.remove('oz-npc-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private makeRow(label: string): { row: HTMLDivElement; val: HTMLSpanElement } {
    const row = el('div', 'oz-npc-kv');
    const val = el('span', 'oz-npc-kv__v', '');
    row.append(el('span', 'oz-npc-kv__k', label), val);
    return { row, val };
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
