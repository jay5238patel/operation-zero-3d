import {
  OPACITY_MAX,
  OPACITY_MIN,
  PROFILE_IDS,
  PROFILE_LABELS,
  SCALE_MAX,
  SCALE_MIN,
  type ControlProfileId,
} from './ButtonLayoutDefaults';
import type { GraphicsQuality } from '../core/GraphicsSettings';
import { el } from './LogbookBackupTab';

export interface CustomizerPanelCallbacks {
  onClose: () => void;
  onSelectProfile: (profile: ControlProfileId) => void;
  onChangeScale: (scale: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onToggleGraphics?: (quality: GraphicsQuality) => void;
  onReset: () => void;
  onSave: () => void;
}

export interface CustomizerPanelRefs {
  panel: HTMLDivElement;
  oriEl: HTMLSpanElement;
  selectedEl: HTMLSpanElement;
  sizeSlider: HTMLInputElement;
  sizeVal: HTMLSpanElement;
  opacitySlider: HTMLInputElement;
  opacityVal: HTMLSpanElement;
  gfxBtns: Map<GraphicsQuality, HTMLButtonElement>;
  gfxHintEl: HTMLSpanElement;
  tabBtns: Map<ControlProfileId, HTMLButtonElement>;
}

const GFX_OPTIONS: ReadonlyArray<{ id: GraphicsQuality; label: string }> = [
  { id: 'smooth', label: 'Smooth 60FPS' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'sharp', label: 'Sharp' },
];

/** Builds the compact floating toolbar panel for LayoutCustomizerUI. */
export function buildCustomizerPanel(cb: CustomizerPanelCallbacks): CustomizerPanelRefs {
  const panel = el('div', 'oz-cust-panel');
  const head = el('div', 'oz-cust-row');
  const titleWrap = el('div', '');
  titleWrap.append(el('span', 'oz-cust-title', 'Customize Controls  '));
  const oriEl = el('span', 'oz-cust-ori', 'portrait');
  titleWrap.appendChild(oriEl);

  const closeX = el('button', 'oz-cust-btn', '×');
  closeX.type = 'button';
  closeX.setAttribute('aria-label', 'Cancel layout changes');
  closeX.addEventListener('click', cb.onClose);
  head.append(titleWrap, closeX);

  const tabs = el('div', 'oz-cust-tabs');
  const tabBtns = new Map<ControlProfileId, HTMLButtonElement>();
  for (let i = 0; i < PROFILE_IDS.length; i += 1) {
    const id = PROFILE_IDS[i];
    const btn = el('button', 'oz-cust-tab', PROFILE_LABELS[id]);
    btn.type = 'button';
    btn.setAttribute('data-profile-tab', id);
    btn.addEventListener('click', () => cb.onSelectProfile(id));
    tabBtns.set(id, btn);
    tabs.appendChild(btn);
  }

  const gfxRow = el('div', 'oz-cust-gfx');
  const gfxLabelWrap = el('div', 'oz-cust-gfx__meta');
  gfxLabelWrap.append(el('span', 'oz-cust-gfx__label', 'Graphics'));
  const gfxHintEl = el('span', 'oz-cust-gfx__hint', '');
  gfxLabelWrap.appendChild(gfxHintEl);
  const gfxBtnsWrap = el('div', 'oz-cust-gfx__btns');
  const gfxBtns = new Map<GraphicsQuality, HTMLButtonElement>();
  for (let i = 0; i < GFX_OPTIONS.length; i += 1) {
    const opt = GFX_OPTIONS[i];
    const btn = el('button', 'oz-cust-tab', opt.label);
    btn.type = 'button';
    btn.setAttribute('data-gfx-mode', opt.id);
    btn.addEventListener('click', () => cb.onToggleGraphics?.(opt.id));
    gfxBtns.set(opt.id, btn);
    gfxBtnsWrap.appendChild(btn);
  }
  gfxRow.append(gfxLabelWrap, gfxBtnsWrap);

  const sliders = el('div', 'oz-cust-sliders');
  const sizeWrap = el('label', 'oz-cust-slider-field');
  const sizeHead = el('div', 'oz-cust-row');
  const sizeVal = el('span', '', '1.00×');
  sizeHead.append(el('span', '', 'Size'), sizeVal);
  const sizeSlider = document.createElement('input');
  sizeSlider.type = 'range';
  sizeSlider.min = String(SCALE_MIN);
  sizeSlider.max = String(SCALE_MAX);
  sizeSlider.step = '0.05';
  sizeSlider.setAttribute('aria-label', 'Button size');
  sizeSlider.addEventListener('input', () => cb.onChangeScale(Number(sizeSlider.value)));
  sizeWrap.append(sizeHead, sizeSlider);

  const opWrap = el('label', 'oz-cust-slider-field');
  const opHead = el('div', 'oz-cust-row');
  const opacityVal = el('span', '', '90%');
  opHead.append(el('span', '', 'Opacity'), opacityVal);
  const opacitySlider = document.createElement('input');
  opacitySlider.type = 'range';
  opacitySlider.min = String(OPACITY_MIN);
  opacitySlider.max = String(OPACITY_MAX);
  opacitySlider.step = '0.01';
  opacitySlider.setAttribute('aria-label', 'Button transparency');
  opacitySlider.addEventListener('input', () => cb.onChangeOpacity(Number(opacitySlider.value)));
  opWrap.append(opHead, opacitySlider);
  sliders.append(sizeWrap, opWrap);

  const foot = el('div', 'oz-cust-actions');
  const selectedEl = el('span', 'oz-cust-selected', 'Selected: Move');
  const btnGroup = el('div', 'oz-cust-row');
  const resetBtn = el('button', 'oz-cust-btn oz-cust-btn--danger', 'Reset');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', cb.onReset);
  const saveBtn = el('button', 'oz-cust-btn oz-cust-btn--primary', 'Save & Exit');
  saveBtn.type = 'button';
  saveBtn.addEventListener('click', cb.onSave);
  btnGroup.append(resetBtn, saveBtn);
  foot.append(selectedEl, btnGroup);

  panel.append(head, tabs, gfxRow, sliders, foot);
  return { panel, oriEl, selectedEl, sizeSlider, sizeVal, opacitySlider, opacityVal, gfxBtns, gfxHintEl, tabBtns };
}
