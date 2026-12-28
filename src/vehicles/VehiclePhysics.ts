import * as THREE from 'three';
import { resolveCollisionAxis, type CircleCollider, type DynamicBoxCollider } from '../player/PlayerCollision';
import { resolveVehicleVsNpcs, type VehicleNpcHit } from './VehicleNpcCollision';
import type { Gear, VehicleControlInput, VehicleId, VehicleRig, VehicleSpec } from './VehicleTypes';

export interface VehicleEntity {
  readonly spec: VehicleSpec;
  readonly rig: VehicleRig;
  readonly collider: DynamicBoxCollider;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  leanAngle: number;
  engineOn: boolean;
  gear: Gear;
  handbrake: boolean;
  braking: boolean;
}

const WORLD_LIMIT = 49.0;
const MAX_STEER_RAD = 0.5;

export function updateVehicleColliderBox(e: VehicleEntity): void {
  const cos = Math.abs(Math.cos(e.yaw));
  const sin = Math.abs(Math.sin(e.yaw));
  const hx = e.spec.halfWidth * cos + e.spec.halfLength * sin;
  const hz = e.spec.halfWidth * sin + e.spec.halfLength * cos;
  e.collider.box.min.set(e.x - hx, 0, e.z - hz);
  e.collider.box.max.set(e.x + hx, 1.5, e.z + hz);
}

const npcHitScratch: VehicleNpcHit = { hit: false, pushX: 0, pushZ: 0 };

/** Advances vehicle kinematics, steering, banking lean, and solid collision (including NPCs & parked vehicles). */
export function stepVehiclePhysics(
  e: VehicleEntity,
  input: VehicleControlInput,
  dt: number,
  obstacles: readonly THREE.Box3[],
  circles: readonly CircleCollider[],
  worldDynBoxes: readonly DynamicBoxCollider[],
  vehicleDynBoxes: readonly DynamicBoxCollider[],
  onHint: (text: string, warn: boolean) => void,
  onImpact?: (speedKmh: number, id: VehicleId) => void,
  npcColliders?: readonly CircleCollider[],
): void {
  const s = e.spec;
  const steerTarget = -input.steer * MAX_STEER_RAD;
  e.steerAngle = THREE.MathUtils.lerp(e.steerAngle, steerTarget, 1 - Math.exp(-10 * dt));
  e.braking = input.brake || e.handbrake;

  if (input.gas) {
    if (!e.engineOn) onHint('Engine OFF · Tap ENG to start', true);
    else if (e.handbrake) onHint('Handbrake ON · Release to drive', true);
    else if (e.gear === 'P' || e.gear === 'N') onHint('Shift gear to D or R', true);
  }

  if (e.handbrake || e.gear === 'P') {
    e.speed = moveTowardZero(e.speed, s.brakeDecel * 1.1 * dt);
  } else if (input.brake) {
    e.speed = moveTowardZero(e.speed, s.brakeDecel * dt);
  } else if (e.engineOn && input.gas && e.gear === 'D') {
    e.speed = Math.min(s.maxForwardSpeed, e.speed + s.accel * dt);
  } else if (e.engineOn && input.gas && e.gear === 'R') {
    e.speed = Math.max(-s.maxReverseSpeed, e.speed - s.accel * 0.72 * dt);
  } else {
    e.speed *= Math.max(0, 1 - s.drag * dt);
    if (Math.abs(e.speed) < 0.08) e.speed = 0;
  }

  const speedRatio = Math.min(Math.abs(e.speed) / 4.2, 1);
  if (speedRatio > 0.01) {
    const steerFactor = (e.steerAngle / MAX_STEER_RAD) * (1 - Math.min(Math.abs(e.speed) / s.maxForwardSpeed, 1) * 0.32);
    e.yaw += steerFactor * s.turnRate * speedRatio * (e.speed >= 0 ? 1 : -1) * dt;
  }

  const prevX = e.x;
  const prevZ = e.z;
  const propX = prevX - Math.sin(e.yaw) * e.speed * dt;
  const propZ = prevZ - Math.cos(e.yaw) * e.speed * dt;
  const hitLimit = WORLD_LIMIT - s.collisionRadius;

  let nx = resolveCollisionAxis(propX, prevZ, prevX, prevZ, 0, true, s.collisionRadius, obstacles, circles, worldDynBoxes);
  let nz = resolveCollisionAxis(nx, propZ, prevX, prevZ, 0, false, s.collisionRadius, obstacles, circles, worldDynBoxes);
  nx = resolveCollisionAxis(nx, nz, prevX, prevZ, 0, true, s.collisionRadius, [], [], vehicleDynBoxes);
  nz = resolveCollisionAxis(nx, nz, prevX, prevZ, 0, false, s.collisionRadius, [], [], vehicleDynBoxes);

  let hitNpc = false;
  if (npcColliders && resolveVehicleVsNpcs(nx, nz, e.yaw, s.halfWidth, s.halfLength, npcColliders, npcHitScratch)) {
    nx += npcHitScratch.pushX;
    nz += npcHitScratch.pushZ;
    hitNpc = true;
  }

  const hitWall = Math.abs(nx - propX) > 0.008 || Math.abs(nz - propZ) > 0.008;
  nx = THREE.MathUtils.clamp(nx, -hitLimit, hitLimit);
  nz = THREE.MathUtils.clamp(nz, -hitLimit, hitLimit);

  if (hitNpc) {
    const impactKmh = Math.abs(e.speed) * 3.6;
    if (impactKmh > 6) onImpact?.(impactKmh, s.id);
    onHint('Watch out! Pedestrian ahead', true);
    e.speed = 0;
  } else if (hitWall || Math.abs(nx - propX) > 0.05 || Math.abs(nz - propZ) > 0.05) {
    const impactKmh = Math.abs(e.speed) * 3.6;
    if (impactKmh > 10) onImpact?.(impactKmh, s.id);
    e.speed = Math.abs(e.speed) > 2.2 ? -e.speed * 0.14 : 0;
  }

  e.x = nx;
  e.z = nz;
  e.wheelSpin += (e.speed / s.wheelRadius) * dt;
  const targetLean = s.kind === 'bike'
    ? (e.steerAngle / MAX_STEER_RAD) * Math.min(Math.abs(e.speed) / 8, 1) * 0.36
    : 0;
  e.leanAngle = THREE.MathUtils.lerp(e.leanAngle, targetLean, 1 - Math.exp(-9 * dt));
  updateVehicleColliderBox(e);
}

export function placePlayerBesideVehicle(
  e: VehicleEntity,
  outPos: THREE.Vector3,
  obstacles: readonly THREE.Box3[],
  circles: readonly CircleCollider[],
  worldDynBoxes: readonly DynamicBoxCollider[],
  vehicleDynBoxes: readonly DynamicBoxCollider[] = [],
): void {
  const sideDist = e.spec.halfWidth + 0.85;
  const cosY = Math.cos(e.yaw);
  const sinY = Math.sin(e.yaw);
  const candidates: ReadonlyArray<[number, number]> = [
    [e.x - cosY * sideDist, e.z + sinY * sideDist],
    [e.x + cosY * sideDist, e.z - sinY * sideDist],
    [e.x + sinY * (e.spec.halfLength + 0.9), e.z + cosY * (e.spec.halfLength + 0.9)],
  ];
  for (let i = 0; i < candidates.length; i += 1) {
    const [cx, cz] = candidates[i];
    let rx = resolveCollisionAxis(cx, cz, cx, cz, 0, true, 0.42, obstacles, circles, worldDynBoxes);
    let rz = resolveCollisionAxis(rx, cz, rx, cz, 0, false, 0.42, obstacles, circles, worldDynBoxes);
    rx = resolveCollisionAxis(rx, rz, rx, rz, 0, true, 0.42, [], [], vehicleDynBoxes);
    rz = resolveCollisionAxis(rx, rz, rx, rz, 0, false, 0.42, [], [], vehicleDynBoxes);
    if (Math.hypot(rx - cx, rz - cz) < 0.2 && Math.abs(rx) < 48.6 && Math.abs(rz) < 48.6) {
      outPos.set(rx, 0, rz);
      return;
    }
  }
  outPos.set(THREE.MathUtils.clamp(e.x, -48, 48), 0, THREE.MathUtils.clamp(e.z, -48, 48));
}

function moveTowardZero(v: number, delta: number): number {
  return Math.abs(v) <= delta ? 0 : v - Math.sign(v) * delta;
}
