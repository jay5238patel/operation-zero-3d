import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { applyHudPlacement } from './HudLayoutDefaults';

/**
 * Detaches the Sprint Lock padlock from VirtualJoystick's relative corner so it can be
 * dragged/resized/opacity-tuned independently in Customize HUD without modifying TouchControls.ts,
 * and manages an independently customizable Sit / Stand Up button pill.
 */
export class ExtraControlsBinder {
  public readonly sitBtn: HTMLButtonElement;
  private readonly container: HTMLElement;
  private lockEl: HTMLElement | null = null;
  private lastSitKey = '';
  private onSitClick: () => void;

  constructor(container: HTMLElement, onSitClick: () => void) {
    this.container = container;
    this.onSitClick = onSitClick;
    this.sitBtn = document.createElement('button');
    this.sitBtn.type = 'button';
    this.sitBtn.className = 'oz-sit-btn';
    this.sitBtn.setAttribute('data-sit-btn', 'true');
    this.sitBtn.setAttribute('aria-label', 'Sit or stand up');
    this.sitBtn.style.cssText = [
      'position:fixed', 'z-index:45', 'display:none',
      'height:30px', 'padding:0 13px', 'border-radius:999px',
      'border:1.5px solid rgba(56,211,159,0.75)',
      'background:rgba(12,26,24,0.88)', 'color:#b5ffdf',
      'font-size:10px', 'font-weight:800', 'letter-spacing:0.06em',
      'text-transform:uppercase', 'cursor:pointer', 'pointer-events:auto',
      'touch-action:manipulation', 'white-space:nowrap',
      'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
      'box-shadow:0 4px 14px rgba(0,0,0,0.4)',
    ].join(';');
    this.sitBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.sitBtn.addEventListener('click', (e) => { e.stopPropagation(); this.onSitClick(); });
    container.appendChild(this.sitBtn);
  }

  public applySprintLockLayout(placement: ButtonPlacement | undefined): void {
    if (!placement) return;
    if (!this.lockEl) {
      const found = this.container.querySelector('.oz-sprint-lock') as HTMLElement | null;
      if (!found) return;
      this.lockEl = found;
      // Re-parent out of .oz-joystick so fixed positioning is independent of joystick transform/scale
      this.container.appendChild(found);
      found.style.zIndex = '43';
    }
    applyHudPlacement(this.lockEl, placement);
  }

  public setOnFootVisible(visible: boolean): void {
    if (this.lockEl) this.lockEl.style.display = visible ? '' : 'none';
    if (!visible) { this.sitBtn.style.display = 'none'; this.lastSitKey = ''; }
  }

  public applySitLayout(placement: ButtonPlacement | undefined): void {
    if (placement) applyHudPlacement(this.sitBtn, placement);
  }

  public updateSitPrompt(label: string | null, blocked: boolean): void {
    const key = blocked || !label ? '' : label;
    if (key === this.lastSitKey) return;
    this.lastSitKey = key;
    if (!key) {
      this.sitBtn.style.display = 'none';
      return;
    }
    this.sitBtn.textContent = key;
    this.sitBtn.style.display = 'inline-flex';
    this.sitBtn.style.alignItems = 'center';
    this.sitBtn.style.justifyContent = 'center';
  }

  public dispose(): void {
    this.sitBtn.remove();
  }
}
