import { isTouchOrMobile } from '../core/GraphicsSettings';
import type { HouseSwitchPrompt } from '../world/HouseAppliances';
import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { applyHudPlacement } from './HudLayoutDefaults';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend'];

/** Minimal dual-action customizable overlay for House Wall Light & Ceiling Fan switches. */
export class SwitchPanelUI {
  private readonly root: HTMLDivElement;
  private readonly lightBtn: HTMLButtonElement;
  private readonly fanBtn: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];
  private activeHouse = -1;
  private lastKey = '';

  constructor(
    container: HTMLElement,
    onToggleLight: (houseIndex: number) => void,
    onToggleFan: (houseIndex: number) => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'oz-switch-panel';
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', 'House light and fan switches');
    this.root.style.cssText = [
      'position:fixed', 'left:50%',
      'transform:translateX(-50%)', 'z-index:48', 'display:none', 'gap:8px', 'align-items:center',
      'pointer-events:none',
    ].join(';');

    const touch = isTouchOrMobile();
    this.lightBtn = this.makeBtn(touch ? 'LIGHT: ON' : 'LIGHT: ON [E]', 'data-switch-light');
    this.fanBtn = this.makeBtn(touch ? 'FAN: ON' : 'FAN: ON [F]', 'data-switch-fan');
    this.root.append(this.lightBtn, this.fanBtn);
    container.appendChild(this.root);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.lightBtn, STOP_EVENTS[i], stop);
      this.listen(this.fanBtn, STOP_EVENTS[i], stop);
    }
    this.listen(this.lightBtn, 'click', (e) => {
      e.stopPropagation();
      if (this.activeHouse >= 0) onToggleLight(this.activeHouse);
    });
    this.listen(this.fanBtn, 'click', (e) => {
      e.stopPropagation();
      if (this.activeHouse >= 0) onToggleFan(this.activeHouse);
    });
  }

  public applyLayout(placement: ButtonPlacement | undefined): void {
    if (placement) applyHudPlacement(this.root, placement);
  }

  public update(prompt: HouseSwitchPrompt | null): void {
    const touch = isTouchOrMobile();
    const key = prompt ? `${prompt.houseIndex}:${prompt.lightOn ? 1 : 0}:${prompt.fanOn ? 1 : 0}:${touch ? 1 : 0}` : '';
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (!prompt) {
      this.activeHouse = -1;
      this.root.style.display = 'none';
      return;
    }
    this.activeHouse = prompt.houseIndex;
    this.root.style.display = 'flex';
    this.styleBtn(this.lightBtn, prompt.lightOn, `LIGHT: ${prompt.lightOn ? 'ON' : 'OFF'}${touch ? '' : ' [E]'}`);
    this.styleBtn(this.fanBtn, prompt.fanOn, `FAN: ${prompt.fanOn ? 'ON' : 'OFF'}${touch ? '' : ' [F]'}`);
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.root.remove();
  }

  private makeBtn(text: string, dataAttr: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.setAttribute(dataAttr, 'true');
    btn.style.cssText = [
      'pointer-events:auto', 'touch-action:manipulation', 'cursor:pointer',
      'padding:6px 12px', 'border-radius:999px', 'font-size:10px', 'font-weight:700',
      'letter-spacing:0.05em', 'text-transform:uppercase', 'white-space:nowrap',
      'backdrop-filter:blur(8px)', '-webkit-backdrop-filter:blur(8px)',
      'box-shadow:0 4px 16px rgba(0,0,0,0.4)', 'border:1.5px solid #38d39f',
      'background:rgba(12,24,22,0.9)', 'color:#d9ffef',
    ].join(';');
    return btn;
  }

  private styleBtn(btn: HTMLButtonElement, isOn: boolean, label: string): void {
    btn.textContent = label;
    btn.style.borderColor = isOn ? '#38d39f' : 'rgba(239,83,80,0.85)';
    btn.style.background = isOn ? 'rgba(12,28,22,0.9)' : 'rgba(34,16,18,0.9)';
    btn.style.color = isOn ? '#b9ffe0' : '#ffb8b5';
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: true });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
