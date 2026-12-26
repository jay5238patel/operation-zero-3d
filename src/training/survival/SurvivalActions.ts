import {
  createDefaultSurvivalSkill,
  isSkillComplete,
  SURVIVAL_SKILL_ID,
  SURVIVAL_STEP_DEFS,
  type CharacterMemory,
  type LearnedSkill,
  type SkillSubStep,
  type SurvivalStepId,
} from '../../memory/MemorySchema';

export type RationItemId = 'water' | 'meal';

export interface RationItemDef {
  readonly id: RationItemId;
  readonly label: string;
  readonly price: number;
  readonly description: string;
}

export const RATION_ITEMS: ReadonlyArray<RationItemDef> = [
  { id: 'water', label: 'Clean Water', price: 20, description: '+45 Thirst · eases mild dehydration' },
  { id: 'meal', label: 'Dal-Roti Meal', price: 40, description: '+50 Hunger · +15 Energy' },
];

export const ODD_JOB_PAY = 50;
export const ILLNESS_DURATION_SEC = 25;

export function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function ensureSurvivalSkill(memory: CharacterMemory): LearnedSkill<SurvivalStepId> {
  if (!memory.skills[SURVIVAL_SKILL_ID]) {
    memory.skills[SURVIVAL_SKILL_ID] = createDefaultSurvivalSkill();
  }
  return memory.skills[SURVIVAL_SKILL_ID];
}

function getOrCreateStep(memory: CharacterMemory, stepId: SurvivalStepId): SkillSubStep<SurvivalStepId> {
  const skill = ensureSurvivalSkill(memory);
  if (!skill.subSteps[stepId]) {
    const def = SURVIVAL_STEP_DEFS.find((d) => d.id === stepId)!;
    skill.subSteps[stepId] = {
      id: def.id,
      label: def.label,
      completed: false,
      practiceSeconds: 0,
      reps: 0,
      mastery: 0,
    };
  }
  return skill.subSteps[stepId];
}

export function recomputeSurvivalMastery(memory: CharacterMemory): void {
  const skill = ensureSurvivalSkill(memory);
  let total = 0;
  for (let i = 0; i < SURVIVAL_STEP_DEFS.length; i += 1) {
    total += skill.subSteps[SURVIVAL_STEP_DEFS[i].id]?.mastery ?? 0;
  }
  skill.mastery = Math.round(total / SURVIVAL_STEP_DEFS.length);
}

export function applyUntreatedWater(memory: CharacterMemory): string {
  const s = memory.survival;
  if (typeof s.hp !== 'number' || !Number.isFinite(s.hp)) s.hp = 100;
  s.hp = clampPct(s.hp - 18);
  s.thirst = clampPct(s.thirst + 10);
  s.stamina = clampPct(s.stamina - 12);
  return 'Illness! Untreated water (-18 HP) drains HP, thirst & stamina for 25s.';
}

export function applyWaterPurification(memory: CharacterMemory, mode: 'guided' | 'exam'): string {
  const s = memory.survival;
  const step = getOrCreateStep(memory, 'water_purification');
  step.reps += 1;
  step.practiceSeconds = Math.round((step.practiceSeconds + (mode === 'exam' ? 20 : 15)) * 10) / 10;

  if (mode === 'guided') {
    s.thirst = clampPct(s.thirst + 35);
    step.mastery = Math.max(step.mastery, 50);
  } else {
    s.thirst = clampPct(s.thirst + 45);
    step.mastery = 100;
  }
  step.completed = isSkillComplete(step.mastery);
  recomputeSurvivalMastery(memory);

  return mode === 'guided'
    ? 'Guided Purification done (+35 Thirst). Try Unassisted Exam for 100%!'
    : 'Unassisted Exam PASSED (+45 Thirst, illness cleared)!';
}

export function applyCrateDelivery(memory: CharacterMemory): string {
  memory.money += ODD_JOB_PAY;
  const s = memory.survival;
  s.stamina = clampPct(s.stamina - 10);
  s.hunger = clampPct(s.hunger - 4);
  s.thirst = clampPct(s.thirst - 5);
  s.energy = clampPct(s.energy - 4);

  const step = getOrCreateStep(memory, 'odd_job_income');
  step.reps += 1;
  step.practiceSeconds = Math.round((step.practiceSeconds + 12) * 10) / 10;
  step.mastery = Math.min(100, step.mastery + 50);
  step.completed = isSkillComplete(step.mastery);
  recomputeSurvivalMastery(memory);

  return `Delivered! Earned +₹${ODD_JOB_PAY} (Funds: ₹${memory.money}).`;
}

export function applyRationPurchase(
  memory: CharacterMemory,
  itemId: RationItemId,
): { ok: boolean; message: string; illnessReduction: number } {
  const item = RATION_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, message: 'Unknown ration item.', illnessReduction: 0 };
  if (memory.money < item.price) {
    return { ok: false, message: `Need ₹${item.price} — earn cash at the Odd-Job Yard.`, illnessReduction: 0 };
  }

  memory.money -= item.price;
  const s = memory.survival;
  let illnessReduction = 0;
  if (itemId === 'water') {
    s.thirst = clampPct(s.thirst + 45);
    illnessReduction = 10;
  } else {
    s.hunger = clampPct(s.hunger + 50);
    s.energy = clampPct(s.energy + 15);
  }

  const step = getOrCreateStep(memory, 'ration_management');
  step.reps += 1;
  step.practiceSeconds = Math.round((step.practiceSeconds + 8) * 10) / 10;
  step.mastery = Math.min(100, step.mastery + 50);
  step.completed = isSkillComplete(step.mastery);
  recomputeSurvivalMastery(memory);

  return { ok: true, message: `Bought ${item.label} (-₹${item.price}).`, illnessReduction };
}

export function applyShelterRest(memory: CharacterMemory): string {
  const s = memory.survival;
  if (typeof s.hp !== 'number' || !Number.isFinite(s.hp)) s.hp = 100;
  s.hp = clampPct(s.hp + 15);
  s.energy = 100;
  s.stamina = 100;
  s.hunger = clampPct(s.hunger - 4);
  s.thirst = clampPct(s.thirst - 5);

  const step = getOrCreateStep(memory, 'safe_shelter');
  step.reps += 1;
  step.practiceSeconds = Math.round((step.practiceSeconds + 15) * 10) / 10;
  step.mastery = Math.min(100, step.mastery + 50);
  step.completed = isSkillComplete(step.mastery);
  recomputeSurvivalMastery(memory);

  return 'Rested safely. Energy & Stamina 100%, +15 HP (-4 Hunger, -5 Thirst).';
}
