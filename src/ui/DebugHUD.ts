export class DebugHUD {
  private readonly root: HTMLDivElement;
  private readonly fpsValue: HTMLSpanElement;
  private readonly orientationValue: HTMLSpanElement;

  private frameCount = 0;
  private sampleElapsed = 0;

  constructor(container: HTMLElement = document.body) {
    this.root = document.createElement('div');
    this.root.className = 'debug-hud';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'off');

    const statusLine = document.createElement('div');
    statusLine.className = 'debug-hud__status';

    const statusDot = document.createElement('span');
    statusDot.className = 'debug-hud__dot';
    statusDot.setAttribute('aria-hidden', 'true');

    const statusText = document.createElement('span');
    statusText.textContent = 'Piece 7.4: Living Interiors & Cafe Ready';

    statusLine.append(statusDot, statusText);

    const fpsRow = this.createMetricRow('FPS', '--');
    const orientationRow = this.createMetricRow('View', this.detectOrientation());

    const metrics = document.createElement('div');
    metrics.className = 'debug-hud__metrics';
    metrics.append(fpsRow.row, orientationRow.row);

    this.fpsValue = fpsRow.value;
    this.orientationValue = orientationRow.value;

    this.root.append(statusLine, metrics);
    container.appendChild(this.root);

    window.addEventListener('resize', this.updateOrientation, { passive: true });
    window.addEventListener('orientationchange', this.updateOrientation, { passive: true });
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public update(deltaSeconds: number): void {
    this.frameCount += 1;
    this.sampleElapsed += deltaSeconds;

    if (this.sampleElapsed >= 0.4) {
      const fps = Math.round(this.frameCount / Math.max(this.sampleElapsed, 0.001));
      this.fpsValue.textContent = String(fps);
      this.frameCount = 0;
      this.sampleElapsed = 0;
    }
  }

  public dispose(): void {
    window.removeEventListener('resize', this.updateOrientation);
    window.removeEventListener('orientationchange', this.updateOrientation);
    this.root.remove();
  }

  private createMetricRow(
    labelText: string,
    initialValue: string,
  ): { row: HTMLDivElement; value: HTMLSpanElement } {
    const row = document.createElement('div');
    row.className = 'debug-hud__row';

    const label = document.createElement('span');
    label.className = 'debug-hud__label';
    label.textContent = labelText;

    const value = document.createElement('span');
    value.className = 'debug-hud__value';
    value.textContent = initialValue;

    row.append(label, value);
    return { row, value };
  }

  private readonly updateOrientation = (): void => {
    this.orientationValue.textContent = this.detectOrientation();
  };

  private detectOrientation(): string {
    if (window.innerHeight !== window.innerWidth) {
      return window.innerHeight > window.innerWidth ? 'Portrait' : 'Landscape';
    }
    const orientationType = window.screen?.orientation?.type;
    if (orientationType?.startsWith('portrait')) {
      return 'Portrait';
    }
    return 'Landscape';
  }
}
