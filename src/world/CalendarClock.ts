import * as THREE from 'three';
import type { WatchMode, WatchState } from '../memory/MemorySchema';
import {
  DAYLIGHT_PALETTES,
  format12Hour,
  resolvePhase,
  TIME_PRESETS,
  type DaylightPhase,
  type TimePresetDef,
} from './DaylightPalettes';

export { TIME_PRESETS, type DaylightPhase, type TimePresetDef };

export interface ClockSnapshot {
  dayOfWeek: number;
  year: number;
  month: number;
  dayOfMonth: number;
  hour: number;
  minute: number;
  second: number;
  dayNameShort: string;
  dayNameFull: string;
  dateShort: string;
  timeText12h: string;
  phase: DaylightPhase;
  officeOpen: boolean;
  officeLunchBreak: boolean;
  cafeteriaOpen: boolean;
  mode: WatchMode;
  isSyncedReal: boolean;
  jumpVersion: number;
}

const DAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FAST_GAME_MS_PER_REAL_SEC = 10 * 60 * 1000; // 1 real sec = 10 game mins
const MAX_OFFSET_MS = 14 * 24 * 60 * 60 * 1000;

/** Real-life calendar & clock engine with Spy Watch modes, presets, and subtle daylight tinting. */
export class CalendarClock {
  private readonly scene: THREE.Scene;
  private readonly hemiLight: THREE.HemisphereLight | null;
  private readonly sunLight: THREE.DirectionalLight | null;
  private readonly reusableDate = new Date();
  private readonly onPersist?: (state: WatchState, flushNow: boolean) => void;

  private mode: WatchMode = 'REAL';
  private offsetMs = 0;
  private jumpVersion = 1;
  private lastFormattedKey = '';
  private lastPersistAt = 0;

  private readonly snapshot: ClockSnapshot = {
    dayOfWeek: 0,
    year: 2026,
    month: 0,
    dayOfMonth: 1,
    hour: 12,
    minute: 0,
    second: 0,
    dayNameShort: 'SUN',
    dayNameFull: 'Sunday',
    dateShort: '1 Jan',
    timeText12h: '12:00 PM',
    phase: 'Day',
    officeOpen: false,
    officeLunchBreak: false,
    cafeteriaOpen: false,
    mode: 'REAL',
    isSyncedReal: true,
    jumpVersion: 1,
  };

  constructor(
    scene: THREE.Scene,
    worldGroup: THREE.Object3D,
    onPersist?: (state: WatchState, flushNow: boolean) => void,
  ) {
    this.scene = scene;
    this.onPersist = onPersist;

    let hemi: THREE.HemisphereLight | null = null;
    let sun: THREE.DirectionalLight | null = null;
    worldGroup.traverse((obj) => {
      if (obj instanceof THREE.HemisphereLight && !hemi) hemi = obj;
      if (obj instanceof THREE.DirectionalLight && !sun) sun = obj;
    });
    this.hemiLight = hemi;
    this.sunLight = sun;

    this.refreshSnapshot();
    this.applyLighting(1);
  }

  public getSnapshot(): Readonly<ClockSnapshot> {
    return this.snapshot;
  }

  /** Office hours: Mon–Fri 09:00–17:00, Sat 09:00–13:00, Closed Sunday. */
  public isOfficeOpen(dayOfWeek = this.snapshot.dayOfWeek, hour = this.snapshot.hour): boolean {
    if (dayOfWeek >= 1 && dayOfWeek <= 5) return hour >= 9 && hour < 17;
    if (dayOfWeek === 6) return hour >= 9 && hour < 13;
    return false;
  }

  /** Office Lunch Break: Mon–Fri 13:00–14:00 (1:00 PM – 2:00 PM). */
  public isOfficeLunchBreak(dayOfWeek = this.snapshot.dayOfWeek, hour = this.snapshot.hour): boolean {
    return dayOfWeek >= 1 && dayOfWeek <= 5 && hour === 13;
  }

  /** Market Cafeteria hours: Mon–Sat 11:00–21:00 (11 AM – 9 PM), Closed Sunday. */
  public isCafeteriaOpen(dayOfWeek = this.snapshot.dayOfWeek, hour = this.snapshot.hour): boolean {
    return dayOfWeek >= 1 && dayOfWeek <= 6 && hour >= 11 && hour < 21;
  }

  public applySavedState(saved: WatchState | undefined): void {
    if (!saved) return;
    this.mode = saved.mode === 'FAST' ? 'FAST' : 'REAL';
    this.offsetMs = Number.isFinite(saved.offsetMs)
      ? Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, saved.offsetMs))
      : 0;
    this.jumpVersion += 1;
    this.lastFormattedKey = '';
    this.refreshSnapshot();
    this.applyLighting(1);
  }

  public setMode(nextMode: WatchMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    this.lastFormattedKey = '';
    this.refreshSnapshot();
    this.emitPersist(true);
  }

  public syncRealTime(): void {
    this.mode = 'REAL';
    this.offsetMs = 0;
    this.jumpVersion += 1;
    this.lastFormattedKey = '';
    this.refreshSnapshot();
    this.applyLighting(1);
    this.emitPersist(true);
  }

  public applyPreset(presetId: string): boolean {
    const preset = TIME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return false;

    const nowMs = Date.now();
    const target = new Date(nowMs);
    if (preset.targetDay !== null) {
      target.setDate(target.getDate() + (preset.targetDay - target.getDay()));
    }
    target.setHours(preset.hour, preset.minute, 0, 0);

    this.offsetMs = Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, target.getTime() - nowMs));
    this.jumpVersion += 1;
    this.lastFormattedKey = '';
    this.refreshSnapshot();
    this.applyLighting(1);
    this.emitPersist(true);
    return true;
  }

  public update(deltaSeconds: number): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (this.mode === 'FAST') {
      this.offsetMs += dt * FAST_GAME_MS_PER_REAL_SEC;
      if (this.offsetMs > MAX_OFFSET_MS) this.offsetMs -= MAX_OFFSET_MS;
      const nowPerf = performance.now();
      if (nowPerf - this.lastPersistAt > 5000) {
        this.lastPersistAt = nowPerf;
        this.emitPersist(false);
      }
    }

    this.refreshSnapshot();
    this.applyLighting(1 - Math.exp(-3.2 * dt));
  }

  private refreshSnapshot(): void {
    this.reusableDate.setTime(Date.now() + this.offsetMs);
    const d = this.reusableDate;
    const dow = d.getDay();
    const h = d.getHours();
    const m = d.getMinutes();
    const isLive = this.mode === 'REAL' && Math.abs(this.offsetMs) < 1500;
    const key = `${dow}-${d.getDate()}-${d.getMonth()}-${h}-${m}-${this.mode}-${isLive ? 1 : 0}`;

    const snap = this.snapshot;
    snap.second = d.getSeconds();
    snap.jumpVersion = this.jumpVersion;
    if (key === this.lastFormattedKey) return;
    this.lastFormattedKey = key;

    snap.dayOfWeek = dow;
    snap.year = d.getFullYear();
    snap.month = d.getMonth();
    snap.dayOfMonth = d.getDate();
    snap.hour = h;
    snap.minute = m;
    snap.dayNameShort = DAYS_SHORT[dow];
    snap.dayNameFull = DAYS_FULL[dow];
    snap.dateShort = `${snap.dayOfMonth} ${MONTHS_SHORT[snap.month]}`;
    snap.timeText12h = format12Hour(h, m);
    snap.phase = resolvePhase(h);
    snap.officeOpen = this.isOfficeOpen(dow, h);
    snap.officeLunchBreak = this.isOfficeLunchBreak(dow, h);
    snap.cafeteriaOpen = this.isCafeteriaOpen(dow, h);
    snap.mode = this.mode;
    snap.isSyncedReal = this.mode === 'REAL' && Math.abs(this.offsetMs) < 1500;
  }

  private applyLighting(alpha: number): void {
    const pal = DAYLIGHT_PALETTES[this.snapshot.phase];
    if (this.scene.background instanceof THREE.Color) this.scene.background.lerp(pal.horizon, alpha);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.lerp(pal.horizon, alpha);
    if (this.hemiLight) {
      this.hemiLight.color.lerp(pal.hemiSky, alpha);
      this.hemiLight.groundColor.lerp(pal.hemiGround, alpha);
      this.hemiLight.intensity += (pal.hemiIntensity - this.hemiLight.intensity) * alpha;
    }
    if (this.sunLight) {
      this.sunLight.color.lerp(pal.sunColor, alpha);
      this.sunLight.intensity += (pal.sunIntensity - this.sunLight.intensity) * alpha;
      this.sunLight.position.x += (pal.sunX - this.sunLight.position.x) * alpha;
      this.sunLight.position.y += (pal.sunY - this.sunLight.position.y) * alpha;
      this.sunLight.position.z += (pal.sunZ - this.sunLight.position.z) * alpha;
    }
  }

  private emitPersist(flushNow: boolean): void {
    this.onPersist?.({ mode: this.mode, offsetMs: Math.round(this.offsetMs) }, flushNow);
  }
}
