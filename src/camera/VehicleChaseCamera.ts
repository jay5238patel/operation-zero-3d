import * as THREE from 'three';

const TWO_PI = Math.PI * 2;
const BASE_FOV = 60;
const MAX_SPEED_FOV_ADD = 14;
const ENTRY_PITCH = 0.19;
const REVERSE_PITCH = 0.29;
const MIN_CHASE_PITCH = -0.15;
const MAX_CHASE_PITCH = 0.88;
const RECENTER_DELAY_SEC = 1.2;
const MAX_ACCEL_PULLBACK = 1.25;
const MAX_SPEED_PULLBACK = 0.85;
const REVERSE_PULLBACK = 1.5;
const MAX_LATERAL_SWAY = 0.55;
const LOOK_SENS_X = 0.0052;
const LOOK_SENS_Y = 0.0042;

export interface VehicleChaseState {
  readonly active: boolean;
  readonly distance: number;
  readonly pivotY: number;
  readonly yaw: number;
  readonly speed: number;
  readonly maxSpeed: number;
  readonly gear: 'P' | 'R' | 'N' | 'D';
  readonly steerAngle: number;
}

export interface VehicleChaseOutput {
  yaw: number;
  pitch: number;
  distance: number;
  pivotY: number;
  fov: number;
  lateralSway: number;
  lookTargetYOffset: number;
  lookAhead: number;
}

function wrapAngle(rad: number): number {
  let a = rad % TWO_PI;
  if (a > Math.PI) a -= TWO_PI;
  if (a < -Math.PI) a += TWO_PI;
  return a;
}

/** BGMI / Asphalt 8 style action chase camera state with auto-align, dynamic FOV, sway, and manual-orbit recenter. */
export class VehicleChaseCamera {
  public active = false;
  private chaseYaw = 0;
  private chasePitch = ENTRY_PITCH;
  private manualOffsetYaw = 0;
  private manualOffsetPitch = 0;
  private recenterTimer = 0;
  private lookHeld = false;
  private prevSpeed = 0;
  private accelPullback = 0;
  private lateralSway = 0;
  private extraDistance = 0;
  private extraPivotY = 0;
  private snapPending = false;

  public readonly output: VehicleChaseOutput = {
    yaw: 0,
    pitch: ENTRY_PITCH,
    distance: 7.4,
    pivotY: 1.95,
    fov: BASE_FOV,
    lateralSway: 0,
    lookTargetYOffset: -1.8,
    lookAhead: 16,
  };

  public enter(state: VehicleChaseState): void {
    this.active = true;
    this.chaseYaw = wrapAngle(state.yaw);
    this.chasePitch = ENTRY_PITCH;
    this.manualOffsetYaw = 0;
    this.manualOffsetPitch = 0;
    this.recenterTimer = 0;
    this.prevSpeed = state.speed;
    this.accelPullback = 0;
    this.lateralSway = 0;
    this.extraDistance = 0;
    this.extraPivotY = 0;
    this.snapPending = true;
    this.writeOutput(state);
  }

  public exit(): void {
    this.active = false;
    this.manualOffsetYaw = 0;
    this.manualOffsetPitch = 0;
    this.recenterTimer = 0;
    this.accelPullback = 0;
    this.lateralSway = 0;
    this.extraDistance = 0;
    this.extraPivotY = 0;
    this.snapPending = false;
  }

  public consumeSnapPending(): boolean {
    if (!this.snapPending) return false;
    this.snapPending = false;
    return true;
  }

  public setLookHeld(held: boolean): void {
    this.lookHeld = held;
    if (held && this.active) {
      this.recenterTimer = RECENTER_DELAY_SEC;
    }
  }

  public addManualLook(dx: number, dy: number): void {
    if (!this.active) return;
    this.manualOffsetYaw = wrapAngle(this.manualOffsetYaw - dx * LOOK_SENS_X);
    this.manualOffsetPitch = THREE.MathUtils.clamp(
      this.manualOffsetPitch + dy * LOOK_SENS_Y,
      MIN_CHASE_PITCH - ENTRY_PITCH,
      MAX_CHASE_PITCH - ENTRY_PITCH,
    );
    this.recenterTimer = RECENTER_DELAY_SEC;
  }

  public step(dt: number, state: VehicleChaseState): VehicleChaseOutput {
    if (this.lookHeld) {
      this.recenterTimer = RECENTER_DELAY_SEC;
    } else if (this.recenterTimer > 0) {
      this.recenterTimer = Math.max(0, this.recenterTimer - dt);
    }

    const isReversing = state.gear === 'R' && state.speed < -0.25;
    const isMovingForward = state.gear === 'D' || state.speed > 0.35;
    const absSpeed = Math.abs(state.speed);
    const speedFrac = THREE.MathUtils.clamp(absSpeed / Math.max(state.maxSpeed, 1), 0, 1);

    // Responsive spring auto-alignment behind the vehicle's rear heading (taillights)
    const yawDiff = wrapAngle(state.yaw - this.chaseYaw);
    const alignRate = isMovingForward ? 8.8 : isReversing ? 3.2 : 5.4;
    this.chaseYaw = wrapAngle(this.chaseYaw + yawDiff * (1 - Math.exp(-alignRate * dt)));

    // Smoothly re-center temporary manual swipe-orbit 1.2s after release
    if (this.recenterTimer <= 0) {
      const recenterBlend = 1 - Math.exp(-5.0 * dt);
      this.manualOffsetYaw *= 1 - recenterBlend;
      if (Math.abs(this.manualOffsetYaw) < 0.002) this.manualOffsetYaw = 0;
      this.manualOffsetPitch *= 1 - (1 - Math.exp(-4.2 * dt));
      if (Math.abs(this.manualOffsetPitch) < 0.002) this.manualOffsetPitch = 0;
    }

    // Acceleration pull-back + reverse framing shift
    const accel = dt > 0.0001 ? (state.speed - this.prevSpeed) / dt : 0;
    this.prevSpeed = state.speed;
    const targetAccelPull = state.speed >= 0 && accel > 0.5
      ? Math.min(MAX_ACCEL_PULLBACK, (accel / 10) * MAX_ACCEL_PULLBACK)
      : 0;
    this.accelPullback = THREE.MathUtils.lerp(this.accelPullback, targetAccelPull, 1 - Math.exp(-4.5 * dt));

    const targetExtraDist = this.accelPullback + speedFrac * MAX_SPEED_PULLBACK + (isReversing ? REVERSE_PULLBACK : 0);
    const targetExtraY = isReversing ? 0.35 : 0;
    this.extraDistance = THREE.MathUtils.lerp(this.extraDistance, targetExtraDist, 1 - Math.exp(-6.0 * dt));
    this.extraPivotY = THREE.MathUtils.lerp(this.extraPivotY, targetExtraY, 1 - Math.exp(-5.5 * dt));

    // Subtle lateral sway outward on turns/drifts
    const turnNorm = THREE.MathUtils.clamp(-state.steerAngle / 0.5, -1, 1);
    const swayDir = isReversing ? -turnNorm : turnNorm;
    const targetSway = -swayDir * speedFrac * MAX_LATERAL_SWAY;
    this.lateralSway = THREE.MathUtils.lerp(this.lateralSway, targetSway, 1 - Math.exp(-6.2 * dt));

    const targetPitch = isReversing ? REVERSE_PITCH : ENTRY_PITCH;
    this.chasePitch = THREE.MathUtils.lerp(this.chasePitch, targetPitch, 1 - Math.exp(-5.0 * dt));

    return this.writeOutput(state);
  }

  private writeOutput(state: VehicleChaseState): VehicleChaseOutput {
    const isReversing = state.gear === 'R' && state.speed < -0.25;
    const speedFrac = THREE.MathUtils.clamp(Math.abs(state.speed) / Math.max(state.maxSpeed, 1), 0, 1);
    const out = this.output;
    out.yaw = wrapAngle(this.chaseYaw + this.manualOffsetYaw);
    out.pitch = THREE.MathUtils.clamp(this.chasePitch + this.manualOffsetPitch, MIN_CHASE_PITCH, MAX_CHASE_PITCH);
    out.distance = state.distance + this.extraDistance;
    out.pivotY = state.pivotY + this.extraPivotY;
    out.fov = isReversing
      ? BASE_FOV + 4
      : BASE_FOV + MAX_SPEED_FOV_ADD * Math.pow(speedFrac, 0.85);
    out.lateralSway = this.lateralSway;
    // Slight elevated look-at framing keeps car/bike cleanly ABOVE the bottom dashboard pill
    out.lookTargetYOffset = isReversing ? -3.1 : -2.35;
    out.lookAhead = isReversing ? 12 : 16;
    return out;
  }
}
