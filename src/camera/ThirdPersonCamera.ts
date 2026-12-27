import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerStance, PlayerState } from '../player/PlayerController';

const NORMAL_DISTANCE = 5.6;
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

export class ThirdPersonCamera {
  public yaw = 0;
  public pitch = 0.24;
  public isAiming = false;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly obstacles: readonly THREE.Box3[];
  private readonly dynamicBoxes: readonly DynamicBoxCollider[];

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

  constructor(
    camera: THREE.PerspectiveCamera,
    obstacles: readonly THREE.Box3[] = [],
    dynamicBoxes: readonly DynamicBoxCollider[] = [],
  ) {
    this.camera = camera;
    this.obstacles = obstacles;
    this.dynamicBoxes = dynamicBoxes;
  }

  public addLookDelta(dx: number, dy: number): void {
    // Drag right -> decrease yaw (turn right in Y-up right-handed coords)
    this.yaw = ((this.yaw - dx * LOOK_SENS_X) % TWO_PI + TWO_PI) % TWO_PI;
    if (this.yaw > Math.PI) this.yaw -= TWO_PI;
    // Drag up (dy < 0) -> lower elevation angle -> look upward
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * LOOK_SENS_Y, MIN_PITCH, MAX_PITCH);
  }

  public setAiming(aiming: boolean): void {
    this.isAiming = aiming;
  }

  public snap(playerState: PlayerState): void {
    this.currentPivotY = this.getPivotHeight(playerState.stance);
    this.currentDistance = this.getTargetDistance();
    this.currentShoulderX = this.getTargetShoulderX();
    this.currentFov = this.isAiming ? AIM_FOV : NORMAL_FOV;
    this.computeTransform(playerState, 1);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
  }

  public update(deltaSeconds: number, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    const blend = 1 - Math.exp(-11 * dt);
    const posBlend = 1 - Math.exp(-15 * dt);

    const targetFov = this.isAiming ? AIM_FOV : NORMAL_FOV;
    this.currentPivotY = THREE.MathUtils.lerp(this.currentPivotY, this.getPivotHeight(playerState.stance), blend);
    this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.getTargetDistance(), blend);
    this.currentShoulderX = THREE.MathUtils.lerp(this.currentShoulderX, this.getTargetShoulderX(), blend);

    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, blend);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.computeTransform(playerState, posBlend);
  }

  private getTargetShoulderX(): number {
    const base = this.isAiming ? AIM_SHOULDER_X : NORMAL_SHOULDER_X;
    return base * THREE.MathUtils.clamp(this.camera.aspect, 0.35, 1);
  }

  private getTargetDistance(): number {
    if (!this.isAiming) return NORMAL_DISTANCE;
    // Slightly pull back portrait aim so full shoulders stay cleanly inside narrow horizontal FOV
    const deficit = Math.max(0, 0.85 - Math.max(this.camera.aspect, 0.35));
    return AIM_DISTANCE + deficit * 3.2;
  }

  public dispose(): void {
    // Camera lifecycle is managed by Engine
  }

  private getPivotHeight(stance: PlayerStance): number {
    return stance === 'prone' ? 0.52 : stance === 'crouch' ? 1.05 : 1.52;
  }

  private computeTransform(playerState: PlayerState, posBlend: number): void {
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

    const horizBack = this.currentDistance * cosPitch;
    this.desiredPos.set(
      this.pivot.x - this.forward.x * horizBack,
      this.pivot.y + this.currentDistance * sinPitch,
      this.pivot.z - this.forward.z * horizBack,
    );

    const safeT = this.computeObstacleFraction(this.pivot, this.desiredPos);
    if (safeT < 1) this.desiredPos.lerpVectors(this.pivot, this.desiredPos, safeT);
    if (this.desiredPos.y < MIN_CAMERA_Y) this.desiredPos.y = MIN_CAMERA_Y;

    if (posBlend >= 1 || safeT < 0.99) {
      this.camera.position.copy(this.desiredPos);
    } else {
      this.camera.position.lerp(this.desiredPos, posBlend);
      if (this.camera.position.y < MIN_CAMERA_Y) this.camera.position.y = MIN_CAMERA_Y;
    }

    const lookAhead = 14;
    this.lookTarget.set(
      this.pivot.x + this.forward.x * cosPitch * lookAhead,
      this.pivot.y - sinPitch * lookAhead,
      this.pivot.z + this.forward.z * cosPitch * lookAhead,
    );
    this.camera.lookAt(this.lookTarget);
  }

  private slabMin = 0;
  private slabMax = 0;

  private testBoxFraction(origin: THREE.Vector3, box: THREE.Box3, closest: number): number {
    let tMin = 0;
    let tMax = 1;
    if (!this.slabAxis(origin.x, this.rayDir.x, box.min.x - OBSTACLE_PADDING, box.max.x + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.y, this.rayDir.y, box.min.y - OBSTACLE_PADDING, box.max.y + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.z, this.rayDir.z, box.min.z - OBSTACLE_PADDING, box.max.z + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    return tMin <= tMax && tMin > 0 && tMin < closest ? tMin : closest;
  }

  private computeObstacleFraction(origin: THREE.Vector3, target: THREE.Vector3): number {
    this.rayDir.subVectors(target, origin);
    if (this.rayDir.lengthSq() < 1e-6) return 1;

    let closest = 1;
    for (let i = 0; i < this.obstacles.length; i += 1) {
      closest = this.testBoxFraction(origin, this.obstacles[i], closest);
    }
    for (let i = 0; i < this.dynamicBoxes.length; i += 1) {
      if (this.dynamicBoxes[i].active) closest = this.testBoxFraction(origin, this.dynamicBoxes[i].box, closest);
    }
    return Math.max(closest, this.isAiming ? 0.25 : 0.16);
  }

  private slabAxis(o: number, d: number, min: number, max: number): boolean {
    if (Math.abs(d) < 1e-6) {
      if (o < min || o > max) return false;
      this.slabMin = 0;
      this.slabMax = 1;
      return true;
    }
    const t1 = (min - o) / d;
    const t2 = (max - o) / d;
    this.slabMin = t1 <= t2 ? t1 : t2;
    this.slabMax = t1 <= t2 ? t2 : t1;
    return true;
  }
}
