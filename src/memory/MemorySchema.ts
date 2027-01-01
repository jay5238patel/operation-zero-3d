import type { GraphicsQuality } from '../core/GraphicsSettings';
import type { PlayerStance } from '../player/PlayerController';
import { createDefaultButtonLayouts, type ButtonLayouts } from '../ui/ButtonLayoutDefaults';

export const SCHEMA_VERSION = 1;
export const FIELD_MOVEMENT_ID = 'field_movement';
export const SURVIVAL_SKILL_ID = 'zero_money_survival';
export const DRIVING_SKILL_ID = 'vehicle_driving';
export const AVIATION_SKILL_ID = 'aviation_flight';
export const PHONE_SKILL_ID = 'smartphone_care';
export const YARD_HALF_EXTENT = 49;
export const MAX_INTEL_NOTES = 100;
export const MAX_CALENDAR_ENTRIES = 365;

export type ClearanceRank = 'Recruit' | 'Operative' | 'Senior Agent' | 'Handler' | 'Director';
export type MovementStepId = 'walk' | 'sprint' | 'crouch' | 'prone' | 'jump' | 'aim';
export type SurvivalStepId = 'water_purification' | 'odd_job_income' | 'ration_management' | 'safe_shelter';
export type DrivingStepId = 'startup_procedure' | 'road_control' | 'reverse_parking';
export type AviationStepId = 'preflight_startup' | 'takeoff_waypoints' | 'approach_landing';
export type PhoneStepId = 'power_saving' | 'safe_charging' | 'battery_health';
export type NoteCategory = 'Briefing' | 'NPC' | 'Location' | 'Field' | 'Intel';
export type SkillStepStatus = 'not_started' | 'in_progress' | 'done';

export const MASTERY_COMPLETE = 100;

export function isSkillComplete(mastery: number): boolean {
  return Number.isFinite(mastery) && mastery >= MASTERY_COMPLETE;
}

export function getSkillStepStatus(mastery: number): SkillStepStatus {
  if (isSkillComplete(mastery)) return 'done';
  if (Number.isFinite(mastery) && mastery > 0) return 'in_progress';
  return 'not_started';
}

export interface AgentProfile {
  codename: string;
  clearanceRank: ClearanceRank;
  createdAt: string;
  lastSavedAt: string;
}

export interface SurvivalStats {
  hp: number;
  hunger: number;
  thirst: number;
  stamina: number;
  energy: number;
}

export interface SkillSubStep<Id extends string = MovementStepId> {
  id: Id;
  label: string;
  completed: boolean;
  practiceSeconds: number;
  reps: number;
  mastery: number;
}

export interface LearnedSkill<Id extends string = MovementStepId> {
  id: string;
  label: string;
  mastery: number;
  subSteps: Record<string, SkillSubStep<Id>>;
}

export interface IntelNote {
  id: string;
  title: string;
  category: NoteCategory;
  content: string;
  createdAt: string;
  npcName?: string;
}

export interface CalendarEntry {
  id: string;
  day: number;
  dateIso: string;
  event: string;
  summary: string;
}

export interface SavedPose {
  position: { x: number; y: number; z: number };
  yaw: number;
  stance: PlayerStance;
}

export type WatchMode = 'REAL' | 'FAST';

export interface WatchState {
  mode: WatchMode;
  offsetMs: number;
}

export interface SavedPhoneState {
  batteryPct: number;
  brightness: number; // 15..100
  powerSaver: boolean;
  screenOn: boolean;
  gpsActive: boolean;
  watchActive: boolean;
  cameraActive: boolean;
  chargingPace: 'fast' | 'real';
}

export interface CharacterMemory {
  schemaVersion: number;
  profile: AgentProfile;
  money: number;
  survival: SurvivalStats;
  skills: {
    [FIELD_MOVEMENT_ID]: LearnedSkill<MovementStepId>;
    [SURVIVAL_SKILL_ID]: LearnedSkill<SurvivalStepId>;
    [DRIVING_SKILL_ID]?: LearnedSkill<DrivingStepId>;
    [AVIATION_SKILL_ID]?: LearnedSkill<AviationStepId>;
    [PHONE_SKILL_ID]?: LearnedSkill<PhoneStepId>;
    [key: string]: LearnedSkill<MovementStepId> | LearnedSkill<SurvivalStepId> | LearnedSkill<DrivingStepId> | LearnedSkill<AviationStepId> | LearnedSkill<PhoneStepId> | LearnedSkill<string> | undefined;
  };
  intelNotes: IntelNote[];
  calendarHistory: CalendarEntry[];
  lastPose: SavedPose;
  buttonLayouts?: ButtonLayouts;
  watchState?: WatchState;
  phoneState?: SavedPhoneState;
  graphicsQuality?: GraphicsQuality;
  showFps?: boolean;
}

export const MOVEMENT_STEP_DEFS: ReadonlyArray<{ id: MovementStepId; label: string }> = [
  { id: 'walk', label: 'Walk' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'crouch', label: 'Crouch' },
  { id: 'prone', label: 'Prone' },
  { id: 'jump', label: 'Jump' },
  { id: 'aim', label: 'Aim' },
];

export const SURVIVAL_STEP_DEFS: ReadonlyArray<{ id: SurvivalStepId; label: string }> = [
  { id: 'water_purification', label: 'Water Purification' },
  { id: 'odd_job_income', label: 'Odd-Job Income' },
  { id: 'ration_management', label: 'Ration Management' },
  { id: 'safe_shelter', label: 'Safe Shelter Rest' },
];

export const DRIVING_STEP_DEFS: ReadonlyArray<{ id: DrivingStepId; label: string }> = [
  { id: 'startup_procedure', label: 'Startup Procedure' },
  { id: 'road_control', label: 'Road Control & Braking' },
  { id: 'reverse_parking', label: 'Reverse & Parking' },
];

export const AVIATION_STEP_DEFS: ReadonlyArray<{ id: AviationStepId; label: string }> = [
  { id: 'preflight_startup', label: 'Pre-Flight & Engine Startup' },
  { id: 'takeoff_waypoints', label: 'Takeoff & Sky Waypoints' },
  { id: 'approach_landing', label: 'Approach & Runway Landing' },
];

export const PHONE_STEP_DEFS: ReadonlyArray<{ id: PhoneStepId; label: string }> = [
  { id: 'power_saving', label: 'Power Saver & Brightness' },
  { id: 'safe_charging', label: 'Safe Charging (80–100%)' },
  { id: 'battery_health', label: 'Zero-Drain Avoidance' },
];

export function createDefaultPhoneState(): SavedPhoneState {
  return { batteryPct: 82, brightness: 65, powerSaver: false, screenOn: false, gpsActive: true, watchActive: true, cameraActive: false, chargingPace: 'fast' };
}

function createEmptySkill<Id extends string>(id: string, label: string, defs: ReadonlyArray<{ id: Id; label: string }>): LearnedSkill<Id> {
  const subSteps: Record<string, SkillSubStep<Id>> = {};
  for (let i = 0; i < defs.length; i += 1) {
    const def = defs[i];
    subSteps[def.id] = { id: def.id, label: def.label, completed: false, practiceSeconds: 0, reps: 0, mastery: 0 };
  }
  return { id, label, mastery: 0, subSteps };
}

export function createDefaultSurvivalSkill(): LearnedSkill<SurvivalStepId> { return createEmptySkill(SURVIVAL_SKILL_ID, 'Zero-Money Survival', SURVIVAL_STEP_DEFS); }
export function createDefaultDrivingSkill(): LearnedSkill<DrivingStepId> { return createEmptySkill(DRIVING_SKILL_ID, 'Vehicle Driving', DRIVING_STEP_DEFS); }
export function createDefaultAviationSkill(): LearnedSkill<AviationStepId> { return createEmptySkill(AVIATION_SKILL_ID, 'Aviation & Flight', AVIATION_STEP_DEFS); }
export function createDefaultPhoneSkill(): LearnedSkill<PhoneStepId> { return createEmptySkill(PHONE_SKILL_ID, 'Smartphone & Power Care', PHONE_STEP_DEFS); }

export function createDefaultMemory(now: Date = new Date()): CharacterMemory {
  const iso = now.toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { codename: 'Agent Zero', clearanceRank: 'Recruit', createdAt: iso, lastSavedAt: iso },
    money: 0,
    survival: { hp: 100, hunger: 100, thirst: 100, stamina: 100, energy: 100 },
    skills: {
      [FIELD_MOVEMENT_ID]: createEmptySkill(FIELD_MOVEMENT_ID, 'Field Movement', MOVEMENT_STEP_DEFS),
      [SURVIVAL_SKILL_ID]: createDefaultSurvivalSkill(),
      [DRIVING_SKILL_ID]: createDefaultDrivingSkill(),
      [AVIATION_SKILL_ID]: createDefaultAviationSkill(),
      [PHONE_SKILL_ID]: createDefaultPhoneSkill(),
    },
    intelNotes: [{
      id: 'note-orientation-1', title: 'Academy Orientation', category: 'Briefing', npcName: 'Instructor Rao',
      content: 'Report to the training yard. Complete all six Field Movement drills before requesting survival gear.', createdAt: iso,
    }],
    calendarHistory: [{
      id: 'cal-day-1', day: 1, dateIso: iso.slice(0, 10), event: 'Arrival at Training Yard',
      summary: 'Inducted as Recruit with ₹0 cash. Basic movement drills active.',
    }],
    lastPose: { position: { x: 0, y: 0, z: 5.5 }, yaw: 0, stance: 'stand' },
    buttonLayouts: createDefaultButtonLayouts(),
    phoneState: createDefaultPhoneState(),
  };
}
