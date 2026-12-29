import type { ProfileLayout } from './ButtonLayoutDefaults';
import { applyHudPlacement, MINIMAP_TOP_MARGIN_PX } from './HudLayoutDefaults';

export interface HudLayoutTargets {
  minimapEl: HTMLElement;
  hpBarEl: HTMLElement;
  survivalHudEl: HTMLElement;
  topBarEl: HTMLElement;
  statusCardEl: HTMLElement;
  debugHudEl: HTMLElement;
  useBtnEl: HTMLElement;
}

/** Applies persisted per-orientation HUD placement, scale, opacity, and FPS box visibility live. */
export function applyHudLayout(
  targets: HudLayoutTargets,
  hudLayout: Readonly<ProfileLayout>,
  usePlacement: ProfileLayout[string] | undefined,
  showFps: boolean,
): void {
  applyHudPlacement(targets.minimapEl, hudLayout.minimap);
  if (hudLayout.minimap) {
    const mm = hudLayout.minimap;
    const baseH = targets.minimapEl.offsetHeight || (window.innerHeight <= 460 ? 97 : window.innerWidth <= 480 ? 111 : 129);
    const halfScaledH = Math.ceil((baseH * mm.scale) * 0.5);
    const baseW = targets.minimapEl.offsetWidth || baseH;
    const halfScaledW = Math.ceil((baseW * mm.scale) * 0.5);
    targets.minimapEl.style.top = `max(calc(env(safe-area-inset-top, 0px) + ${MINIMAP_TOP_MARGIN_PX + halfScaledH}px), ${mm.y}%)`;
    targets.minimapEl.style.left = `min(calc(100vw - env(safe-area-inset-right, 0px) - ${8 + halfScaledW}px), ${mm.x}%)`;
  }
  applyHudPlacement(targets.hpBarEl, hudLayout.hpBar);
  applyHudPlacement(targets.survivalHudEl, hudLayout.survivalHud);
  applyHudPlacement(targets.topBarEl, hudLayout.topBar);
  applyHudPlacement(targets.statusCardEl, hudLayout.statusCard);
  if (hudLayout.statusCard && window.innerWidth > window.innerHeight) {
    const sc = hudLayout.statusCard;
    const scH = targets.statusCardEl.offsetHeight || 36;
    const scW = targets.statusCardEl.offsetWidth || 114;
    const halfScH = Math.ceil((scH * sc.scale) * 0.5);
    const halfScW = Math.ceil((scW * sc.scale) * 0.5);
    const mmW = (targets.minimapEl.offsetWidth || 97) * (hudLayout.minimap?.scale ?? 1);
    const mmLeftOffset = Math.ceil(mmW + 22 + halfScW);
    targets.statusCardEl.style.top = `max(calc(env(safe-area-inset-top, 0px) + ${MINIMAP_TOP_MARGIN_PX + halfScH}px), ${sc.y}%)`;
    targets.statusCardEl.style.left = `min(calc(100vw - env(safe-area-inset-right, 0px) - ${mmLeftOffset}px), ${sc.x}%)`;
  }
  applyHudPlacement(targets.debugHudEl, hudLayout.debugHud);
  if (usePlacement) {
    applyHudPlacement(targets.useBtnEl, usePlacement);
  }
  targets.debugHudEl.style.display = showFps ? '' : 'none';
}
