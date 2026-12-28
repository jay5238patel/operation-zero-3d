import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerStance, PlayerState } from '../player/PlayerController';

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
const OBSTACLE_PADDING = 0.28;
const LOOK_SENS_X = 0.0052;
const LOOK_SENS_Y = 0.0042;
const TWO_PI = Math.PI * 2;

export interface InteriorRoomBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly maxY: number;
}

export interface VehicleChaseState {
  readonly active: boolean;
  readonly distance: number;
  readonly pivotY: number;
  readonly yaw: number;
  readonly speed: number;
}

export class ThirdPersonCamera {
  public yaw = 0;
  public pitch = 0.24;
  public isAiming = false;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly obstacles: readonly THREE.Box3[];
  private readonly dynamicBoxes: readonly DynamicBoxCollider[];
  private interiorBoundsProvider?: (pos: THREE.Vector3) => InteriorRoomBounds | null;
  private vehicleChase: VehicleChaseState | null = null;
  private lastVehicleYaw = 0;

  // Pre-allocated scratch vectors for zero per-frame allocations
  private readonly pivot = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly rayDir = new THREE.Vector3();

  private currentPivotY = 1.52;
  private currentDistance = NORMAL_DISTANCE;
  private currentShoulderX = NORMAL_SHOULDER_X;
  private currentFov = NORMAL_FOV;
  private slabMin = 0;
  private slabMax = 0;

  constructor(
    camera: THREE.PerspectiveCamera,
    obstacles: readonly THREE.Box3[] = [],
    dynamicBoxes: readonly DynamicBoxCollider[] = [],
  ) {
    this.camera = camera;
    this.obstacles = obstacles;
    this.dynamicBoxes = dynamicBoxes;
  }

  public setInteriorBoundsProvider(fn: (pos: THREE.Vector3) => InteriorRoomBounds | null): void {
    this.interiorBoundsProvider = fn;
  }

  public setVehicleChase(state: VehicleChaseState | null): void {
    if (state?.active && !this.vehicleChase?.active) {
      this.yaw = state.yaw;
      this.pitch = 0.26;
      this.lastVehicleYaw = state.yaw;
    }
    this.vehicleChase = state?.active ? state : null;
  }

  public addLookDelta(dx: number, dy: number): void {
    this.yaw = ((this.yaw - dx * LOOK_SENS_X) % TWO_PI + TWO_PI) % TWO_PI;
    if (this.yaw > Math.PI) this.yaw -= TWO_PI;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * LOOK_SENS_Y, MIN_PITCH, MAX_PITCH);
  }

  public setAiming(aiming: boolean): void {
    this.isAiming = aiming;
  }

  public snap(playerState: PlayerState): void {
    const interior = this.vehicleChase ? null : (this.interiorBoundsProvider?.(playerState.position) ?? null);
    this.currentPivotY = this.getPivotHeight(playerState.stance);
    this.currentDistance = this.getTargetDistance(interior !== null);
    this.currentShoulderX = this.getTargetShoulderX();
    this.currentFov = this.getTargetFov();
    this.computeTransform(playerState, 1, interior);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
  }

  public update(deltaSeconds: number, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    const blend = 1 - Math.exp(-11 * dt);
    const posBlend = 1 - Math.exp(-15 * dt);

    const vc = this.vehicleChase;
    if (vc && Math.abs(vc.speed) > 0.6) {
      let deltaYaw = (vc.yaw - this.lastVehicleYaw) % TWO_PI;
      if (deltaYaw > Math.PI) deltaYaw -= TWO_PI;
      if (deltaYaw < -Math.PI) deltaYaw += TWO_PI;
      this.yaw += deltaYaw * (1 - Math.exp(-6.5 * dt));
      this.lastVehicleYaw = vc.yaw;
    } else if (vc) {
      this.lastVehicleYaw = vc.yaw;
    }

    const interior = vc ? null : (this.interiorBoundsProvider?.(playerState.position) ?? null);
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

  private getTargetFov(): number {
    return this.vehicleChase ? NORMAL_FOV + Math.min(10, Math.abs(this.vehicleChase.speed) * 0.45) : this.isAiming ? AIM_FOV : NORMAL_FOV;
  }

  private getTargetShoulderX(): number {
    return this.vehicleChase ? 0 : (this.isAiming ? AIM_SHOULDER_X : NORMAL_SHOULDER_X) * THREE.MathUtils.clamp(this.camera.aspect, 0.35, 1);
  }

  private getTargetDistance(indoors: boolean): number {
    if (this.vehicleChase) return this.vehicleChase.distance;
    if (indoors && !this.isAiming) return INDOOR_DISTANCE;
    if (!this.isAiming) return NORMAL_DISTANCE;
    return AIM_DISTANCE + Math.max(0, 0.85 - Math.max(this.camera.aspect, 0.35)) * 3.2;
  }

  public dispose(): void { /* Camera lifecycle is managed by Engine */ }

  private getPivotHeight(stance: PlayerStance): number {
    return this.vehicleChase ? this.vehicleChase.pivotY : stance === 'prone' ? 0.52 : stance === 'crouch' ? 1.05 : 1.52;
  }

  private clampToInterior(v: THREE.Vector3, room: InteriorRoomBounds): void {
    v.x = THREE.MathUtils.clamp(v.x, room.minX, room.maxX);
    v.z = THREE.MathUtils.clamp(v.z, room.minZ, room.maxZ);
    v.y = THREE.MathUtils.clamp(v.y, MIN_CAMERA_Y, room.maxY);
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

    const safeT = this.computeObstacleFraction(this.pivot, this.desiredPos, interior !== null);
    if (safeT < 1) this.desiredPos.lerpVectors(this.pivot, this.desiredPos, safeT);
    if (interior) this.clampToInterior(this.desiredPos, interior);
    else if (this.desiredPos.y < MIN_CAMERA_Y) this.desiredPos.y = MIN_CAMERA_Y;

    if (posBlend >= 1 || safeT < 0.99 || interior !== null) this.camera.position.copy(this.desiredPos);
    else {
      this.camera.position.lerp(this.desiredPos, posBlend);
      if (this.camera.position.y < MIN_CAMERA_Y) this.camera.position.y = MIN_CAMERA_Y;
    }

    const lookAhead = 14;
    this.lookTarget.set(this.pivot.x + this.forward.x * cosPitch * lookAhead, this.pivot.y - sinPitch * lookAhead, this.pivot.z + this.forward.z * cosPitch * lookAhead);
    this.camera.lookAt(this.lookTarget);
  }

  private testBoxFraction(origin: THREE.Vector3, box: THREE.Box3, closest: number): number {
    let tMin = 0; let tMax = 1;
    if (!this.slabAxis(origin.x, this.rayDir.x, box.min.x - OBSTACLE_PADDING, box.max.x + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin; if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.y, this.rayDir.y, box.min.y - OBSTACLE_PADDING, box.max.y + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin; if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.z, this.rayDir.z, box.min.z - OBSTACLE_PADDING, box.max.z + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin; if (this.slabMax < tMax) tMax = this.slabMax;
    return tMin <= tMax && tMin > 0 && tMin < closest ? tMin : closest;
  }

  private computeObstacleFraction(origin: THREE.Vector3, target: THREE.Vector3, indoors: boolean): number {
    this.rayDir.subVectors(target, origin);
    if (this.rayDir.lengthSq() < 1e-6) return 1;
    let closest = 1;
    for (let i = 0; i < this.obstacles.length; i += 1) closest = this.testBoxFraction(origin, this.obstacles[i], closest);
    for (let i = 0; i < this.dynamicBoxes.length; i += 1) {
      if (this.dynamicBoxes[i].active) closest = this.testBoxFraction(origin, this.dynamicBoxes[i].box, closest);
    }
    return indoors ? Math.max(closest, 0.06) : Math.max(closest, this.isAiming ? 0.25 : 0.16);
  }

  private slabAxis(o: number, d: number, min: number, max: number): boolean {
    if (Math.abs(d) < 1e-6) {
      if (o < min || o > max) return false;
      this.slabMin = 0; this.slabMax = 1; return true;
    }
    const t1 = (min - o) / d; const t2 = (max - o) / d;
    this.slabMin = t1 <= t2 ? t1 : t2; this.slabMax = t1 <= t2 ? t2 : t1;
    return true;
  }
}
