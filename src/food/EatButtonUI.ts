import type { ButtonPlacement } from '../ui/ButtonLayoutDefaults';
import { applyPlacementToElement } from '../ui/ButtonLayoutStore';
import { createControlIcon } from '../ui/ControlIcons';

/** Customizable translucent EAT / DRINK pill shown anywhere whenever the player holds food or a drink. */
export class EatButtonUI {
  public readonly button: HTMLButtonElement;
  private readonly labelEl: HTMLSpanElement;
  private readonly cleanups: Array<() => void> = [];
  private lastKey = '';

  constructor(container: HTMLElement, onEat: () => void, isBlocked?: () => boolean) {
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'oz-eat-btn';
    this.button.setAttribute('data-eat-btn', 'true');
    this.button.setAttribute('aria-label', 'Eat or drink held food');
    this.button.style.cssText = [
      'position:fixed', 'z-index:46', 'display:none',
      'align-items:center', 'justify-content:center', 'gap:5px',
      'height:32px', 'padding:0 12px', 'border-radius:999px',
      'border:1.5px solid rgba(255,196,92,0.85)',
      'background:rgba(36,24,12,0.9)', 'color:#ffe6b5',
      'font-size:10px', 'font-weight:800', 'letter-spacing:0.05em',
      'text-transform:uppercase', 'cursor:pointer', 'pointer-events:auto',
      'touch-action:manipulation', 'white-space:nowrap',
      'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
      'box-shadow:0 4px 14px rgba(0,0,0,0.45)',
    ].join(';');

    const icon = createControlIcon('eatDrink');
    icon.style.width = '15px';
    icon.style.height = '15px';
    this.labelEl = document.createElement('span');
    this.labelEl.textContent = 'EAT / DRINK';
    this.button.append(icon, this.labelEl);
    container.appendChild(this.button);

    const onDown = (e: Event): void => { e.stopPropagation(); };
    const onClick = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      if (isBlocked?.()) return;
      onEat();
    };
    this.button.addEventListener('pointerdown', onDown, { passive: true });
    this.button.addEventListener('click', onClick);
    this.cleanups.push(() => {
      this.button.removeEventListener('pointerdown', onDown);
      this.button.removeEventListener('click', onClick);
    });

    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'KeyG' || e.repeat || this.button.style.display === 'none') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (isBlocked?.()) return;
      onEat();
    };
    window.addEventListener('keydown', onKey);
    this.cleanups.push(() => window.removeEventListener('keydown', onKey));
  }

  public applyLayout(placement: ButtonPlacement | undefined): void {
    const isPortrait = window.innerHeight > window.innerWidth;
    const fallback: ButtonPlacement = { x: isPortrait ? 22 : 45, y: isPortrait ? 53 : 52, scale: 1, opacity: 0.96 };
    applyPlacementToElement(this.button, placement ?? fallback);
    this.button.style.transform = `translate(-50%, -50%) scale(${(placement ?? fallback).scale})`;
  }

  public update(label: string | null, visible: boolean): void {
    const key = visible && label ? label : '';
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (!key) {
      this.button.style.display = 'none';
      return;
    }
    this.labelEl.textContent = key;
    this.button.style.display = 'inline-flex';
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.button.remove();
  }
}
