import {
  AVIATION_SKILL_ID,
  AVIATION_STEP_DEFS,
  createDefaultAviationSkill,
  isSkillComplete,
  type AviationStepId,
} from '../../memory/MemorySchema';
import type { MemoryStore } from '../../memory/MemoryStore';
import type { PlaneController } from '../../vehicles/PlaneController';
import type { PlaneSnapshot } from '../../vehicles/PlanePhysics';
import type { FlyingSchoolRings } from './FlyingSchoolRings';

export type FlyingMode = 'guided' | 'exam';

export interface ActiveFlightLesson {
  readonly lessonId: AviationStepId;
  readonly mode: FlyingMode;
  readonly title: string;
  readonly instruction: string;
  readonly stepIndex: number;
  readonly totalSteps: number;
}

/** Manages Piece #8 Flying School Lessons 1–3 (Guided 50% / Unassisted Exam 100%) and MemoryStore persistence. */
export class FlyingSchool {
  private readonly store: MemoryStore;
  private readonly plane: PlaneController;
  private readonly rings: FlyingSchoolRings;
  private readonly onToast: (msg: string, warn?: boolean) => void;
  private readonly onOpenCockpit: (guided: boolean) => void;

  private activeLesson: AviationStepId | null = null;
  private activeMode: FlyingMode = 'guided';
  private stepIndex = 0;
  private elapsedSec = 0;
  private gearRetractedAirborne = false;
  private touchedDownRunway = false;

  constructor(
    store: MemoryStore,
    plane: PlaneController,
    rings: FlyingSchoolRings,
    onToast: (msg: string, warn?: boolean) => void,
    onOpenCockpit: (guided: boolean) => void,
  ) {
    this.store = store;
    this.plane = plane;
    this.rings = rings;
    this.onToast = onToast;
    this.onOpenCockpit = onOpenCockpit;
    this.ensureSkill();
  }

  public get isLessonActive(): boolean { return this.activeLesson !== null; }
  public get currentMode(): FlyingMode { return this.activeMode; }

  public getSkillMastery(): { overall: number; steps: Record<AviationStepId, { mastery: number; reps: number }> } {
    const skill = this.ensureSkill();
    return {
      overall: skill.mastery,
      steps: {
        preflight_startup: { mastery: skill.subSteps.preflight_startup?.mastery ?? 0, reps: skill.subSteps.preflight_startup?.reps ?? 0 },
        takeoff_waypoints: { mastery: skill.subSteps.takeoff_waypoints?.mastery ?? 0, reps: skill.subSteps.takeoff_waypoints?.reps ?? 0 },
        approach_landing: { mastery: skill.subSteps.approach_landing?.mastery ?? 0, reps: skill.subSteps.approach_landing?.reps ?? 0 },
      },
    };
  }

  public startLesson(id: AviationStepId, mode: FlyingMode, ensureBoarded: () => void): void {
    this.activeLesson = id;
    this.activeMode = mode;
    this.stepIndex = 0;
    this.elapsedSec = 0;
    this.gearRetractedAirborne = false;
    this.touchedDownRunway = false;
    this.rings.stop();
    ensureBoarded();

    if (id === 'preflight_startup') {
      this.plane.resetToApron(true);
      this.onOpenCockpit(mode === 'guided');
    } else if (id === 'takeoff_waypoints') {
      this.plane.resetToRunway09(true);
      this.rings.start();
      this.onToast('Runway 09 ready · Tap MAX throttle & rotate at 40 KTS', false);
    } else {
      // Approach setup cleanly west of runway 09 heading East toward centerline!
      this.plane.resetToRunway09(true);
      const s = this.plane.state;
      s.x = -215; s.y = 32; s.z = 105; s.yaw = -Math.PI * 0.5;
      s.pitch = -0.05; s.roll = 0; s.speedMs = 29; s.airborne = true;
      s.gearDown = false; s.flapsDeg = 0; s.throttle = 0.45; s.rpm = 1560;
      this.onToast('Final approach to Runway 09 · Deploy Gear & Flaps 30°', false);
    }
  }

  public handleChecklistCompleted(errors: number): void {
    if (this.activeLesson !== 'preflight_startup') return;
    if (this.activeMode === 'exam' && errors > 0) {
      this.onToast(`Checklist finished with ${errors} error(s). Retry Exam cleanly for 100%!`, true);
      this.activeLesson = null;
      return;
    }
    this.completeLesson('preflight_startup');
  }

  public abortLesson(reason?: string): void {
    if (!this.activeLesson) return;
    this.activeLesson = null;
    this.rings.stop();
    if (reason) this.onToast(reason, true);
  }

  public update(dt: number, snap: Readonly<PlaneSnapshot>): ActiveFlightLesson | null {
    const lesson = this.activeLesson;
    if (!lesson) return null;
    this.elapsedSec += dt;

    if (lesson === 'preflight_startup') {
      return {
        lessonId: lesson, mode: this.activeMode, title: 'L1 · Pre-Flight',
        stepIndex: snap.checklistComplete ? 7 : 0, totalSteps: 7,
        instruction: this.activeMode === 'exam'
          ? 'Execute 7-step Cockpit Checklist (no hints)'
          : 'Open COCKPIT & complete highlighted startup sequence',
      };
    }

    if (lesson === 'takeoff_waypoints') {
      if (snap.airborne && snap.altitudeFt >= 50 && !snap.gearDown) this.gearRetractedAirborne = true;
      const ringRes = this.rings.update(dt, snap.x, snap.y, snap.z);
      if (ringRes.passedIdx !== null) {
        this.stepIndex = ringRes.passedIdx + 1;
        this.onToast(`Sky Ring ${this.stepIndex}/4 cleared!`, false);
      }
      if (ringRes.allDone) {
        this.rings.stop();
        this.completeLesson('takeoff_waypoints');
        return null;
      }
      const hint = !snap.airborne
        ? 'MAX throttle -> pull stick down at 40 KTS'
        : !this.gearRetractedAirborne
          ? 'Climb past 50 ft & retract Landing Gear (G)'
          : `Fly through Sky Ring ${this.stepIndex + 1}/4`;
      return {
        lessonId: lesson, mode: this.activeMode, title: 'L2 · Takeoff & Rings',
        stepIndex: this.stepIndex, totalSteps: 4,
        instruction: this.activeMode === 'exam' ? `Ring ${this.stepIndex + 1}/4 (unassisted)` : hint,
      };
    }

    // Lesson 3: Approach & Runway Landing
    if (!snap.airborne && snap.onRunway) this.touchedDownRunway = true;
    if (this.touchedDownRunway && snap.groundSpeedKmh <= 1.2 && !snap.ignitionRunning) {
      this.completeLesson('approach_landing');
      return null;
    }
    const hint = !snap.gearDown
      ? 'Deploy Landing Gear DOWN (G)'
      : snap.flapsDeg < 30
        ? 'Set Landing Flaps to 30° (V)'
        : !this.touchedDownRunway
          ? 'Cut throttle & touch down gently on Runway 09'
          : snap.groundSpeedKmh > 1.2
            ? 'Brake to 0 km/h on Runway (Space / Pitch back)'
            : 'Stop & Exit aircraft to shut down engine';
    return {
      lessonId: lesson, mode: this.activeMode, title: 'L3 · Approach & Landing',
      stepIndex: this.touchedDownRunway ? 2 : snap.gearDown && snap.flapsDeg >= 30 ? 1 : 0, totalSteps: 3,
      instruction: this.activeMode === 'exam' ? 'Land, stop on runway & shut down engine' : hint,
    };
  }

  private completeLesson(id: AviationStepId): void {
    const skill = this.ensureSkill();
    const step = skill.subSteps[id];
    const gained = this.activeMode === 'exam' ? 100 : 50;
    step.mastery = Math.max(step.mastery, gained);
    step.completed = isSkillComplete(step.mastery);
    step.reps += 1;
    step.practiceSeconds = Math.round((step.practiceSeconds + this.elapsedSec) * 100) / 100;

    let total = 0;
    for (let i = 0; i < AVIATION_STEP_DEFS.length; i += 1) total += skill.subSteps[AVIATION_STEP_DEFS[i].id]?.mastery ?? 0;
    skill.mastery = Math.round(total / AVIATION_STEP_DEFS.length);

    const title = AVIATION_STEP_DEFS.find((d) => d.id === id)?.label ?? id;
    const badge = this.activeMode === 'exam' ? '100% DONE!' : '50% Guided Passed — Try Exam for DONE';
    this.onToast(`${title}: ${badge}`, false);
    this.activeLesson = null;
    this.store.markDirty(true);
    void this.store.saveNow();
  }

  private ensureSkill() {
    if (!this.store.data.skills[AVIATION_SKILL_ID]) this.store.data.skills[AVIATION_SKILL_ID] = createDefaultAviationSkill();
    return this.store.data.skills[AVIATION_SKILL_ID]!;
  }
}
