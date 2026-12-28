import * as THREE from 'three';

export type GraphicsQuality = 'smooth' | 'balanced' | 'sharp';

const STORAGE_KEY = 'oz3d_graphics_quality';

/** Validates an unknown saved graphics preset value, safely defaulting to Balanced. */
export function sanitizeGraphicsQuality(raw: unknown): GraphicsQuality {
  if (raw === 'smooth' || raw === 'balanced' || raw === 'sharp') return raw;
  return 'balanced';
}

/** Detects touch-primary mobile devices for optional diagnostics. */
export function isTouchOrMobile(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(pointer: coarse)').matches) return true;
  if (navigator.maxTouchPoints > 0 && window.innerWidth <= 1024) return true;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

/** Reads persisted graphics preference synchronously before WebGL init, defaulting to Balanced. */
export function loadGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return sanitizeGraphicsQuality(saved);
  } catch {
    // Ignore restricted storage environments
  }
  return 'balanced';
}

/** Persists graphics preference mirror for synchronous WebGLRenderer antialias init on reload. */
export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, quality);
  } catch {
    // Ignore restricted storage environments
  }
}

/** Computes capped WebGL pixel ratio: Smooth=1.0, Balanced=1.25, Sharp=1.5 (AGENTS.md cap <= 1.5). */
export function resolvePixelRatio(quality: GraphicsQuality): number {
  const rawDpr = window.devicePixelRatio || 1;
  if (quality === 'smooth') return Math.min(rawDpr, 1.0);
  if (quality === 'balanced') return Math.min(rawDpr, 1.25);
  return Math.min(rawDpr, 1.5);
}

/** Enables hardware antialiasing for Balanced and Sharp presets. */
export function resolveAntialias(quality: GraphicsQuality): boolean {
  return quality !== 'smooth';
}

/** Uses fast BasicShadowMap for Smooth 60FPS and PCFSoftShadowMap for Balanced/Sharp. */
export function resolveShadowMapType(quality: GraphicsQuality): THREE.ShadowMapType {
  return quality === 'smooth' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
}
