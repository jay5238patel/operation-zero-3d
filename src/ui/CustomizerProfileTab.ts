import type { GraphicsQuality } from '../core/GraphicsSettings';
import { el } from './LogbookBackupTab';

export interface ProfileTabCallbacks {
  getCodename: () => string;
  getRank: () => string;
  getQuality: () => GraphicsQuality;
  onChangeCodename: (name: string) => void;
  onToggleGraphics: (q: GraphicsQuality) => void;
}

export interface ProfileTabRefs {
  root: HTMLDivElement;
  nameInput: HTMLInputElement;
  rankValue: HTMLSpanElement;
  gfxBtns: Map<GraphicsQuality, HTMLButtonElement>;
  gfxHintEl: HTMLSpanElement;
  hintEl: HTMLSpanElement;
  sync: (codename: string, rank: string, quality: GraphicsQuality, pendingReload: boolean) => void;
}

const GFX_OPTIONS: ReadonlyArray<{ id: GraphicsQuality; label: string }> = [
  { id: 'smooth', label: 'Smooth 60FPS' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'sharp', label: 'Sharp' },
];

/** Builds the Profile & Graphics settings pane inside the BGMI-style Customizer overlay. */
export function buildProfileTab(cb: ProfileTabCallbacks): ProfileTabRefs {
  const root = el('div', 'oz-cust-profile');

  const nameField = el('div', 'oz-cust-profile__field');
  const labelRow = el('div', 'oz-cust-row');
  labelRow.append(el('span', 'oz-cust-gfx__label', 'Agent Username / Codename'));
  const rankValue = el('span', 'oz-cust-ori', cb.getRank());
  labelRow.appendChild(rankValue);

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'oz-cust-input';
  nameInput.maxLength = 24;
  nameInput.placeholder = 'Agent Zero';
  nameInput.value = cb.getCodename();
  nameInput.setAttribute('aria-label', 'Agent Username or Codename');
  nameInput.addEventListener('input', () => cb.onChangeCodename(nameInput.value));
  nameInput.addEventListener('keydown', (e) => e.stopPropagation());
  nameInput.addEventListener('keyup', (e) => e.stopPropagation());

  const hintEl = el('span', 'oz-cust-profile__hint', 'Saved permanently in IndexedDB · Shown on HUD & Logbook');
  nameField.append(labelRow, nameInput, hintEl);

  const gfxRow = el('div', 'oz-cust-gfx');
  const gfxMeta = el('div', 'oz-cust-gfx__meta');
  gfxMeta.append(el('span', 'oz-cust-gfx__label', 'Graphics Preset'));
  const gfxHintEl = el('span', 'oz-cust-gfx__hint', '');
  gfxMeta.appendChild(gfxHintEl);
  const gfxBtnsWrap = el('div', 'oz-cust-gfx__btns');
  const gfxBtns = new Map<GraphicsQuality, HTMLButtonElement>();
  for (let i = 0; i < GFX_OPTIONS.length; i += 1) {
    const opt = GFX_OPTIONS[i];
    const btn = el('button', 'oz-cust-tab', opt.label);
    btn.type = 'button';
    btn.setAttribute('data-gfx-mode', opt.id);
    btn.addEventListener('click', () => cb.onToggleGraphics(opt.id));
    gfxBtns.set(opt.id, btn);
    gfxBtnsWrap.appendChild(btn);
  }
  gfxRow.append(gfxMeta, gfxBtnsWrap);

  root.append(nameField, gfxRow);

  const sync = (codename: string, rank: string, quality: GraphicsQuality, pendingReload: boolean): void => {
    if (document.activeElement !== nameInput) nameInput.value = codename;
    rankValue.textContent = rank;
    for (const [id, btn] of gfxBtns) btn.classList.toggle('oz-cust-tab--active', id === quality);
    gfxHintEl.textContent = pendingReload
      ? 'Reload for AA change'
      : quality === 'smooth' ? '1.0x DPR · Fast' : quality === 'balanced' ? '1.25x · Soft AA' : '1.5x · Sharp';
  };

  return { root, nameInput, rankValue, gfxBtns, gfxHintEl, hintEl, sync };
}
