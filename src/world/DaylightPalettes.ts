import * as THREE from 'three';

export interface DaylightPhasePalette {
  sky: THREE.Color;
  zenith: THREE.Color;
  horizon: THREE.Color;
  sunGlow: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunX: number;
  sunY: number;
  sunZ: number;
  nightGlow: number;
}

export type DaylightPhase = 'Morning' | 'Day' | 'Evening' | 'Night';

export interface TimePresetDef {
  readonly id: string;
  readonly label: string;
  readonly targetDay: number | null; // null = keep current day
  readonly hour: number;
  readonly minute: number;
}

export const TIME_PRESETS: ReadonlyArray<TimePresetDef> = [
  { id: 'mon_8am', label: 'Mon 8:00 AM Park', targetDay: 1, hour: 8, minute: 0 },
  { id: 'mon_work', label: 'Mon 10:00 AM Work', targetDay: 1, hour: 10, minute: 0 },
  { id: 'mon_lunch', label: 'Mon 1:15 PM Lunch', targetDay: 1, hour: 13, minute: 15 },
  { id: 'mon_215pm', label: 'Mon 2:15 PM Desk', targetDay: 1, hour: 14, minute: 15 },
  { id: 'fri_evening', label: 'Fri 7:50 PM Cafe', targetDay: 5, hour: 19, minute: 50 },
  { id: 'mon_9pm', label: 'Mon 9:15 PM Closed', targetDay: 1, hour: 21, minute: 15 },
  { id: 'sat_half', label: 'Sat 11:00 AM Half-Day', targetDay: 6, hour: 11, minute: 0 },
  { id: 'sun_holiday', label: 'Sun 11:00 AM Holiday', targetDay: 0, hour: 11, minute: 0 },
  { id: 'night', label: 'Night 11:00 PM', targetDay: null, hour: 23, minute: 0 },
];

export type PhasePalette = DaylightPhasePalette;

export const DAYLIGHT_PALETTES: Record<DaylightPhase, PhasePalette> = {
  Morning: {
    sky: new THREE.Color(0xcddce8),
    zenith: new THREE.Color(0x6394c9),
    horizon: new THREE.Color(0xf2d9c2),
    sunGlow: new THREE.Color(0xffe1b8),
    hemiSky: new THREE.Color(0xffeedd),
    hemiGround: new THREE.Color(0x5a574b),
    hemiIntensity: 1.05,
    sunColor: new THREE.Color(0xffd2a1),
    sunIntensity: 2.0,
    sunX: 30,
    sunY: 20,
    sunZ: 18,
    nightGlow: 0.25,
  },
  Day: {
    sky: new THREE.Color(0xb8d4ea),
    zenith: new THREE.Color(0x4b89c8),
    horizon: new THREE.Color(0xdbe8f2),
    sunGlow: new THREE.Color(0xfff5db),
    hemiSky: new THREE.Color(0xeef6ff),
    hemiGround: new THREE.Color(0x525748),
    hemiIntensity: 1.15,
    sunColor: new THREE.Color(0xfff2d8),
    sunIntensity: 2.45,
    sunX: 24,
    sunY: 36,
    sunZ: 20,
    nightGlow: 0.0,
  },
  Evening: {
    sky: new THREE.Color(0xc89a86),
    zenith: new THREE.Color(0x3a4d7a),
    horizon: new THREE.Color(0xf0a875),
    sunGlow: new THREE.Color(0xffbe7d),
    hemiSky: new THREE.Color(0xffcca8),
    hemiGround: new THREE.Color(0x403b3e),
    hemiIntensity: 0.98,
    sunColor: new THREE.Color(0xff995e),
    sunIntensity: 1.9,
    sunX: -28,
    sunY: 14,
    sunZ: 18,
    nightGlow: 0.72,
  },
  Night: {
    sky: new THREE.Color(0x162235),
    zenith: new THREE.Color(0x0b1322),
    horizon: new THREE.Color(0x233654),
    sunGlow: new THREE.Color(0x9ec0f0),
    hemiSky: new THREE.Color(0x4e6c99),
    hemiGround: new THREE.Color(0x1c222a),
    hemiIntensity: 0.85,
    sunColor: new THREE.Color(0xa6c2e8),
    sunIntensity: 1.0,
    sunX: -18,
    sunY: 28,
    sunZ: -16,
    nightGlow: 1.0,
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
