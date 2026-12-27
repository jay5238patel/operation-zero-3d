export type GraphicsQuality = 'smooth' | 'sharp';

const STORAGE_KEY = 'oz3d_graphics_quality';

/** Detects touch-primary mobile devices where lower fill-rate and AA=false greatly boost FPS. */
export function isTouchOrMobile(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(pointer: coarse)').matches) return true;
  if (navigator.maxTouchPoints > 0 && window.innerWidth <= 1024) return true;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

/** Reads persisted graphics preference, defaulting to Smooth (High FPS). */
export function loadGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'sharp' || saved === 'smooth') return saved;
  } catch {
    // Ignore restricted storage environments
  }
  return 'smooth';
}

/** Persists graphics preference without touching IndexedDB character saves. */
export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, quality);
  } catch {
    // Ignore restricted storage environments
  }
}

/** Computes capped WebGL pixel ratio: Smooth = 1.0, Sharp = min(devicePixelRatio, 1.5). */
export function resolvePixelRatio(quality: GraphicsQuality): number {
  const rawDpr = window.devicePixelRatio || 1;
  if (quality === 'smooth') return Math.min(rawDpr, 1.0);
  if (isTouchOrMobile()) return Math.min(rawDpr, 1.35);
  return Math.min(rawDpr, 1.5);
}
