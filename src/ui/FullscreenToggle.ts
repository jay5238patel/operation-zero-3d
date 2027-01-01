import type { ButtonPlacement } from './ButtonLayoutDefaults';
import { createControlIcon } from './ControlIcons';
import { applyHudPlacement } from './HudLayoutDefaults';

/**
 * Sleek customizable Fullscreen toggle button.
 * Defaults cleanly in top safe area far from bottom-right BRAKE / GAS / Punch in BOTH Landscape & Portrait.
 */
export class FullscreenToggle {
  private readonly btn: HTMLButtonElement;
  private readonly onNotice?: (msg: string, warn: boolean) => void;
  private readonly onFsChange: () => void;

  constructor(container: HTMLElement, onNotice?: (msg: string, warn: boolean) => void) {
    this.onNotice = onNotice;
    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'oz-fullscreen-btn';
    this.btn.setAttribute('data-fullscreen-toggle', 'true');
    this.btn.setAttribute('aria-label', 'Toggle fullscreen');
    this.btn.title = 'Toggle Fullscreen';
    this.btn.style.cssText = [
      'position:fixed', 'z-index:53', 'width:28px', 'height:28px',
      'border-radius:8px', 'border:1px solid rgba(255,255,255,0.28)',
      'background:rgba(12,18,24,0.78)', 'color:#edf5fa',
      'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:0', 'cursor:pointer', 'pointer-events:auto',
      'touch-action:manipulation', 'box-shadow:0 3px 12px rgba(0,0,0,0.3)',
    ].join(';');
    this.btn.appendChild(createControlIcon('fullscreen'));
    const svg = this.btn.querySelector('svg');
    if (svg) { svg.style.width = '15px'; svg.style.height = '15px'; }

    this.btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.btn.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.toggle();
    });
    this.onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      this.btn.style.borderColor = active ? '#38d39f' : 'rgba(255,255,255,0.28)';
      this.btn.style.color = active ? '#6ef0c0' : '#edf5fa';
    };
    document.addEventListener('fullscreenchange', this.onFsChange);
    container.appendChild(this.btn);
  }

  public getElement(): HTMLButtonElement { return this.btn; }

  public applyLayout(placement: ButtonPlacement | undefined): void {
    if (placement) applyHudPlacement(this.btn, placement);
  }

  public async toggle(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else {
        this.onNotice?.('Fullscreen not supported in this browser', true);
      }
    } catch {
      this.onNotice?.('Fullscreen blocked by browser view', true);
    }
  }

  public dispose(): void {
    document.removeEventListener('fullscreenchange', this.onFsChange);
    this.btn.remove();
  }
}
