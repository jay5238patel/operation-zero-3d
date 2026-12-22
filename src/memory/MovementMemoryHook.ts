import type { PlayerStance, PlayerState } from '../player/PlayerController';
import {
  FIELD_MOVEMENT_ID,
  MOVEMENT_STEP_DEFS,
  YARD_HALF_EXTENT,
  type MovementStepId,
  type SavedPose,
  type SkillSubStep,
} from './MemorySchema';
import type { MemoryStore } from './MemoryStore';

interface StepThresholds {
  readonly targetSeconds: number;
  readonly targetReps: number;
  readonly completeSeconds: number;
  readonly completeReps: number;
}

const STEP_THRESHOLDS: Record<MovementStepId, StepThresholds> = {
  walk: { targetSeconds: 4.0, targetReps: 2, completeSeconds: 1.5, completeReps: 2 },
  sprint: { targetSeconds: 3.0, targetReps: 2, completeSeconds: 1.2, completeReps: 2 },
  crouch: { targetSeconds: 2.5, targetReps: 2, completeSeconds: 1.0, completeReps: 2 },
  prone: { targetSeconds: 2.0, targetReps: 2, completeSeconds: 0.8, completeReps: 2 },
  jump: { targetSeconds: 0.6, targetReps: 3, completeSeconds: 0.0, completeReps: 1 },
  aim: { targetSeconds: 2.5, targetReps: 2, completeSeconds: 0.8, completeReps: 2 },
};

const NOTIFY_INTERVAL_SEC = 0.45;
const POSE_INTERVAL_SEC = 1.0;
const POSE_DIST_SQ_THRESHOLD = 0.01;
const POSE_YAW_THRESHOLD = 0.15;

export interface PoseRestoreFlags {
  crouchPressed: boolean;
  pronePressed: boolean;
}

/** Zero-allocation bridge tracking Piece #2 movement drills and player pose in MemoryStore. */
export class MovementMemoryHook {
  private readonly store: MemoryStore;
  private initialized = false;
  private prevGrounded = true;
  private prevAiming = false;
  private prevWalking = false;
  private prevSprinting = false;
  private prevStance: PlayerStance = 'stand';
  private lastSavedX = 0;
  private lastSavedZ = 5.5;
  private lastSavedYaw = 0;
  private lastSavedStance: PlayerStance = 'stand';
  private notifyElapsed = 0;
  private poseElapsed = 0;
  private progressDirty = false;
  private poseDirty = false;
  private userActedBeforeRestore = false;
  private restoredStanceHold: PlayerStance | null = null;

  constructor(store: MemoryStore) {
    this.store = store;
  }

  public get hasUserActed(): boolean {
    return this.userActedBeforeRestore;
  }

  public syncBaseline(state: PlayerState): void {
    this.initialized = true;
    this.restoredStanceHold = null;
    this.prevGrounded = state.grounded;
    this.prevAiming = state.aiming;
    this.prevStance = state.stance;
    this.prevWalking = state.moving && state.stance === 'stand' && !state.sprinting && state.grounded;
    this.prevSprinting = state.moving && state.sprinting && state.grounded;
    this.lastSavedX = state.position.x;
    this.lastSavedZ = state.position.z;
    this.lastSavedYaw = state.yaw;
    this.lastSavedStance = state.stance;
    this.poseDirty = false;
  }

  public restoreSavedPose(
    state: PlayerState,
    pose: SavedPose,
    setCameraYaw?: (yaw: number) => void,
  ): PoseRestoreFlags {
    const x = Number.isFinite(pose.position.x) ? Math.min(Math.max(pose.position.x, -YARD_HALF_EXTENT), YARD_HALF_EXTENT) : 0;
    const z = Number.isFinite(pose.position.z) ? Math.min(Math.max(pose.position.z, -YARD_HALF_EXTENT), YARD_HALF_EXTENT) : 5.5;
    const yaw = Number.isFinite(pose.yaw) ? pose.yaw : 0;

    state.position.set(x, 0, z);
    if (setCameraYaw) setCameraYaw(yaw);
    this.lastSavedX = x;
    this.lastSavedZ = z;
    this.lastSavedYaw = yaw;
    this.lastSavedStance = pose.stance;
    this.prevStance = pose.stance;
    this.prevGrounded = true;
    this.poseDirty = false;
    this.restoredStanceHold = pose.stance !== 'stand' ? pose.stance : null;

    return {
      crouchPressed: state.stance === 'stand' && pose.stance === 'crouch',
      pronePressed: state.stance === 'stand' && pose.stance === 'prone',
    };
  }

  public update(deltaSeconds: number, state: PlayerState): void {
    if (!this.initialized) {
      this.syncBaseline(state);
      return;
    }

    const dt = deltaSeconds > 0 ? Math.min(deltaSeconds, 0.05) : 0;
    const skill = this.store.data.skills[FIELD_MOVEMENT_ID];
    if (!skill) return;

    const isAirborne = !state.grounded;
    const isAiming = state.aiming;
    if (
      this.restoredStanceHold !== null &&
      (state.stance !== this.restoredStanceHold || state.moving || isAirborne || isAiming)
    ) {
      this.restoredStanceHold = null;
    }

    const isWalking = state.moving && state.stance === 'stand' && !state.sprinting && state.grounded;
    const isSprinting = state.moving && state.sprinting && state.grounded;
    const isCrouching = state.stance === 'crouch' && this.restoredStanceHold !== 'crouch';
    const isProne = state.stance === 'prone' && this.restoredStanceHold !== 'prone';

    if (isWalking || isSprinting || isCrouching || isProne || isAirborne || isAiming) {
      this.userActedBeforeRestore = true;
    }

    let discrete = false;
    let timed = false;

    if (isWalking) {
      if (!this.prevWalking) discrete = this.recordRep(skill.subSteps.walk) || discrete;
      timed = this.recordTime(skill.subSteps.walk, dt) || timed;
    }
    if (isSprinting) {
      if (!this.prevSprinting) discrete = this.recordRep(skill.subSteps.sprint) || discrete;
      timed = this.recordTime(skill.subSteps.sprint, dt) || timed;
    }
    if (isCrouching) {
      if (this.prevStance !== 'crouch') discrete = this.recordRep(skill.subSteps.crouch) || discrete;
      timed = this.recordTime(skill.subSteps.crouch, dt) || timed;
    }
    if (isProne) {
      if (this.prevStance !== 'prone') discrete = this.recordRep(skill.subSteps.prone) || discrete;
      timed = this.recordTime(skill.subSteps.prone, dt) || timed;
    }
    if (this.prevGrounded && isAirborne) discrete = this.recordRep(skill.subSteps.jump) || discrete;
    if (isAirborne) timed = this.recordTime(skill.subSteps.jump, dt) || timed;
    if (isAiming) {
      if (!this.prevAiming) discrete = this.recordRep(skill.subSteps.aim) || discrete;
      timed = this.recordTime(skill.subSteps.aim, dt) || timed;
    }

    this.prevWalking = isWalking;
    this.prevSprinting = isSprinting;
    this.prevStance = state.stance;
    this.prevGrounded = state.grounded;
    this.prevAiming = isAiming;

    if (discrete || timed) {
      let total = 0;
      for (let i = 0; i < MOVEMENT_STEP_DEFS.length; i += 1) {
        const s = skill.subSteps[MOVEMENT_STEP_DEFS[i].id];
        if (s) total += s.mastery;
      }
      skill.mastery = Math.round(total / MOVEMENT_STEP_DEFS.length);
      this.progressDirty = true;
      this.store.markDirty(false);
    }

    this.trackPose(dt, state);

    this.notifyElapsed += dt;
    if (discrete || (this.progressDirty && this.notifyElapsed >= NOTIFY_INTERVAL_SEC)) {
      this.notifyElapsed = 0;
      this.progressDirty = false;
      this.store.emit();
    }
  }

  private recordRep(step: SkillSubStep | undefined): boolean {
    if (!step) return false;
    step.reps += 1;
    this.updateStepMastery(step);
    return true;
  }

  private recordTime(step: SkillSubStep | undefined, dt: number): boolean {
    if (!step || dt <= 0) return false;
    step.practiceSeconds += dt;
    this.updateStepMastery(step);
    return true;
  }

  private updateStepMastery(step: SkillSubStep): void {
    const cfg = STEP_THRESHOLDS[step.id];
    const timeRatio = cfg.targetSeconds > 0 ? Math.min(1, step.practiceSeconds / cfg.targetSeconds) : 1;
    const repRatio = cfg.targetReps > 0 ? Math.min(1, step.reps / cfg.targetReps) : 1;
    const weighted = step.id === 'jump' ? repRatio * 100 : timeRatio * 65 + repRatio * 35;

    step.mastery = Math.min(100, Math.round(weighted));
    const metSec = cfg.completeSeconds > 0 && step.practiceSeconds >= cfg.completeSeconds;
    const metRep = cfg.completeReps > 0 && step.reps >= cfg.completeReps;
    if (metSec || metRep) step.completed = true;
  }

  private trackPose(dt: number, state: PlayerState): void {
    const dx = state.position.x - this.lastSavedX;
    const dz = state.position.z - this.lastSavedZ;
    const distSq = dx * dx + dz * dz;
    const yawDiff = Math.abs(state.yaw - this.lastSavedYaw);
    const stanceChanged = state.stance !== this.lastSavedStance;

    if (stanceChanged || distSq > POSE_DIST_SQ_THRESHOLD || yawDiff > POSE_YAW_THRESHOLD) {
      this.poseDirty = true;
    }

    this.poseElapsed += dt;
    if (this.poseDirty && (stanceChanged || this.poseElapsed >= POSE_INTERVAL_SEC)) {
      this.poseElapsed = 0;
      this.poseDirty = false;
      this.lastSavedX = state.position.x;
      this.lastSavedZ = state.position.z;
      this.lastSavedYaw = state.yaw;
      this.lastSavedStance = state.stance;

      const pose = this.store.data.lastPose;
      pose.position.x = Math.round(state.position.x * 100) / 100;
      pose.position.y = 0;
      pose.position.z = Math.round(state.position.z * 100) / 100;
      pose.yaw = Math.round(state.yaw * 1000) / 1000;
      pose.stance = state.stance;
      this.store.markDirty(false);
    }
  }
}
