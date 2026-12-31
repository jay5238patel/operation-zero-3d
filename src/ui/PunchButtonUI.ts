import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { applyPlacementToElement } from './ButtonLayoutStore';
import { createControlIcon } from './ControlIcons';

/** Sleek translucent BGMI-style circular Punch / Fire action button (swappable icon for Piece #9 gadgets). */
export class PunchButtonUI {
  public readonly button: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];
  private iconMode: 'punch' | 'fire' = 'punch';
  private lastCooldownOn = false;

  constructor(container: HTMLElement, onPress: () => void, isBlocked?: () => boolean) {
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'oz-btn oz-btn--punch';
    this.button.setAttribute('aria-label', 'Punch');
    this.button.title = 'Punch (J)';
    this.button.appendChild(createControlIcon('punch'));
    container.appendChild(this.button);

    const onDown = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      if (isBlocked?.()) return;
      onPress();
    };
    this.button.addEventListener('pointerdown', onDown, { passive: false });
    this.cleanups.push(() => this.button.removeEventListener('pointerdown', onDown));

    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'KeyJ' || e.repeat || this.button.style.display === 'none') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (isBlocked?.()) return;
      onPress();
    };
    window.addEventListener('keydown', onKey);
    this.cleanups.push(() => window.removeEventListener('keydown', onKey));
  }

  public applyLayout(placement: ButtonPlacement | undefined): void {
    const isPortrait = window.innerHeight > window.innerWidth;
    const fallback: ButtonPlacement = { x: isPortrait ? 60 : 76.5, y: 83, scale: 1, opacity: 0.96 };
    const safe = placement && Number.isFinite(placement.x) && Number.isFinite(placement.y) && !(placement.x < 34 && placement.y < 38)
      ? placement
      : fallback;
    applyPlacementToElement(this.button, safe);
  }

  public setVisible(visible: boolean): void {
    this.button.style.display = visible ? '' : 'none';
  }

  /** Swaps between unarmed fist ('punch') and future spy gadget/weapon ('fire') icon cleanly. */
  public setMode(mode: 'punch' | 'fire'): void {
    if (mode === this.iconMode) return;
    this.iconMode = mode;
    this.button.replaceChildren(createControlIcon(mode === 'fire' ? 'aim' : 'punch'));
    this.button.setAttribute('aria-label', mode === 'fire' ? 'Fire' : 'Punch');
  }

  public updateCooldown(cooldownRatio: number): void {
    const cooling = cooldownRatio > 0.05;
    if (cooling !== this.lastCooldownOn) {
      this.lastCooldownOn = cooling;
      this.button.classList.toggle('oz-btn--punch-cool', cooling);
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.button.remove();
  }
}
