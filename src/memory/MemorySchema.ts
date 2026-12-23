import type { PlayerStance } from '../player/PlayerController';

export const SCHEMA_VERSION = 1;
export const FIELD_MOVEMENT_ID = 'field_movement';
export const YARD_HALF_EXTENT = 49;
export const MAX_INTEL_NOTES = 100;
export const MAX_CALENDAR_ENTRIES = 365;

export type ClearanceRank = 'Recruit' | 'Operative' | 'Senior Agent' | 'Handler' | 'Director';
export type MovementStepId = 'walk' | 'sprint' | 'crouch' | 'prone' | 'jump' | 'aim';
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
  hunger: number;
  thirst: number;
  stamina: number;
  energy: number;
}

export interface SkillSubStep {
  id: MovementStepId;
  label: string;
  completed: boolean;
  practiceSeconds: number;
  reps: number;
  mastery: number;
}

export interface LearnedSkill {
  id: string;
  label: string;
  mastery: number;
  subSteps: Record<string, SkillSubStep>;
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

export interface CharacterMemory {
  schemaVersion: number;
  profile: AgentProfile;
  money: number;
  survival: SurvivalStats;
  skills: Record<string, LearnedSkill>;
  intelNotes: IntelNote[];
  calendarHistory: CalendarEntry[];
  lastPose: SavedPose;
}

export const MOVEMENT_STEP_DEFS: ReadonlyArray<{ id: MovementStepId; label: string }> = [
  { id: 'walk', label: 'Walk' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'crouch', label: 'Crouch' },
  { id: 'prone', label: 'Prone' },
  { id: 'jump', label: 'Jump' },
  { id: 'aim', label: 'Aim' },
];

export function createDefaultMemory(now: Date = new Date()): CharacterMemory {
  const iso = now.toISOString();
  const subSteps: Record<string, SkillSubStep> = {};
  for (let i = 0; i < MOVEMENT_STEP_DEFS.length; i += 1) {
    const def = MOVEMENT_STEP_DEFS[i];
    subSteps[def.id] = {
      id: def.id,
      label: def.label,
      completed: false,
      practiceSeconds: 0,
      reps: 0,
      mastery: 0,
    };
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      codename: 'Agent Zero',
      clearanceRank: 'Recruit',
      createdAt: iso,
      lastSavedAt: iso,
    },
    money: 0,
    survival: { hunger: 100, thirst: 100, stamina: 100, energy: 100 },
    skills: {
      [FIELD_MOVEMENT_ID]: {
        id: FIELD_MOVEMENT_ID,
        label: 'Field Movement',
        mastery: 0,
        subSteps,
      },
    },
    intelNotes: [
      {
        id: 'note-orientation-1',
        title: 'Academy Orientation',
        category: 'Briefing',
        npcName: 'Instructor Rao',
        content: 'Report to the training yard. Complete all six Field Movement drills before requesting survival gear.',
        createdAt: iso,
      },
    ],
    calendarHistory: [
      {
        id: 'cal-day-1',
        day: 1,
        dateIso: iso.slice(0, 10),
        event: 'Arrival at Training Yard',
        summary: 'Inducted as Recruit with ₹0 cash. Basic movement drills active.',
      },
    ],
    lastPose: {
      position: { x: 0, y: 0, z: 5.5 },
      yaw: 0,
      stance: 'stand',
    },
  };
}
