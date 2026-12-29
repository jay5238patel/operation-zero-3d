import type { PlaneState } from './PlanePhysics';

export type ChecklistStepId =
  | 'masterBattery'
  | 'fuelValve'
  | 'mixtureRich'
  | 'ignitionRunning'
  | 'oilPressureOk'
  | 'flapsTakeoff'
  | 'releaseBrake';

export const CHECKLIST_STEPS: ReadonlyArray<{ id: ChecklistStepId; label: string }> = [
  { id: 'masterBattery', label: 'Master Battery ON' },
  { id: 'fuelValve', label: 'Fuel Valve OPEN' },
  { id: 'mixtureRich', label: 'Mixture RICH' },
  { id: 'ignitionRunning', label: 'Ignition START' },
  { id: 'oilPressureOk', label: 'Oil Pressure / Instruments OK' },
  { id: 'flapsTakeoff', label: 'Set Takeoff Flaps (15°)' },
  { id: 'releaseBrake', label: 'Release Parking Brake' },
];

export function isChecklistComplete(s: PlaneState): boolean {
  return s.masterBattery && s.fuelValve && s.mixtureRich && s.ignitionRunning
    && s.oilPressureOk && s.flapsDeg >= 15 && !s.parkingBrake;
}

export function getNextChecklistStep(s: PlaneState): ChecklistStepId | null {
  if (!s.masterBattery) return 'masterBattery';
  if (!s.fuelValve) return 'fuelValve';
  if (!s.mixtureRich) return 'mixtureRich';
  if (!s.ignitionRunning) return 'ignitionRunning';
  if (!s.oilPressureOk) return 'oilPressureOk';
  if (s.flapsDeg < 15) return 'flapsTakeoff';
  if (s.parkingBrake) return 'releaseBrake';
  return null;
}

export function isChecklistStepDone(s: PlaneState, id: ChecklistStepId): boolean {
  if (id === 'flapsTakeoff') return s.flapsDeg >= 15;
  if (id === 'releaseBrake') return !s.parkingBrake;
  return s[id];
}

/** Validates and applies a single pre-flight startup step in strict realistic order. */
export function applyChecklistStep(s: PlaneState, id: ChecklistStepId): { ok: boolean; message: string } {
  const fail = (message: string) => ({ ok: false, message });
  if (id === 'masterBattery') { s.masterBattery = true; return { ok: true, message: 'Battery ON · Bus powered' }; }
  if (id === 'fuelValve') {
    if (!s.masterBattery) return fail('Turn Master Battery ON first');
    s.fuelValve = true; return { ok: true, message: 'Fuel Valve OPEN' };
  }
  if (id === 'mixtureRich') {
    if (!s.fuelValve) return fail('Open Fuel Valve before setting Mixture');
    s.mixtureRich = true; return { ok: true, message: 'Mixture set to RICH' };
  }
  if (id === 'ignitionRunning') {
    if (!s.masterBattery) return fail('Ignition dead — Master Battery is OFF!');
    if (!s.fuelValve) return fail('Engine cranks dry — Fuel Valve is CLOSED!');
    if (!s.mixtureRich) return fail('Engine sputters — Set Mixture RICH first!');
    s.ignitionRunning = true;
    return { ok: true, message: 'Engine STARTED · RPM rising' };
  }
  if (id === 'oilPressureOk') {
    if (!s.ignitionRunning) return fail('Start Ignition before checking Oil Pressure');
    s.oilPressureOk = true; return { ok: true, message: 'Oil pressure & instruments green' };
  }
  if (id === 'flapsTakeoff') {
    if (!s.oilPressureOk) return fail('Verify Oil Pressure OK first');
    s.flapsDeg = 15; return { ok: true, message: 'Takeoff Flaps set to 15°' };
  }
  if (!s.ignitionRunning || !s.oilPressureOk || s.flapsDeg < 15) {
    return fail('Complete engine, oil check & flaps before releasing brake');
  }
  s.parkingBrake = false;
  return { ok: true, message: 'Parking Brake released · Cleared to taxi!' };
}
