import './survival.css';
import type { StationPrompt } from '../training/survival/SurvivalStations';
import type { SurvivalSnapshot } from '../training/survival/SurvivalSystem';
import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { createControlIcon } from './ControlIcons';
import { applyHudPlacement } from './HudLayoutDefaults';
import { el } from './LogbookBackupTab';

interface BarRef {
  fill: HTMLDivElement;
  val: HTMLSpanElement;
  baseCls: string;
  lastPct: number;
  lastLow: boolean;
}

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend'];

/** Compact top-left survival strip, toast pill, and context-sensitive station USE button. */
export class SurvivalHUD {
  private readonly root: HTMLDivElement;
  private readonly codenameEl: HTMLSpanElement;
  private readonly moneyEl: HTMLSpanElement;
  private readonly tagsEl: HTMLDivElement;
  private readonly toastEl: HTMLDivElement;
  private readonly useBtn: HTMLButtonElement;
  private readonly useLabel: HTMLSpanElement;
  private readonly bars: {
    hunger: BarRef;
    thirst: BarRef;
    stamina: BarRef;
    energy: BarRef;
  };
  private readonly cleanups: Array<() => void> = [];

  private lastMoney = -1;
  private lastTagsKey = '';
  private lastToastKey = '';
  private lastPromptKey = '';

  constructor(container: HTMLElement, onInteract: () => void) {
    this.root = el('div', 'oz-surv-hud');
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Survival Status');

    const top = el('div', 'oz-surv-hud__top');
    this.codenameEl = el('span', 'oz-surv-hud__label', 'Agent Zero');
    this.moneyEl = el('span', 'oz-surv-hud__money', '₹0');
    top.append(this.codenameEl, this.moneyEl);

    const barsWrap = el('div', 'oz-surv-hud__bars');
    const hunger = this.makeBar('Hung', 'oz-surv-bar__fill--hunger');
    const thirst = this.makeBar('Thrst', 'oz-surv-bar__fill--thirst');
    const stamina = this.makeBar('Stam', 'oz-surv-bar__fill--stamina');
    const energy = this.makeBar('Enrg', 'oz-surv-bar__fill--energy');
    barsWrap.append(hunger.row, thirst.row, stamina.row, energy.row);
    this.bars = { hunger: hunger.ref, thirst: thirst.ref, stamina: stamina.ref, energy: energy.ref };

    this.tagsEl = el('div', 'oz-surv-hud__tags');
    this.root.append(top, barsWrap, this.tagsEl);

    this.toastEl = el('div', 'oz-surv-toast');
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');

    this.useBtn = el('button', 'oz-use-btn');
    this.useBtn.type = 'button';
    this.useBtn.setAttribute('aria-hidden', 'true');
    this.useBtn.setAttribute('aria-label', 'Use station');
    this.useLabel = el('span', 'oz-use-btn__text', 'USE');
    this.useBtn.append(createControlIcon('use', 'oz-use-btn__icon'), this.useLabel);

    container.append(this.root, this.toastEl, this.useBtn);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.useBtn, STOP_EVENTS[i], stop);
    }
    this.listen(this.useBtn, 'click', (e) => {
      e.stopPropagation();
      onInteract();
    });
    this.listen(window, 'resize', this.handleOrientationChange);
    this.listen(window, 'orientationchange', this.handleOrientationChange);

    this.positionBelowDebugHud();
    window.requestAnimationFrame(this.positionBelowDebugHud);
  }

  public getElement(): HTMLElement { return this.root; }
  public getUseButton(): HTMLButtonElement { return this.useBtn; }

  public setCodename(name: string): void {
    const clean = name.trim().slice(0, 18) || 'Agent Zero';
    this.codenameEl.textContent = clean;
  }

  public applyUseButtonLayout(placement: ButtonPlacement | undefined): void {
    if (!placement) return;
    applyHudPlacement(this.useBtn, placement);
  }

  public updateSnapshot(snap: Readonly<SurvivalSnapshot>): void {
    const money = Math.round(snap.money);
    if (money !== this.lastMoney) {
      this.lastMoney = money;
      this.moneyEl.textContent = `₹${money.toLocaleString('en-IN')}`;
    }

    this.applyBar(this.bars.hunger, snap.hunger, 30);
    this.applyBar(this.bars.thirst, snap.thirst, 35);
    this.applyBar(this.bars.stamina, snap.stamina, 20);
    this.applyBar(this.bars.energy, snap.energy, 30);

    const sickSec = Math.ceil(snap.illnessSeconds);
    const tags: Array<{ label: string; danger: boolean }> = [];
    if (snap.carryingCrate) tags.push({ label: 'Crate', danger: false });
    if (sickSec > 0) tags.push({ label: `Sick ${sickSec}s`, danger: true });
    if (snap.dehydrated) tags.push({ label: 'Dehydrated', danger: true });
    if (snap.tired) tags.push({ label: 'Tired', danger: true });

    const tagsKey = tags.map((t) => t.label).join('|');
    if (tagsKey !== this.lastTagsKey) {
      this.lastTagsKey = tagsKey;
      this.tagsEl.replaceChildren();
      this.tagsEl.classList.toggle('oz-surv-hud__tags--visible', tags.length > 0);
      for (let i = 0; i < tags.length; i += 1) {
        const cls = tags[i].danger ? 'oz-surv-tag oz-surv-tag--danger' : 'oz-surv-tag';
        this.tagsEl.appendChild(el('span', cls, tags[i].label));
      }
    }

    const toastText = this.doorFeedbackOverride || snap.feedbackText;
    const isWarn = this.doorFeedbackOverride ? true : snap.feedbackIsWarn;
    const toastKey = toastText ? `${isWarn ? 'W' : 'I'}:${toastText}` : '';
    if (toastKey !== this.lastToastKey) {
      this.lastToastKey = toastKey;
      this.toastEl.textContent = toastText;
      this.toastEl.classList.toggle('oz-surv-toast--visible', Boolean(toastText));
      this.toastEl.classList.toggle('oz-surv-toast--warn', isWarn);
    }
  }

  private doorFeedbackOverride = '';

  public setDoorFeedback(text: string): void {
    if (text === this.doorFeedbackOverride) return;
    this.doorFeedbackOverride = text;
    if (text) {
      this.lastToastKey = `W:${text}`;
      this.toastEl.textContent = text;
      this.toastEl.classList.add('oz-surv-toast--visible', 'oz-surv-toast--warn');
    } else {
      this.lastToastKey = '';
      this.toastEl.classList.remove('oz-surv-toast--visible', 'oz-surv-toast--warn');
    }
  }

  public updatePrompt(prompt: StationPrompt | { readonly id: string; readonly label: string; readonly actionLabel: string } | null): void {
    const key = prompt ? `${prompt.id}:${prompt.actionLabel}` : '';
    if (key === this.lastPromptKey) return;
    this.lastPromptKey = key;

    if (!prompt) {
      this.useBtn.classList.remove('oz-use-btn--visible', 'oz-use-btn--locked');
      this.useBtn.setAttribute('aria-hidden', 'true');
      this.useBtn.removeAttribute('data-station-id');
      return;
    }

    this.useLabel.textContent = prompt.actionLabel;
    this.useBtn.classList.toggle('oz-use-btn--locked', prompt.actionLabel === 'OFFICE CLOSED' || prompt.actionLabel === 'CAFETERIA CLOSED');
    this.useBtn.setAttribute('aria-label', prompt.actionLabel);
    this.useBtn.setAttribute('data-station-id', prompt.id);
    this.useBtn.setAttribute('aria-hidden', 'false');
    this.useBtn.classList.add('oz-use-btn--visible');
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.root.remove();
    this.toastEl.remove();
    this.useBtn.remove();
  }

  private readonly handleOrientationChange = (): void => {
    this.positionBelowDebugHud();
    window.requestAnimationFrame(this.positionBelowDebugHud);
  };

  private readonly positionBelowDebugHud = (): void => {
    if (this.root.classList.contains('oz-hud-placed')) return;
    const rect = document.querySelector<HTMLElement>('.debug-hud')?.getBoundingClientRect();
    if (rect && rect.height > 0 && rect.width > 0) {
      const compact = window.innerHeight <= 460 || window.innerWidth <= 480;
      this.root.style.top = `${Math.ceil(rect.bottom + (window.innerHeight <= 460 ? 5 : 6))}px`;
      this.root.style.width = compact ? '' : `${Math.round(rect.width)}px`;
    }
  };

  private makeBar(name: string, fillCls: string): { row: HTMLDivElement; ref: BarRef } {
    const row = el('div', 'oz-surv-bar');
    const track = el('div', 'oz-surv-bar__track');
    const fill = el('div', `oz-surv-bar__fill ${fillCls}`);
    track.appendChild(fill);
    const val = el('span', 'oz-surv-bar__val', '100');
    row.append(el('span', 'oz-surv-bar__name', name), track, val);
    return { row, ref: { fill, val, baseCls: fillCls, lastPct: -1, lastLow: false } };
  }

  private applyBar(bar: BarRef, rawValue: number, lowThreshold: number): void {
    const pct = Math.round(Math.min(100, Math.max(0, rawValue)));
    const isLow = pct < lowThreshold;
    if (pct !== bar.lastPct) {
      bar.lastPct = pct;
      bar.fill.style.width = `${pct}%`;
      bar.val.textContent = String(pct);
    }
    if (isLow !== bar.lastLow) {
      bar.lastLow = isLow;
      bar.fill.className = isLow
        ? 'oz-surv-bar__fill oz-surv-bar__fill--low'
        : `oz-surv-bar__fill ${bar.baseCls}`;
    }
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: true });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
