import {
  createDefaultDrivingSkill,
  DRIVING_SKILL_ID,
  DRIVING_STEP_DEFS,
  isSkillComplete,
  type DrivingStepId,
} from '../../memory/MemorySchema';
import type { MemoryStore } from '../../memory/MemoryStore';
import { BRAKE_ZONE, REVERSE_BAY, ROAD_CHECKPOINTS, type VehicleSnapshot } from '../../vehicles/VehicleTypes';

export type DrivingMode = 'guided' | 'exam';

export interface ActiveLessonState {
  readonly lessonId: DrivingStepId;
  readonly mode: DrivingMode;
  readonly title: string;
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly instruction: string;
  readonly needsCheckButton: boolean;
  readonly checkLabel: string;
  readonly collisions: number;
  readonly maxCollisions: number;
  readonly beacon: { x: number; z: number; color: number; label: string } | null;
}

/** Manages Driving School Lessons 1-3 (Guided & Exam), collision scoring, and MemoryStore persistence. */
export class DrivingSchool {
  private readonly store: MemoryStore;
  private readonly onBannerToast?: (text: string, warn: boolean) => void;

  private activeLesson: DrivingStepId | null = null;
  private activeMode: DrivingMode = 'guided';
  private stepIndex = 0;
  private elapsedSec = 0;
  private collisions = 0;
  private safetyChecked = false;
  private maxCollisions = 2;

  constructor(store: MemoryStore, onBannerToast?: (text: string, warn: boolean) => void) {
    this.store = store;
    this.onBannerToast = onBannerToast;
    this.ensureSkill();
  }

  public get isLessonActive(): boolean { return this.activeLesson !== null; }

  public getSkillMastery(): { overall: number; steps: Record<DrivingStepId, { mastery: number; reps: number }> } {
    const skill = this.ensureSkill();
    const steps: Record<DrivingStepId, { mastery: number; reps: number }> = {
      startup_procedure: { mastery: skill.subSteps.startup_procedure?.mastery ?? 0, reps: skill.subSteps.startup_procedure?.reps ?? 0 },
      road_control: { mastery: skill.subSteps.road_control?.mastery ?? 0, reps: skill.subSteps.road_control?.reps ?? 0 },
      reverse_parking: { mastery: skill.subSteps.reverse_parking?.mastery ?? 0, reps: skill.subSteps.reverse_parking?.reps ?? 0 },
    };
    return { overall: skill.mastery, steps };
  }

  public startLesson(lessonId: DrivingStepId, mode: DrivingMode): void {
    this.activeLesson = lessonId; this.activeMode = mode;
    this.stepIndex = 0; this.elapsedSec = 0; this.collisions = 0; this.safetyChecked = false;
    this.maxCollisions = mode === 'exam' ? 2 : 4;
    this.onBannerToast?.(`${mode === 'exam' ? 'EXAM' : 'GUIDED'}: ${this.getLessonTitle(lessonId)} started`, false);
  }

  public abortLesson(reason?: string): void {
    if (!this.activeLesson) return;
    this.activeLesson = null;
    if (reason) this.onBannerToast?.(reason, true);
  }

  public confirmSafetyCheck(): void {
    if (this.activeLesson === 'startup_procedure' && this.stepIndex === 1) {
      this.safetyChecked = true;
      this.onBannerToast?.('Belt & mirrors checked!', false);
    }
  }

  public recordImpact(speedKmh: number): void {
    if (!this.activeLesson || speedKmh < 10) return;
    this.collisions += 1;
    if (this.collisions >= this.maxCollisions) {
      this.abortLesson(`Too many heavy collisions (${this.collisions}/${this.maxCollisions}). Retry lesson.`);
    } else {
      this.onBannerToast?.(`Collision warning (${this.collisions}/${this.maxCollisions})`, true);
    }
  }

  public update(deltaSeconds: number, snap: Readonly<VehicleSnapshot>): ActiveLessonState | null {
    const lesson = this.activeLesson;
    if (!lesson) return null;
    this.elapsedSec += Math.min(Math.max(deltaSeconds, 0), 0.1);

    if (lesson === 'startup_procedure') {
      if (this.stepIndex === 0 && snap.activeId !== null) this.stepIndex = 1;
      if (this.stepIndex === 1 && this.safetyChecked) this.stepIndex = 2;
      if (this.stepIndex === 2 && snap.activeId !== null && snap.engineOn) this.stepIndex = 3;
      if (this.stepIndex === 3 && snap.activeId !== null && !snap.handbrake) this.stepIndex = 4;
      if (this.stepIndex === 4 && snap.activeId !== null && snap.engineOn && !snap.handbrake && snap.gear === 'D') {
        this.completeLesson('startup_procedure');
        return null;
      }
      return this.buildStartupState(snap);
    }

    if (lesson === 'road_control') {
      if (snap.activeId !== null) {
        if (this.stepIndex < ROAD_CHECKPOINTS.length) {
          const cp = ROAD_CHECKPOINTS[this.stepIndex];
          if (Math.hypot(snap.x - cp.x, snap.z - cp.z) <= 3.9) {
            this.stepIndex += 1;
            this.onBannerToast?.(
              this.stepIndex < ROAD_CHECKPOINTS.length
                ? `Checkpoint ${this.stepIndex}/${ROAD_CHECKPOINTS.length} cleared!`
                : 'All checkpoints cleared! Stop inside Brake Zone.',
              false,
            );
          }
        } else if (Math.hypot(snap.x - BRAKE_ZONE.x, snap.z - BRAKE_ZONE.z) <= BRAKE_ZONE.radius && snap.speedKmh <= 2) {
          this.completeLesson('road_control');
          return null;
        }
      }
      return this.buildRoadState();
    }

    if (snap.activeId !== null) {
      const inBay = snap.x >= REVERSE_BAY.minX && snap.x <= REVERSE_BAY.maxX && snap.z >= REVERSE_BAY.minZ && snap.z <= REVERSE_BAY.maxZ;
      if (this.stepIndex === 0 && snap.gear === 'R') this.stepIndex = 1;
      if (this.stepIndex === 1 && inBay && snap.gear === 'R' && snap.speedKmh <= 4) {
        this.stepIndex = 2; this.onBannerToast?.('Inside Bay! Shift to P.', false);
      }
      if (this.stepIndex === 2 && inBay && snap.gear === 'P') this.stepIndex = 3;
      if (this.stepIndex === 3 && inBay && snap.gear === 'P' && snap.handbrake) this.stepIndex = 4;
      if (this.stepIndex === 4 && inBay && snap.gear === 'P' && snap.handbrake && !snap.engineOn) {
        this.completeLesson('reverse_parking');
        return null;
      }
    }
    return this.buildReverseState();
  }

  private buildStartupState(snap: Readonly<VehicleSnapshot>): ActiveLessonState {
    const isBike = snap.activeKind === 'bike';
    const hints = [
      'Enter the Car or Motorbike in the yard',
      isBike ? 'Tap CHECK (Helmet & Mirrors)' : 'Tap BUCKLE (Belt & Mirrors)',
      'Tap ENG OFF to start the Engine',
      'Release the Handbrake (P icon)',
      'Shift gear to D (Drive)',
    ];
    return {
      lessonId: 'startup_procedure', mode: this.activeMode, title: 'L1 · Startup Procedure',
      stepIndex: this.stepIndex, totalSteps: 5,
      instruction: this.activeMode === 'exam' && this.stepIndex !== 1 ? `Exam Step ${this.stepIndex + 1}/5 (unassisted)` : hints[this.stepIndex],
      needsCheckButton: this.stepIndex === 1 && snap.activeId !== null,
      checkLabel: isBike ? 'CHECK' : 'BUCKLE',
      collisions: this.collisions, maxCollisions: this.maxCollisions, beacon: null,
    };
  }

  private buildRoadState(): ActiveLessonState {
    const isBrake = this.stepIndex >= ROAD_CHECKPOINTS.length;
    const target = isBrake ? BRAKE_ZONE : ROAD_CHECKPOINTS[this.stepIndex];
    const hint = isBrake ? 'Stop cleanly inside Brake Zone (<2 km/h)' : `Drive through Checkpoint ${this.stepIndex + 1}/${ROAD_CHECKPOINTS.length}`;
    return {
      lessonId: 'road_control', mode: this.activeMode, title: 'L2 · Road Control',
      stepIndex: this.stepIndex, totalSteps: ROAD_CHECKPOINTS.length + 1,
      instruction: this.activeMode === 'exam' ? (isBrake ? 'Stop at target zone' : `Checkpoint ${this.stepIndex + 1}/4`) : hint,
      needsCheckButton: false, checkLabel: 'CHECK',
      collisions: this.collisions, maxCollisions: this.maxCollisions,
      beacon: { x: target.x, z: target.z, color: isBrake ? 0xef5350 : 0x38d39f, label: isBrake ? 'BRAKE ZONE' : `CP ${this.stepIndex + 1}` },
    };
  }

  private buildReverseState(): ActiveLessonState {
    const hints = [
      'Shift gear to R (Reverse)',
      'Reverse cleanly into the Amber Parking Bay',
      'Shift gear to P (Park)',
      'Engage the Handbrake',
      'Switch Engine OFF to finish',
    ];
    return {
      lessonId: 'reverse_parking', mode: this.activeMode, title: 'L3 · Reverse Parking',
      stepIndex: this.stepIndex, totalSteps: 5,
      instruction: this.activeMode === 'exam' ? `Exam Step ${this.stepIndex + 1}/5 (unassisted)` : hints[this.stepIndex],
      needsCheckButton: false, checkLabel: 'CHECK',
      collisions: this.collisions, maxCollisions: this.maxCollisions,
      beacon: { x: REVERSE_BAY.centerX, z: REVERSE_BAY.centerZ, color: 0xf5b942, label: 'PARK BAY' },
    };
  }

  private completeLesson(id: DrivingStepId): void {
    const skill = this.ensureSkill();
    const step = skill.subSteps[id];
    const gained = this.activeMode === 'exam' ? 100 : 60;
    step.mastery = Math.max(step.mastery, gained);
    step.completed = isSkillComplete(step.mastery);
    step.reps += 1;
    step.practiceSeconds = Math.round((step.practiceSeconds + this.elapsedSec) * 100) / 100;

    let total = 0;
    for (let i = 0; i < DRIVING_STEP_DEFS.length; i += 1) {
      total += skill.subSteps[DRIVING_STEP_DEFS[i].id]?.mastery ?? 0;
    }
    skill.mastery = Math.round(total / DRIVING_STEP_DEFS.length);
    const label = this.activeMode === 'exam' ? '100% DONE!' : '60% Guided Passed — Try Exam for DONE';
    this.onBannerToast?.(`${this.getLessonTitle(id)}: ${label}`, false);
    this.activeLesson = null;
    this.store.markDirty(true);
    void this.store.saveNow();
  }

  private getLessonTitle(id: DrivingStepId): string {
    return DRIVING_STEP_DEFS.find((d) => d.id === id)?.label ?? id;
  }

  private ensureSkill() {
    if (!this.store.data.skills[DRIVING_SKILL_ID]) {
      this.store.data.skills[DRIVING_SKILL_ID] = createDefaultDrivingSkill();
    }
    return this.store.data.skills[DRIVING_SKILL_ID]!;
  }
}
