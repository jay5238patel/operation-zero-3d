import * as THREE from 'three';

export interface FlightChaseState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly speedMs: number;
  readonly airborne: boolean;
}

const BASE_DIST = 12.8;
const MAX_DIST = 15.6;
const BASE_FOV = 60;
const MAX_FOV = 76;
const RECENTER_DELAY_SEC = 1.25;

/** Smooth aircraft chase camera with subtle roll banking, speed FOV boost, and manual-drag auto-recenter. */
export class FlightChaseCamera {
  public active = false;

  private yawOffset = 0;
  private pitchOffset = 0;
  private lookHeld = false;
  private sinceLookSec = 99;
  private currentFov = BASE_FOV;
  private currentRoll = 0;

  private readonly desiredPos = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  public enter(): void {
    this.active = true;
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.sinceLookSec = 99;
    this.currentRoll = 0;
  }

  public exit(camera: THREE.PerspectiveCamera): void {
    this.active = false;
    this.currentFov = BASE_FOV;
    this.currentRoll = 0;
    camera.up.set(0, 1, 0);
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
  }

  public setLookHeld(held: boolean): void {
    this.lookHeld = held;
    if (held) this.sinceLookSec = 0;
  }

  public addManualLook(dx: number, dy: number): void {
    this.yawOffset = THREE.MathUtils.clamp(this.yawOffset - dx * 0.0045, -1.35, 1.35);
    this.pitchOffset = THREE.MathUtils.clamp(this.pitchOffset + dy * 0.0038, -0.35, 0.72);
    this.sinceLookSec = 0;
  }

  public apply(camera: THREE.PerspectiveCamera, state: FlightChaseState, dt: number): void {
    if (!this.lookHeld) {
      this.sinceLookSec += dt;
      if (this.sinceLookSec >= RECENTER_DELAY_SEC) {
        const rec = 1 - Math.exp(-3.8 * dt);
        this.yawOffset = THREE.MathUtils.lerp(this.yawOffset, 0, rec);
        this.pitchOffset = THREE.MathUtils.lerp(this.pitchOffset, 0, rec);
      }
    }

    const speedRatio = THREE.MathUtils.clamp(state.speedMs / 44, 0, 1);
    const targetFov = BASE_FOV + speedRatio * (MAX_FOV - BASE_FOV);
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-5 * dt));
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }

    const camYaw = state.yaw + this.yawOffset;
    const dist = BASE_DIST + speedRatio * (MAX_DIST - BASE_DIST);
    const elevPitch = (state.airborne ? 0.14 : 0.2) + this.pitchOffset - state.pitch * 0.42;
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    const cosP = Math.cos(elevPitch);

    this.desiredPos.set(
      state.x + sinY * dist * cosP,
      Math.max(1.25, state.y + 2.75 + Math.sin(elevPitch) * dist),
      state.z + cosY * dist * cosP,
    );
    camera.position.lerp(this.desiredPos, 1 - Math.exp(-10 * dt));
    if (camera.position.y < 1.1) camera.position.y = 1.1;

    // Look ahead of aircraft nose so runway & horizon stay unobstructed
    const lookFwd = state.airborne ? 24 : 18;
    this.lookTarget.set(
      state.x - Math.sin(state.yaw) * lookFwd,
      state.y + 2.1 + Math.sin(state.pitch) * lookFwd * 0.65,
      state.z - Math.cos(state.yaw) * lookFwd,
    );

    // Subtle banking roll matching aircraft roll angle along camera's local right vector
    const targetRoll = state.airborne ? state.roll * 0.36 : 0;
    this.currentRoll = THREE.MathUtils.lerp(this.currentRoll, targetRoll, 1 - Math.exp(-6 * dt));
    const sinR = Math.sin(this.currentRoll);
    this.upVec.set(cosY * sinR, Math.cos(this.currentRoll), -sinY * sinR);
    camera.up.copy(this.upVec);
    camera.lookAt(this.lookTarget);
  }
}
