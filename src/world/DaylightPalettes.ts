import * as THREE from 'three';

export type DaylightPhase = 'Morning' | 'Day' | 'Evening' | 'Night';

export interface TimePresetDef {
  readonly id: string;
  readonly label: string;
  readonly targetDay: number | null; // null = keep current day
  readonly hour: number;
  readonly minute: number;
}

export const TIME_PRESETS: ReadonlyArray<TimePresetDef> = [
  { id: 'mon_work', label: 'Mon 10:00 AM Work', targetDay: 1, hour: 10, minute: 0 },
  { id: 'mon_evening', label: 'Mon 6:30 PM Evening', targetDay: 1, hour: 18, minute: 30 },
  { id: 'sat_half', label: 'Sat 11:00 AM Half-Day', targetDay: 6, hour: 11, minute: 0 },
  { id: 'sat_weekend', label: 'Sat 3:30 PM Weekend', targetDay: 6, hour: 15, minute: 30 },
  { id: 'sun_holiday', label: 'Sun 11:00 AM Holiday', targetDay: 0, hour: 11, minute: 0 },
  { id: 'night', label: 'Night 11:00 PM', targetDay: null, hour: 23, minute: 0 },
];

export interface PhasePalette {
  sky: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunX: number;
  sunY: number;
  sunZ: number;
}

export const DAYLIGHT_PALETTES: Record<DaylightPhase, PhasePalette> = {
  Morning: {
    sky: new THREE.Color(0xd7e2ec),
    hemiSky: new THREE.Color(0xffeedd),
    hemiGround: new THREE.Color(0x52524c),
    hemiIntensity: 1.05,
    sunColor: new THREE.Color(0xffd2a6),
    sunIntensity: 1.9,
    sunX: 26,
    sunY: 22,
    sunZ: 16,
  },
  Day: {
    sky: new THREE.Color(0xc5d8e8),
    hemiSky: new THREE.Color(0xeef6ff),
    hemiGround: new THREE.Color(0x4b4f4a),
    hemiIntensity: 1.15,
    sunColor: new THREE.Color(0xfff1d6),
    sunIntensity: 2.3,
    sunX: 22,
    sunY: 34,
    sunZ: 18,
  },
  Evening: {
    sky: new THREE.Color(0xc99c8c),
    hemiSky: new THREE.Color(0xffccb0),
    hemiGround: new THREE.Color(0x3f3c42),
    hemiIntensity: 0.9,
    sunColor: new THREE.Color(0xff9c66),
    sunIntensity: 1.75,
    sunX: -24,
    sunY: 18,
    sunZ: 16,
  },
  Night: {
    sky: new THREE.Color(0x1f2d42),
    hemiSky: new THREE.Color(0x4a648c),
    hemiGround: new THREE.Color(0x1d232b),
    hemiIntensity: 0.85,
    sunColor: new THREE.Color(0x9fb8de),
    sunIntensity: 0.95,
    sunX: -18,
    sunY: 28,
    sunZ: -16,
  },
};

export function resolvePhase(hour: number): DaylightPhase {
  if (hour >= 6 && hour < 9) return 'Morning';
  if (hour >= 9 && hour < 17) return 'Day';
  if (hour >= 17 && hour < 20) return 'Evening';
  return 'Night';
}

export function format12Hour(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mm = minute < 10 ? `0${minute}` : String(minute);
  return `${h12}:${mm} ${period}`;
}
