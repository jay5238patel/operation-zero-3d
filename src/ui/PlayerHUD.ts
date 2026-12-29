import type { PlayerState } from '../player/PlayerController';

const NOISE_COLORS: Record<PlayerState['noiseLabel'], string> = {
  Silent: '#38d39f',
  Low: '#66d1e8',
  Medium: '#f5b942',
  Loud: '#ef5350',
};

/** Compact top-right stance/noise indicator and center aiming reticle. */
export class PlayerHUD {
  private readonly statusRoot: HTMLDivElement;
  private readonly reticle: HTMLDivElement;
  private readonly stanceText: HTMLSpanElement;
  private readonly sprintBadge: HTMLSpanElement;
  private readonly aimBadge: HTMLSpanElement;
  private readonly noiseLabelText: HTMLSpanElement;
  private readonly noiseFill: HTMLDivElement;

  private lastStance = '';
  private lastNoiseLabel = '';
  private lastNoisePct = -1;
  private lastAimActive = false;
  private lastSprintActive = false;

  constructor(parent: HTMLElement) {
    this.reticle = this.createEl('div', 'oz-reticle');
    this.reticle.appendChild(this.createEl('div', 'oz-reticle__dot'));

    this.statusRoot = this.createEl('div', 'oz-status');
    this.statusRoot.setAttribute('role', 'status');
    this.statusRoot.setAttribute('aria-live', 'off');

    const top = this.createEl('div', 'oz-status__top');
    this.stanceText = this.createEl('span', 'oz-status__stance', 'STAND');
    const badges = this.createEl('div', 'oz-status__badges');
    this.sprintBadge = this.createEl('span', 'oz-badge oz-badge--sprint', 'RUN');
    this.aimBadge = this.createEl('span', 'oz-badge oz-badge--aim', 'AIM');
    badges.append(this.sprintBadge, this.aimBadge);
    top.append(this.stanceText, badges);

    const noiseRow = this.createEl('div', 'oz-noise__row');
    noiseRow.appendChild(this.createEl('span', '', 'Noise'));
    this.noiseLabelText = this.createEl('span', 'oz-noise__label', 'Silent');
    noiseRow.appendChild(this.noiseLabelText);

    const track = this.createEl('div', 'oz-noise__track');
    this.noiseFill = this.createEl('div', 'oz-noise__fill');
    track.appendChild(this.noiseFill);

    this.statusRoot.append(top, noiseRow, track);
    parent.append(this.reticle, this.statusRoot);
  }

  public getStatusElement(): HTMLElement { return this.statusRoot; }

  public update(state: PlayerState, vehicleKind?: 'car' | 'bike' | 'plane_ground' | 'plane_air' | null): void {
    const stanceUpper = vehicleKind === 'car' ? 'DRIVING'
      : vehicleKind === 'bike' ? 'RIDING'
        : vehicleKind === 'plane_air' ? 'FLYING'
          : vehicleKind === 'plane_ground' ? 'TAXIING'
            : state.stance.toUpperCase();
    if (stanceUpper !== this.lastStance) {
      this.lastStance = stanceUpper;
      this.stanceText.textContent = stanceUpper;
    }

    const aiming = !vehicleKind && state.aiming;
    if (aiming !== this.lastAimActive) {
      this.lastAimActive = aiming;
      this.aimBadge.classList.toggle('oz-badge--visible', aiming);
      this.reticle.classList.toggle('oz-reticle--active', aiming);
    }

    const sprinting = !vehicleKind && state.sprinting;
    if (sprinting !== this.lastSprintActive) {
      this.lastSprintActive = sprinting;
      this.sprintBadge.classList.toggle('oz-badge--visible', sprinting);
    }

    if (state.noiseLabel !== this.lastNoiseLabel) {
      this.lastNoiseLabel = state.noiseLabel;
      this.noiseLabelText.textContent = state.noiseLabel;
      const color = NOISE_COLORS[state.noiseLabel];
      this.noiseLabelText.style.color = color;
      this.noiseFill.style.backgroundColor = color;
    }

    const pct = Math.round(state.noiseLevel * 100);
    if (pct !== this.lastNoisePct) {
      this.lastNoisePct = pct;
      this.noiseFill.style.width = `${pct}%`;
    }
  }

  public dispose(): void {
    this.reticle.remove();
    this.statusRoot.remove();
  }

  private createEl<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
  ): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
}
