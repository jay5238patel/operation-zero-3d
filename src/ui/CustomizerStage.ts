import { type ButtonPlacement, type ControlDef, type ControlProfileId, type ProfileLayout } from './ButtonLayoutDefaults';
import { createControlIcon } from './ControlIcons';
import { el } from './LogbookBackupTab';

/** Renders draggable preview items for the active Customizer tab. */
export function renderCustomizerStage(
  stage: HTMLElement,
  itemEls: Map<string, HTMLButtonElement>,
  profile: ControlProfileId,
  defs: ReadonlyArray<ControlDef>,
  layout: Readonly<ProfileLayout>,
  selectedId: string,
  onPointerDown: (e: PointerEvent, id: string, node: HTMLButtonElement) => void,
): void {
  const oldItems = stage.querySelectorAll('.oz-cust-item');
  for (let i = 0; i < oldItems.length; i += 1) oldItems[i].remove();
  itemEls.clear();

  for (let i = 0; i < defs.length; i += 1) {
    const def = defs[i];
    const placement = layout[def.id] ?? { x: 50, y: 60, scale: 1, opacity: 0.9 };
    const btn = el('button', `oz-cust-item oz-cust-item--${def.shape}`);
    btn.type = 'button';
    btn.setAttribute('data-control-id', def.id);
    btn.setAttribute('aria-label', `${def.label} control`);
    btn.style.width = `${def.w}px`;
    btn.style.height = `${def.h}px`;
    btn.appendChild(createControlIcon(def.icon, 'oz-cust-item__icon'));
    if (def.shape !== 'circle' || profile !== 'onFoot') {
      btn.appendChild(el('span', 'oz-cust-item__label', def.label));
    }
    applyPreviewPlacement(btn, placement);
    btn.classList.toggle('oz-cust-item--selected', def.id === selectedId);
    btn.addEventListener('pointerdown', (e) => onPointerDown(e, def.id, btn));
    itemEls.set(def.id, btn);
    stage.appendChild(btn);
  }
}

export function clearCustomizerStage(stage: HTMLElement, itemEls: Map<string, HTMLButtonElement>): void {
  const oldItems = stage.querySelectorAll('.oz-cust-item');
  for (let i = 0; i < oldItems.length; i += 1) oldItems[i].remove();
  itemEls.clear();
}

export function applyPreviewPlacement(node: HTMLElement, p: ButtonPlacement): void {
  node.style.left = `${p.x}%`;
  node.style.top = `${p.y}%`;
  node.style.setProperty('--oz-scale', String(p.scale));
  node.style.opacity = String(p.opacity);
}
