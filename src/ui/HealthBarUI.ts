import './health-bar.css';
import type { HealthSnapshot } from '../player/HealthSystem';
import { el } from './LogbookBackupTab';

/** Classic BGMI/PUBG bottom-center Health bar, segmented Energy/Boost strip, and KO respawn pill. */
export class HealthBarUI {
  private readonly root: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly hpVal: HTMLSpanElement;
  private readonly stateEl: HTMLSpanElement;
  private readonly boostSegs: HTMLDivElement[] = [];
  private readonly flashOverlay: HTMLDivElement;
  private readonly koBanner: HTMLDivElement;
  private readonly respawnBtn: HTMLButtonElement;

  private lastHpInt = -1;
  private lastBoostInt = -1;
  private lastTier = '';
  private lastStateText = '';
  private lastStateWarn = false;
  private lastKo = false;
  private lastFlash = -1;

  constructor(container: HTMLElement, onRespawn: () => void) {
    this.root = el('div', 'oz-hp-wrap');
    this.root.setAttribute('role', 'region');
    this.root.setAttribute('aria-label', 'Health and Boost');

    const boostRow = el('div', 'oz-boost-row');
    for (let i = 0; i < 4; i += 1) {
      const seg = el('div', 'oz-boost-seg');
      const fill = el('div', 'oz-boost-seg__fill');
      fill.style.width = '100%';
      seg.appendChild(fill);
      boostRow.appendChild(seg);
      this.boostSegs.push(fill);
    }

    const track = el('div', 'oz-hp-track');
    track.style.cssText =
      'display:block;height:10px;min-height:10px;width:100%;background:rgba(255,255,255,0.16);' +
      'border-radius:4px;overflow:hidden;border:1px solid rgba(255,255,255,0.34);' +
      'box-sizing:border-box;flex-shrink:0;forced-color-adjust:none;padding:0;margin:0;';
    this.hpFill = el('div', 'oz-hp-fill');
    this.hpFill.style.cssText =
      'display:block;height:100%;min-height:8px;width:100%;background-color:#ffffff;' +
      'border-radius:3px;box-shadow:0 0 6px rgba(255,255,255,0.5);' +
      'opacity:1;visibility:visible;forced-color-adjust:none;transition:width 0.16s ease,background-color 0.2s ease;';
    track.appendChild(this.hpFill);

    const meta = el('div', 'oz-hp-meta');
    this.hpVal = el('span', '', 'HP 100');
    this.stateEl = el('span', 'oz-hp-state', '');
    meta.append(this.hpVal, this.stateEl);

    this.root.append(boostRow, track, meta);

    this.flashOverlay = el('div', 'oz-hp-flash');
    this.flashOverlay.setAttribute('aria-hidden', 'true');

    this.koBanner = el('div', 'oz-ko-banner');
    this.koBanner.setAttribute('role', 'alertdialog');
    this.koBanner.setAttribute('aria-label', 'Agent Down');
    this.koBanner.append(
      el('div', 'oz-ko-banner__title', 'Agent Down'),
      el('div', 'oz-ko-banner__sub', 'Health depleted. Recover to continue training.'),
    );
    this.respawnBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', 'Recover & Respawn');
    this.respawnBtn.type = 'button';
    this.respawnBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRespawn();
    });
    this.koBanner.appendChild(this.respawnBtn);

    container.append(this.flashOverlay, this.root, this.koBanner);
  }

  public getElement(): HTMLElement {
    return this.root;
  }

  public update(snap: Readonly<HealthSnapshot>): void {
    const hpInt = Math.round(snap.hp);
    if (hpInt !== this.lastHpInt) {
      this.lastHpInt = hpInt;
      this.hpFill.style.width = `${hpInt}%`;
      this.hpVal.textContent = `HP ${hpInt}`;
    }

    const tier = hpInt < 25 ? 'low' : hpInt < 50 ? 'mid' : 'high';
    if (tier !== this.lastTier) {
      this.lastTier = tier;
      this.hpFill.className =
        tier === 'low'
          ? 'oz-hp-fill oz-hp-fill--low'
          : tier === 'mid'
            ? 'oz-hp-fill oz-hp-fill--mid'
            : 'oz-hp-fill';
      this.hpFill.style.backgroundColor =
        tier === 'low' ? '#ef4444' : tier === 'mid' ? '#f59e0b' : '#ffffff';
      this.hpFill.style.boxShadow =
        tier === 'low'
          ? '0 0 10px rgba(239,68,68,0.8)'
          : tier === 'mid'
            ? '0 0 8px rgba(245,158,11,0.6)'
            : '0 0 6px rgba(255,255,255,0.5)';
    }

    const boostInt = Math.round(snap.boost);
    if (boostInt !== this.lastBoostInt) {
      this.lastBoostInt = boostInt;
      for (let i = 0; i < 4; i += 1) {
        const segStart = i * 25;
        const pct = Math.min(100, Math.max(0, ((boostInt - segStart) / 25) * 100));
        this.boostSegs[i].style.width = `${pct.toFixed(0)}%`;
      }
    }

    let stateText = '';
    let stateWarn = false;
    if (snap.isKo) {
      stateText = 'DOWN';
      stateWarn = true;
    } else if (snap.isSick) {
      stateText = 'SICK -HP';
      stateWarn = true;
    } else if (snap.isDraining) {
      stateText = 'DRAINING';
      stateWarn = true;
    } else if (snap.isRegenerating) {
      stateText = '+REGEN';
    } else if (boostInt > 70) {
      stateText = 'BOOST';
    }

    if (stateText !== this.lastStateText || stateWarn !== this.lastStateWarn) {
      this.lastStateText = stateText;
      this.lastStateWarn = stateWarn;
      this.stateEl.textContent = stateText;
      this.stateEl.classList.toggle('oz-hp-state--warn', stateWarn);
    }

    const flash = snap.lastDamageFlash > 0.05 ? Math.round(snap.lastDamageFlash * 10) / 10 : 0;
    if (flash !== this.lastFlash) {
      this.lastFlash = flash;
      this.flashOverlay.style.opacity = String(flash);
    }

    if (snap.isKo !== this.lastKo) {
      this.lastKo = snap.isKo;
      this.koBanner.classList.toggle('oz-ko-banner--visible', snap.isKo);
    }
  }

  public dispose(): void {
    this.flashOverlay.remove();
    this.root.remove();
    this.koBanner.remove();
  }
}
