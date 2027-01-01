import type { PlayerStance } from '../player/PlayerController';
import { sanitizeButtonLayouts } from '../ui/ButtonLayoutDefaults';
import { SAVED_WORLD_BOUNDS } from '../world/AirstripData';
import {
  AVIATION_SKILL_ID,
  AVIATION_STEP_DEFS,
  createDefaultAviationSkill,
  createDefaultDrivingSkill,
  createDefaultMemory,
  createDefaultPhoneSkill,
  createDefaultPhoneState,
  DRIVING_SKILL_ID,
  DRIVING_STEP_DEFS,
  FIELD_MOVEMENT_ID,
  isSkillComplete,
  MAX_CALENDAR_ENTRIES,
  MAX_INTEL_NOTES,
  MOVEMENT_STEP_DEFS,
  PHONE_SKILL_ID,
  PHONE_STEP_DEFS,
  SCHEMA_VERSION,
  SURVIVAL_SKILL_ID,
  SURVIVAL_STEP_DEFS,
  type CalendarEntry,
  type CharacterMemory,
  type ClearanceRank,
  type IntelNote,
  type LearnedSkill,
  type NoteCategory,
  type SavedPhoneState,
} from './MemorySchema';

const VALID_RANKS = new Set<string>(['Recruit', 'Operative', 'Senior Agent', 'Handler', 'Director']);
const VALID_STANCES = new Set<string>(['stand', 'crouch', 'prone']);
const VALID_CATEGORIES = new Set<string>(['Briefing', 'NPC', 'Location', 'Field', 'Intel']);

/** Strict runtime validator and migrator for persisted or imported character saves. */
export function validateAndMigrateMemory(raw: unknown): CharacterMemory | null {
  if (!isRecord(raw)) return null;
  const ver = raw.schemaVersion;
  if (typeof ver !== 'number' || !Number.isInteger(ver) || ver < 1 || ver > SCHEMA_VERSION) {
    return null;
  }
  const hasSection =
    isRecord(raw.profile) || isRecord(raw.skills) || isRecord(raw.survival) || isRecord(raw.lastPose);
  if (!hasSection) return null;

  const base = createDefaultMemory();
  const profileRaw = isRecord(raw.profile) ? raw.profile : {};
  const rankRaw = typeof profileRaw.clearanceRank === 'string' ? profileRaw.clearanceRank : '';

  base.profile = {
    codename: readString(profileRaw.codename, base.profile.codename, 40),
    clearanceRank: (VALID_RANKS.has(rankRaw) ? rankRaw : 'Recruit') as ClearanceRank,
    createdAt: readIso(profileRaw.createdAt, base.profile.createdAt),
    lastSavedAt: readIso(profileRaw.lastSavedAt, base.profile.lastSavedAt),
  };

  base.money = clampNumber(raw.money, 0, 1_000_000_000, 0);

  if (isRecord(raw.survival)) {
    base.survival = {
      hp: clampNumber(raw.survival.hp, 0, 100, 100),
      hunger: clampNumber(raw.survival.hunger, 0, 100, 100),
      thirst: clampNumber(raw.survival.thirst, 0, 100, 100),
      stamina: clampNumber(raw.survival.stamina, 0, 100, 100),
      energy: clampNumber(raw.survival.energy, 0, 100, 100),
    };
  }

  if (isRecord(raw.skills)) {
    validateSkill(raw.skills, FIELD_MOVEMENT_ID, MOVEMENT_STEP_DEFS, base.skills[FIELD_MOVEMENT_ID]);
    validateSkill(raw.skills, SURVIVAL_SKILL_ID, SURVIVAL_STEP_DEFS, base.skills[SURVIVAL_SKILL_ID]);
    const drivingTarget = base.skills[DRIVING_SKILL_ID] ?? (base.skills[DRIVING_SKILL_ID] = createDefaultDrivingSkill());
    validateSkill(raw.skills, DRIVING_SKILL_ID, DRIVING_STEP_DEFS, drivingTarget);
    const aviationTarget = base.skills[AVIATION_SKILL_ID] ?? (base.skills[AVIATION_SKILL_ID] = createDefaultAviationSkill());
    validateSkill(raw.skills, AVIATION_SKILL_ID, AVIATION_STEP_DEFS, aviationTarget);
    const phoneTarget = base.skills[PHONE_SKILL_ID] ?? (base.skills[PHONE_SKILL_ID] = createDefaultPhoneSkill());
    validateSkill(raw.skills, PHONE_SKILL_ID, PHONE_STEP_DEFS, phoneTarget);
  }

  if (Array.isArray(raw.intelNotes)) {
    const notes = sanitizeNotes(raw.intelNotes, base.profile.createdAt);
    if (notes.length > 0) base.intelNotes = notes;
  }

  if (Array.isArray(raw.calendarHistory)) {
    const entries = sanitizeCalendar(raw.calendarHistory, base.profile.createdAt.slice(0, 10));
    if (entries.length > 0) base.calendarHistory = entries;
  }

  if (isRecord(raw.lastPose)) {
    const pos = isRecord(raw.lastPose.position) ? raw.lastPose.position : {};
    const stance = typeof raw.lastPose.stance === 'string' && VALID_STANCES.has(raw.lastPose.stance)
      ? (raw.lastPose.stance as PlayerStance)
      : 'stand';
    base.lastPose = {
      position: {
        x: round2(clampNumber(pos.x, SAVED_WORLD_BOUNDS.minX, SAVED_WORLD_BOUNDS.maxX, 0)),
        y: 0,
        z: round2(clampNumber(pos.z, SAVED_WORLD_BOUNDS.minZ, SAVED_WORLD_BOUNDS.maxZ, 5.5)),
      },
      yaw: wrapAngle(clampNumber(raw.lastPose.yaw, -1000, 1000, 0)),
      stance,
    };
  }

  base.buttonLayouts = sanitizeButtonLayouts(raw.buttonLayouts);
  base.watchState = sanitizeWatchState(raw.watchState);
  base.phoneState = sanitizePhoneState(raw.phoneState);
  if (raw.graphicsQuality === 'smooth' || raw.graphicsQuality === 'balanced' || raw.graphicsQuality === 'sharp') {
    base.graphicsQuality = raw.graphicsQuality;
  }
  base.showFps = raw.showFps !== false;
  base.schemaVersion = SCHEMA_VERSION;
  return base;
}

const MAX_WATCH_OFFSET_MS = 14 * 24 * 60 * 60 * 1000;

function sanitizePhoneState(raw: unknown): SavedPhoneState {
  const def = createDefaultPhoneState();
  if (!isRecord(raw)) return def;
  return {
    batteryPct: round2(clampNumber(raw.batteryPct, 0, 100, def.batteryPct)),
    brightness: Math.round(clampNumber(raw.brightness, 15, 100, def.brightness)),
    powerSaver: typeof raw.powerSaver === 'boolean' ? raw.powerSaver : def.powerSaver,
    screenOn: typeof raw.screenOn === 'boolean' ? raw.screenOn : def.screenOn,
    gpsActive: typeof raw.gpsActive === 'boolean' ? raw.gpsActive : def.gpsActive,
    watchActive: typeof raw.watchActive === 'boolean' ? raw.watchActive : def.watchActive,
    cameraActive: typeof raw.cameraActive === 'boolean' ? raw.cameraActive : def.cameraActive,
    chargingPace: raw.chargingPace === 'real' ? 'real' : 'fast',
  };
}

function sanitizeWatchState(raw: unknown): { mode: 'REAL' | 'FAST'; offsetMs: number } {
  if (!isRecord(raw)) return { mode: 'REAL', offsetMs: 0 };
  const mode = raw.mode === 'FAST' ? 'FAST' : 'REAL';
  const offsetMs = Math.round(clampNumber(raw.offsetMs, -MAX_WATCH_OFFSET_MS, MAX_WATCH_OFFSET_MS, 0));
  return { mode, offsetMs };
}

function validateSkill<Id extends string>(
  rawSkills: Record<string, unknown>,
  skillId: string,
  defs: ReadonlyArray<{ id: Id; label: string }>,
  target: LearnedSkill<Id>,
): void {
  const rawSkill = rawSkills[skillId];
  if (!isRecord(rawSkill)) return;
  const rawSteps = isRecord(rawSkill.subSteps) ? rawSkill.subSteps : {};
  let masteryTotal = 0;

  for (let i = 0; i < defs.length; i += 1) {
    const def = defs[i];
    const rawStepCandidate = rawSteps[def.id];
    const stepRaw: Record<string, unknown> = isRecord(rawStepCandidate) ? rawStepCandidate : {};
    const mastery = Math.round(clampNumber(stepRaw.mastery, 0, 100, 0));
    target.subSteps[def.id] = {
      id: def.id,
      label: def.label,
      completed: isSkillComplete(mastery),
      practiceSeconds: round2(clampNumber(stepRaw.practiceSeconds, 0, 100_000, 0)),
      reps: Math.floor(clampNumber(stepRaw.reps, 0, 100_000, 0)),
      mastery,
    };
    masteryTotal += mastery;
  }
  target.mastery = Math.round(masteryTotal / defs.length);
}

function sanitizeNotes(rawNotes: unknown[], fallbackIso: string): IntelNote[] {
  const notes: IntelNote[] = [];
  for (let i = 0; i < rawNotes.length && notes.length < MAX_INTEL_NOTES; i += 1) {
    const item = rawNotes[i];
    if (!isRecord(item)) continue;
    const title = readString(item.title, '', 80);
    const content = readString(item.content, '', 600);
    if (!title || !content) continue;
    const cat = typeof item.category === 'string' && VALID_CATEGORIES.has(item.category)
      ? (item.category as NoteCategory)
      : 'Intel';
    const npc = readString(item.npcName, '', 50);
    notes.push({
      id: readString(item.id, `note-${i}-${Date.now()}`, 64),
      title,
      category: cat,
      content,
      createdAt: readIso(item.createdAt, fallbackIso),
      ...(npc ? { npcName: npc } : {}),
    });
  }
  return notes;
}

function sanitizeCalendar(rawEntries: unknown[], fallbackDate: string): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (let i = 0; i < rawEntries.length && entries.length < MAX_CALENDAR_ENTRIES; i += 1) {
    const item = rawEntries[i];
    if (!isRecord(item)) continue;
    const event = readString(item.event, '', 80);
    const summary = readString(item.summary, '', 280);
    if (!event || !summary) continue;
    entries.push({
      id: readString(item.id, `cal-${i}`, 64),
      day: Math.max(1, Math.floor(clampNumber(item.day, 1, 10_000, 1))),
      dateIso: readString(item.dateIso, fallbackDate, 20),
      event,
      summary,
    });
  }
  return entries;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function readString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function readIso(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : fallback;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function wrapAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let wrapped = ((rad % twoPi) + twoPi) % twoPi;
  if (wrapped > Math.PI) wrapped -= twoPi;
  return Math.round(wrapped * 1000) / 1000;
}
