import type { ProfileLayout } from './ButtonLayoutDefaults';
import { applyHudPlacement } from './HudLayoutDefaults';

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
  applyHudPlacement(targets.hpBarEl, hudLayout.hpBar);
  applyHudPlacement(targets.survivalHudEl, hudLayout.survivalHud);
  applyHudPlacement(targets.topBarEl, hudLayout.topBar);
  applyHudPlacement(targets.statusCardEl, hudLayout.statusCard);
  applyHudPlacement(targets.debugHudEl, hudLayout.debugHud);
  if (usePlacement) {
    applyHudPlacement(targets.useBtnEl, usePlacement);
  }
  targets.debugHudEl.style.display = showFps ? '' : 'none';
}
