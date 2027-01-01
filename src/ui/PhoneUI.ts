import './phone.css';
import type { PhoneSnapshot, PhoneSystem } from '../phone/PhoneSystem';
import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { createControlIcon } from './ControlIcons';
import { applyHudPlacement } from './HudLayoutDefaults';
import { el } from './LogbookBackupTab';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Compact customizable PHONE % pill + interactive Smartphone Battery Training UI. */
export class PhoneUI {
  private readonly system: PhoneSystem;
  private readonly pill: HTMLButtonElement;
  private readonly pillText: HTMLSpanElement;
  private readonly overlay: HTMLDivElement;
  private readonly pctText: HTMLSpanElement;
  private readonly fillEl: HTMLDivElement;
  private readonly drainText: HTMLDivElement;
  private readonly brightVal: HTMLSpanElement;
  private readonly brightSlider: HTMLInputElement;
  private readonly screenBtn: HTMLButtonElement;
  private readonly saverBtn: HTMLButtonElement;
  private readonly gpsBtn: HTMLButtonElement;
  private readonly watchBtn: HTMLButtonElement;
  private readonly camBtn: HTMLButtonElement;
  private readonly paceBtn: HTMLButtonElement;
  private readonly chargeBtn: HTMLButtonElement;
  private readonly tipEl: HTMLDivElement;
  private readonly cleanups: Array<() => void> = [];
  private readonly unsub: () => void;
  private openState = false;
  private nearChargerLabel = '';

  constructor(container: HTMLElement, system: PhoneSystem) {
    this.system = system;
    this.pill = el('button', 'oz-phone-pill');
    this.pill.type = 'button';
    this.pill.setAttribute('data-phone-toggle', 'true');
    this.pill.setAttribute('aria-label', 'Open agent smartphone');
    this.pillText = el('span', '', '82%');
    this.pill.append(createControlIcon('phone'), this.pillText);

    this.overlay = el('div', 'oz-phone-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Agent Smartphone');

    const modal = el('div', 'oz-phone-modal');
    const head = el('div', 'oz-phone-head');
    head.append(el('span', 'oz-phone-title', 'Agent Smartphone'));
    const closeBtn = el('button', 'oz-phone-close', '×');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => this.close());
    head.appendChild(closeBtn);

    const bat = el('div', 'oz-phone-bat');
    const batRow = el('div', 'oz-phone-bat__row');
    this.pctText = el('span', '', '82%');
    batRow.append(el('span', '', 'Battery'), this.pctText);
    const track = el('div', 'oz-phone-bat__track');
    this.fillEl = el('div', 'oz-phone-bat__fill');
    track.appendChild(this.fillEl);
    this.drainText = el('div', 'oz-phone-bat__meta', 'Drain: --/min');
    bat.append(batRow, track, this.drainText);

    const brightRow = el('div', 'oz-phone-row');
    this.brightVal = el('span', '', '65%');
    brightRow.append(el('span', '', 'Brightness'), this.brightVal);
    this.brightSlider = document.createElement('input');
    this.brightSlider.type = 'range'; this.brightSlider.min = '15'; this.brightSlider.max = '100';
    this.brightSlider.className = 'oz-phone-slider';
    this.brightSlider.addEventListener('input', () => this.system.setBrightness(Number(this.brightSlider.value)));

    const grid = el('div', 'oz-phone-grid');
    this.screenBtn = this.makeBtn('Screen: OFF', () => this.system.toggleScreen());
    this.saverBtn = this.makeBtn('Power Saver: OFF', () => this.system.togglePowerSaver());
    this.gpsBtn = this.makeBtn('GPS: ON', () => this.system.toggleTool('gpsActive'));
    this.watchBtn = this.makeBtn('Watch: ON', () => this.system.toggleTool('watchActive'));
    this.camBtn = this.makeBtn('Camera: OFF', () => this.system.toggleTool('cameraActive'));
    this.paceBtn = this.makeBtn('Pace: FAST', () => {
      this.system.setChargingPace(this.system.getSnapshot().chargingPace === 'fast' ? 'real' : 'fast');
    });
    grid.append(this.screenBtn, this.saverBtn, this.gpsBtn, this.watchBtn, this.camBtn, this.paceBtn);

    this.chargeBtn = this.makeBtn('Find Wall Charger', () => {
      if (this.system.isCharging) this.system.unplug();
      else if (this.nearChargerLabel) this.system.plugIn(this.nearChargerLabel);
    });
    this.tipEl = el('div', 'oz-phone-tip', 'Healthy battery.');

    modal.append(head, bat, brightRow, this.brightSlider, grid, this.chargeBtn, this.tipEl);
    this.overlay.appendChild(modal);
    container.append(this.pill, this.overlay);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.pill, STOP_EVENTS[i], stop);
      this.listen(this.overlay, STOP_EVENTS[i], stop);
    }
    this.listen(this.pill, 'click', (e) => { e.stopPropagation(); this.open(); });
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
    this.unsub = this.system.subscribe((snap) => this.render(snap));
  }

  public getPillElement(): HTMLButtonElement { return this.pill; }
  public isOpen(): boolean { return this.openState; }
  public setNearCharger(label: string): void {
    if (label === this.nearChargerLabel) return;
    this.nearChargerLabel = label;
    this.render(this.system.getSnapshot());
  }
  public setVisible(visible: boolean): void { this.pill.style.display = visible ? '' : 'none'; }
  public applyLayout(placement: ButtonPlacement | undefined): void {
    if (placement) applyHudPlacement(this.pill, placement);
  }

  public open(): void {
    this.openState = true;
    this.overlay.classList.add('oz-phone-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.render(this.system.getSnapshot());
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay.classList.remove('oz-phone-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    this.unsub();
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.pill.remove();
    this.overlay.remove();
  }

  private render(s: Readonly<PhoneSnapshot>): void {
    const pct = Math.round(s.batteryPct);
    this.pillText.textContent = s.isCharging ? `${pct}% ⚡` : `${pct}%`;
    this.pill.className = 'oz-phone-pill'
      + (s.isDead ? ' oz-phone-pill--dead' : s.isCharging ? ' oz-phone-pill--charging' : pct < 20 ? ' oz-phone-pill--low' : '');

    this.pctText.textContent = s.isDead ? '0% (OFF)' : s.isCharging ? `${pct}% ⚡ Charging` : `${pct}%`;
    this.fillEl.style.width = `${pct}%`;
    this.fillEl.style.background = s.isDead || pct < 20 ? '#ef5350' : s.isCharging ? '#f5b942' : '#38d39f';
    this.drainText.textContent = s.isCharging
      ? `Charging · ${s.chargingPace.toUpperCase()} pace (${s.chargerLabel})`
      : `Drain: ${s.drainPerMin.toFixed(2)}%/min${s.powerSaver ? ' (Power Saver -45%)' : ''}`;
    this.brightVal.textContent = `${s.brightness}%`;
    this.brightSlider.value = String(s.brightness);

    this.toggleCls(this.screenBtn, `Screen: ${s.screenOn ? 'ON' : 'OFF'}`, s.screenOn);
    this.toggleCls(this.saverBtn, `Saver: ${s.powerSaver ? 'ON' : 'OFF'}`, s.powerSaver, 'oz-phone-btn--amber');
    this.toggleCls(this.gpsBtn, `GPS: ${s.gpsActive ? 'ON' : 'OFF'}`, s.gpsActive);
    this.toggleCls(this.watchBtn, `Watch: ${s.watchActive ? 'ON' : 'OFF'}`, s.watchActive);
    this.toggleCls(this.camBtn, `Camera: ${s.cameraActive ? 'ON' : 'OFF'}`, s.cameraActive);
    this.toggleCls(this.paceBtn, `Pace: ${s.chargingPace.toUpperCase()}`, s.chargingPace === 'fast');

    if (s.isCharging) {
      this.chargeBtn.disabled = false;
      this.toggleCls(this.chargeBtn, `UNPLUG CHARGER (${pct}%)`, true, 'oz-phone-btn--danger');
    } else if (this.nearChargerLabel) {
      this.chargeBtn.disabled = false;
      this.toggleCls(this.chargeBtn, `CHARGE PHONE · ${this.nearChargerLabel}`, true, 'oz-phone-btn--amber');
    } else {
      this.chargeBtn.disabled = true;
      this.toggleCls(this.chargeBtn, 'Walk to a Wall Charger Dock', false);
    }

    this.tipEl.textContent = s.tipText;
    this.tipEl.className = s.tipIsWarn ? 'oz-phone-tip oz-phone-tip--warn' : 'oz-phone-tip';
  }

  private makeBtn(text: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', 'oz-phone-btn', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  private toggleCls(b: HTMLButtonElement, text: string, on: boolean, cls = 'oz-phone-btn--on'): void {
    b.textContent = text;
    b.className = on ? `oz-phone-btn ${cls}` : 'oz-phone-btn';
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
