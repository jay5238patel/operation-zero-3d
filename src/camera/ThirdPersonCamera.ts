import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerStance, PlayerState } from '../player/PlayerController';

import { CameraCollision } from './CameraCollision';
import { FlightChaseCamera, type FlightChaseState } from './FlightChaseCamera';
import { VehicleChaseCamera, type VehicleChaseState } from './VehicleChaseCamera';

export type { FlightChaseState } from './FlightChaseCamera';
export type { VehicleChaseState } from './VehicleChaseCamera';

const NORMAL_DISTANCE = 5.6;
const INDOOR_DISTANCE = 3.7;
const AIM_DISTANCE = 2.75;
const NORMAL_SHOULDER_X = 0.85;
const AIM_SHOULDER_X = 0.78;
const NORMAL_FOV = 60;
const AIM_FOV = 48;
const MIN_PITCH = -0.35;
const MAX_PITCH = 1.12;
const MIN_CAMERA_Y = 0.45;
const LOOK_SENS_X = 0.0052;
const LOOK_SENS_Y = 0.0042;
const TWO_PI = Math.PI * 2;

export interface InteriorRoomBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly minY?: number;
  readonly maxY: number;
}

export class ThirdPersonCamera {
  public yaw = 0;
  public pitch = 0.24;
  public isAiming = false;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly obstacles: readonly THREE.Box3[];
  private readonly dynamicBoxes: readonly DynamicBoxCollider[];
  private interiorBoundsProvider?: (pos: THREE.Vector3) => InteriorRoomBounds | null;
  private readonly collision = new CameraCollision();
  private readonly chase = new VehicleChaseCamera();
  private readonly flight = new FlightChaseCamera();
  private flightChase: FlightChaseState | null = null;
  private vehicleChase: VehicleChaseState | null = null;
  private chaseLateralSway = 0;
  private chaseLookYOffset = -2.35;
  private chaseLookAhead = 16;

  // Pre-allocated scratch vectors for zero per-frame allocations
  private readonly pivot = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();

  private currentPivotY = 1.52;
  private currentDistance = NORMAL_DISTANCE;
  private currentShoulderX = NORMAL_SHOULDER_X;
  private currentFov = NORMAL_FOV;

  constructor(camera: THREE.PerspectiveCamera, obstacles: readonly THREE.Box3[] = [], dynamicBoxes: readonly DynamicBoxCollider[] = []) {
    this.camera = camera;
    this.obstacles = obstacles;
    this.dynamicBoxes = dynamicBoxes;
  }

  public setInteriorBoundsProvider(fn: (pos: THREE.Vector3) => InteriorRoomBounds | null): void { this.interiorBoundsProvider = fn; }
  public setLookHeld(held: boolean): void { this.chase.setLookHeld(held); this.flight.setLookHeld(held); }

  public setFlightChase(state: FlightChaseState | null): void {
    if (state && !this.flight.active) this.flight.enter();
    else if (!state && this.flight.active) { this.flight.exit(this.camera); this.currentFov = NORMAL_FOV; }
    this.flightChase = state;
  }

  public setVehicleChase(state: VehicleChaseState | null): void {
    if (state?.active && !this.chase.active) {
      this.chase.enter(state);
      this.yaw = this.chase.output.yaw; this.pitch = this.chase.output.pitch;
      this.currentDistance = this.chase.output.distance; this.currentPivotY = this.chase.output.pivotY;
      this.currentShoulderX = 0; this.chaseLateralSway = 0;
      this.chaseLookYOffset = this.chase.output.lookTargetYOffset; this.chaseLookAhead = this.chase.output.lookAhead;
    } else if (!state?.active && this.chase.active) {
      this.chase.exit(); this.chaseLateralSway = 0;
      this.currentFov = this.isAiming ? AIM_FOV : NORMAL_FOV;
      this.camera.fov = this.currentFov; this.camera.updateProjectionMatrix();
    }
    this.vehicleChase = state?.active ? state : null;
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.flight.active) { this.flight.addManualLook(dx, dy); return; }
    if (this.chase.active) { this.chase.addManualLook(dx, dy); return; }
    this.yaw = ((this.yaw - dx * LOOK_SENS_X) % TWO_PI + TWO_PI) % TWO_PI;
    if (this.yaw > Math.PI) this.yaw -= TWO_PI;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * LOOK_SENS_Y, MIN_PITCH, MAX_PITCH);
  }

  public setAiming(aiming: boolean): void { this.isAiming = aiming; }

  public snap(playerState: PlayerState): void {
    const interior = this.vehicleChase || this.flightChase ? null : (this.interiorBoundsProvider?.(playerState.position) ?? null);
    this.currentPivotY = this.getPivotHeight(playerState.stance);
    this.currentDistance = this.getTargetDistance(interior !== null);
    this.currentShoulderX = this.getTargetShoulderX();
    this.currentFov = this.getTargetFov();
    this.computeTransform(playerState, 1, interior);
    this.camera.fov = this.currentFov; this.camera.updateProjectionMatrix();
  }

  public update(deltaSeconds: number, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    if (this.flightChase && this.flight.active) {
      this.flight.apply(this.camera, this.flightChase, dt);
      this.yaw = this.flightChase.yaw;
      return;
    }
    const blend = 1 - Math.exp(-11 * dt);
    const posBlend = 1 - Math.exp(-15 * dt);
    const vc = this.vehicleChase;
    if (vc && this.chase.active) {
      const snapNow = this.chase.consumeSnapPending();
      const out = this.chase.step(dt, vc);
      this.yaw = out.yaw; this.pitch = out.pitch;
      this.currentPivotY = out.pivotY; this.currentDistance = out.distance;
      this.currentShoulderX = out.lateralSway; this.chaseLateralSway = out.lateralSway;
      this.chaseLookYOffset = out.lookTargetYOffset; this.chaseLookAhead = out.lookAhead;
      const fovBlend = 1 - Math.exp(-8 * dt);
      if (Math.abs(this.currentFov - out.fov) > 0.04 || snapNow) {
        this.currentFov = snapNow ? out.fov : THREE.MathUtils.lerp(this.currentFov, out.fov, fovBlend);
        this.camera.fov = this.currentFov; this.camera.updateProjectionMatrix();
      }
      this.computeTransform(playerState, snapNow ? 1 : posBlend, null);
      return;
    }

    const interior = this.interiorBoundsProvider?.(playerState.position) ?? null;
    const targetFov = this.getTargetFov();
    this.currentPivotY = THREE.MathUtils.lerp(this.currentPivotY, this.getPivotHeight(playerState.stance), blend);
    this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.getTargetDistance(interior !== null), blend);
    this.currentShoulderX = THREE.MathUtils.lerp(this.currentShoulderX, this.getTargetShoulderX(), blend);

    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, blend);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.computeTransform(playerState, posBlend, interior);
  }

  public dispose(): void { /* Camera lifecycle is managed by Engine */ }

  private getTargetFov(): number {
    return this.chase.active ? this.chase.output.fov : this.isAiming ? AIM_FOV : NORMAL_FOV;
  }

  private getTargetShoulderX(): number {
    return this.chase.active ? this.chaseLateralSway : (this.isAiming ? AIM_SHOULDER_X : NORMAL_SHOULDER_X) * THREE.MathUtils.clamp(this.camera.aspect, 0.35, 1);
  }

  private getTargetDistance(indoors: boolean): number {
    if (this.chase.active) return this.chase.output.distance;
    if (indoors && !this.isAiming) return INDOOR_DISTANCE;
    if (!this.isAiming) return NORMAL_DISTANCE;
    return AIM_DISTANCE + Math.max(0, 0.85 - Math.max(this.camera.aspect, 0.35)) * 3.2;
  }

  private getPivotHeight(stance: PlayerStance): number {
    return this.chase.active ? this.chase.output.pivotY : stance === 'prone' ? 0.52 : stance === 'crouch' ? 1.05 : 1.52;
  }

  private clampToInterior(v: THREE.Vector3, room: InteriorRoomBounds): void {
    v.x = THREE.MathUtils.clamp(v.x, room.minX, room.maxX);
    v.z = THREE.MathUtils.clamp(v.z, room.minZ, room.maxZ);
    v.y = THREE.MathUtils.clamp(v.y, room.minY ?? MIN_CAMERA_Y, room.maxY);
  }

  private computeTransform(playerState: PlayerState, posBlend: number, interior: InteriorRoomBounds | null): void {
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);

    this.forward.set(-sinYaw, 0, -cosYaw);
    this.right.set(cosYaw, 0, -sinYaw);

    this.pivot.set(
      playerState.position.x + this.right.x * this.currentShoulderX,
      playerState.position.y + this.currentPivotY,
      playerState.position.z + this.right.z * this.currentShoulderX,
    );
    if (interior) this.clampToInterior(this.pivot, interior);

    const horizBack = this.currentDistance * cosPitch;
    this.desiredPos.set(
      this.pivot.x - this.forward.x * horizBack,
      this.pivot.y + this.currentDistance * sinPitch,
      this.pivot.z - this.forward.z * horizBack,
    );

    const safeT = this.collision.computeFraction(
      this.pivot, this.desiredPos, this.obstacles, this.dynamicBoxes, interior !== null, this.isAiming,
    );
    if (safeT < 1) this.desiredPos.lerpVectors(this.pivot, this.desiredPos, safeT);
    if (interior) this.clampToInterior(this.desiredPos, interior);
    else if (this.desiredPos.y < MIN_CAMERA_Y) this.desiredPos.y = MIN_CAMERA_Y;

    if (posBlend >= 1 || safeT < 0.99 || interior !== null) this.camera.position.copy(this.desiredPos);
    else {
      this.camera.position.lerp(this.desiredPos, posBlend);
      if (this.camera.position.y < MIN_CAMERA_Y) this.camera.position.y = MIN_CAMERA_Y;
    }

    if (this.chase.active) {
      this.lookTarget.set(
        this.pivot.x + this.forward.x * this.chaseLookAhead,
        this.pivot.y + this.chaseLookYOffset,
        this.pivot.z + this.forward.z * this.chaseLookAhead,
      );
    } else {
      const lookAhead = 14;
      this.lookTarget.set(this.pivot.x + this.forward.x * cosPitch * lookAhead, this.pivot.y - sinPitch * lookAhead, this.pivot.z + this.forward.z * cosPitch * lookAhead);
    }
    this.camera.lookAt(this.lookTarget);
  }
}
