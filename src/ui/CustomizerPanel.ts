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
import { buildProfileTab, type ProfileTabRefs } from './CustomizerProfileTab';
import { el } from './LogbookBackupTab';

export type CustomizerTabId = ControlProfileId | 'profile';

export interface CustomizerPanelCallbacks {
  onClose: () => void;
  onSelectTab: (tab: CustomizerTabId) => void;
  onChangeScale: (scale: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onToggleFps: () => void;
  onToggleGraphics: (quality: GraphicsQuality) => void;
  onChangeCodename: (name: string) => void;
  getCodename: () => string;
  getRank: () => string;
  getQuality: () => GraphicsQuality;
  onReset: () => void;
  onSave: () => void;
}

export interface CustomizerPanelRefs {
  panel: HTMLDivElement;
  oriEl: HTMLSpanElement;
  selectedEl: HTMLSpanElement;
  slidersWrap: HTMLDivElement;
  hudToolsRow: HTMLDivElement;
  fpsToggleBtn: HTMLButtonElement;
  profileTab: ProfileTabRefs;
  sizeSlider: HTMLInputElement;
  sizeVal: HTMLSpanElement;
  opacitySlider: HTMLInputElement;
  opacityVal: HTMLSpanElement;
  resetBtn: HTMLButtonElement;
  tabBtns: Map<CustomizerTabId, HTMLButtonElement>;
}

/** Builds the compact floating toolbar panel for the 5-tab BGMI-style Customizer. */
export function buildCustomizerPanel(cb: CustomizerPanelCallbacks): CustomizerPanelRefs {
  const panel = el('div', 'oz-cust-panel');
  const head = el('div', 'oz-cust-row');
  const titleWrap = el('div', '');
  titleWrap.append(el('span', 'oz-cust-title', 'Customize HUD  '));
  const oriEl = el('span', 'oz-cust-ori', 'portrait');
  titleWrap.appendChild(oriEl);

  const closeWrap = el('div', 'oz-cust-row');
  let compact = true;
  panel.classList.add('oz-cust-panel--compact');
  const compactBtn = el('button', 'oz-cust-btn oz-cust-compact-btn', 'Expand');
  compactBtn.type = 'button';
  compactBtn.setAttribute('aria-label', 'Toggle compact customizer toolbar');
  compactBtn.addEventListener('click', () => {
    compact = !compact;
    panel.classList.toggle('oz-cust-panel--compact', compact);
    compactBtn.textContent = compact ? 'Expand' : 'Compact';
  });

  const closeX = el('button', 'oz-cust-btn', '×');
  closeX.type = 'button';
  closeX.setAttribute('aria-label', 'Cancel layout changes');
  closeX.addEventListener('click', cb.onClose);
  closeWrap.append(compactBtn, closeX);
  head.append(titleWrap, closeWrap);

  const tabs = el('div', 'oz-cust-tabs oz-cust-tabs--five');
  const tabBtns = new Map<CustomizerTabId, HTMLButtonElement>();
  const allTabs: CustomizerTabId[] = [...PROFILE_IDS, 'profile'];
  for (let i = 0; i < allTabs.length; i += 1) {
    const id = allTabs[i];
    const label = id === 'profile' ? 'Profile' : PROFILE_LABELS[id];
    const btn = el('button', 'oz-cust-tab', label);
    btn.type = 'button';
    btn.setAttribute('data-profile-tab', id);
    btn.addEventListener('click', () => cb.onSelectTab(id));
    tabBtns.set(id, btn);
    tabs.appendChild(btn);
  }

  const hudToolsRow = el('div', 'oz-cust-hud-tools');
  hudToolsRow.append(el('span', 'oz-cust-gfx__label', 'FPS Debug Box'));
  const fpsToggleBtn = el('button', 'oz-cust-tab oz-cust-fps-btn', 'Shown');
  fpsToggleBtn.type = 'button';
  fpsToggleBtn.setAttribute('data-toggle-fps', 'true');
  fpsToggleBtn.addEventListener('click', cb.onToggleFps);
  hudToolsRow.appendChild(fpsToggleBtn);

  const profileTab = buildProfileTab({
    getCodename: cb.getCodename,
    getRank: cb.getRank,
    getQuality: cb.getQuality,
    onChangeCodename: cb.onChangeCodename,
    onToggleGraphics: cb.onToggleGraphics,
  });

  const slidersWrap = el('div', 'oz-cust-sliders');
  const sizeWrap = el('label', 'oz-cust-slider-field');
  const sizeHead = el('div', 'oz-cust-row');
  const sizeVal = el('span', '', '1.00×');
  sizeHead.append(el('span', '', 'Size'), sizeVal);
  const sizeSlider = document.createElement('input');
  sizeSlider.type = 'range';
  sizeSlider.min = String(SCALE_MIN);
  sizeSlider.max = String(SCALE_MAX);
  sizeSlider.step = '0.05';
  sizeSlider.setAttribute('aria-label', 'Element size');
  sizeSlider.addEventListener('input', () => cb.onChangeScale(Number(sizeSlider.value)));
  sizeWrap.append(sizeHead, sizeSlider);

  const opWrap = el('label', 'oz-cust-slider-field');
  const opHead = el('div', 'oz-cust-row');
  const opacityVal = el('span', '', '100%');
  opHead.append(el('span', '', 'Opacity'), opacityVal);
  const opacitySlider = document.createElement('input');
  opacitySlider.type = 'range';
  opacitySlider.min = String(OPACITY_MIN);
  opacitySlider.max = String(OPACITY_MAX);
  opacitySlider.step = '0.01';
  opacitySlider.setAttribute('aria-label', 'Element transparency');
  opacitySlider.addEventListener('input', () => cb.onChangeOpacity(Number(opacitySlider.value)));
  opWrap.append(opHead, opacitySlider);
  slidersWrap.append(sizeWrap, opWrap);

  const foot = el('div', 'oz-cust-actions');
  const selectedEl = el('span', 'oz-cust-selected', 'Selected: Move');
  const btnGroup = el('div', 'oz-cust-row');
  const resetBtn = el('button', 'oz-cust-btn oz-cust-btn--danger', 'Reset Current Tab');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', cb.onReset);
  const saveBtn = el('button', 'oz-cust-btn oz-cust-btn--primary', 'Save & Exit');
  saveBtn.type = 'button';
  saveBtn.addEventListener('click', cb.onSave);
  btnGroup.append(resetBtn, saveBtn);
  foot.append(selectedEl, btnGroup);

  panel.append(head, tabs, hudToolsRow, profileTab.root, slidersWrap, foot);
  return {
    panel, oriEl, selectedEl, slidersWrap, hudToolsRow, fpsToggleBtn,
    profileTab, sizeSlider, sizeVal, opacitySlider, opacityVal, resetBtn, tabBtns,
  };
}
