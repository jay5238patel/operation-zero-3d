import * as THREE from 'three';
import { resolveCollisionAxis, type CircleCollider, type DynamicBoxCollider } from '../player/PlayerCollision';
import { clampToPlayableWorld } from '../world/DrivingTrackData';
import { resolveVehicleVsNpcs, type VehicleNpcHit } from './VehicleNpcCollision';
import {
  DRIVE_TIER_ACCEL_SCALE,
  getDriveTierMaxSpeedMs,
  type DriveTier,
  type Gear,
  type VehicleControlInput,
  type VehicleId,
  type VehicleRig,
  type VehicleSpec,
} from './VehicleTypes';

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
  driveTier: DriveTier;
  handbrake: boolean;
  lightsOn: boolean;
  braking: boolean;
}

const MAX_STEER_RAD = 0.5;
const clampScratch = { x: 0, z: 0 };
const npcHitScratch: VehicleNpcHit = { hit: false, pushX: 0, pushZ: 0 };

export function updateVehicleColliderBox(e: VehicleEntity): void {
  const cos = Math.abs(Math.cos(e.yaw));
  const sin = Math.abs(Math.sin(e.yaw));
  const hx = e.spec.halfWidth * cos + e.spec.halfLength * sin;
  const hz = e.spec.halfWidth * sin + e.spec.halfLength * cos;
  e.collider.box.min.set(e.x - hx, 0, e.z - hz);
  e.collider.box.max.set(e.x + hx, 1.5, e.z + hz);
}

/** Advances vehicle kinematics, D1-D5 speed limiting, steering, banking lean, and solid collision. */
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
    e.speed = moveTowardZero(e.speed, s.brakeDecel * 1.15 * dt);
  } else if (input.brake) {
    e.speed = moveTowardZero(e.speed, s.brakeDecel * dt);
  } else if (e.engineOn && input.gas && e.gear === 'D') {
    const capMs = getDriveTierMaxSpeedMs(e.driveTier, s);
    if (e.speed < capMs) {
      const remaining = capMs - e.speed;
      const taper = Math.min(1, 0.28 + remaining / 2.2);
      const accelStep = s.accel * DRIVE_TIER_ACCEL_SCALE[e.driveTier] * taper * dt;
      e.speed = Math.min(capMs, e.speed + accelStep);
    } else if (e.speed > capMs) {
      const decel = Math.max(s.drag * e.speed, 6.5);
      e.speed = Math.max(capMs, e.speed - decel * dt);
    }
  } else if (e.engineOn && input.gas && e.gear === 'R') {
    e.speed = Math.max(-s.maxReverseSpeed, e.speed - s.accel * 0.72 * dt);
  } else {
    e.speed *= Math.max(0, 1 - s.drag * dt);
    if (Math.abs(e.speed) < 0.08) e.speed = 0;
  }

  const speedRatio = Math.min(Math.abs(e.speed) / 4.2, 1);
  if (speedRatio > 0.01) {
    const highSpeedDamp = 1 - Math.min(Math.abs(e.speed) / s.maxForwardSpeed, 1) * 0.45;
    const steerFactor = (e.steerAngle / MAX_STEER_RAD) * highSpeedDamp;
    e.yaw += steerFactor * s.turnRate * speedRatio * (e.speed >= 0 ? 1 : -1) * dt;
  }

  const prevX = e.x;
  const prevZ = e.z;
  const propX = prevX - Math.sin(e.yaw) * e.speed * dt;
  const propZ = prevZ - Math.cos(e.yaw) * e.speed * dt;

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

  clampToPlayableWorld(nx, nz, s.collisionRadius + 0.15, clampScratch);
  const hitWall = Math.abs(nx - propX) > 0.008 || Math.abs(nz - propZ) > 0.008
    || Math.abs(clampScratch.x - nx) > 0.01 || Math.abs(clampScratch.z - nz) > 0.01;
  nx = clampScratch.x;
  nz = clampScratch.z;

  if (hitNpc) {
    const impactKmh = Math.abs(e.speed) * 3.6;
    if (impactKmh > 6) onImpact?.(impactKmh, s.id);
    onHint('Watch out! Pedestrian ahead', true);
    e.speed = 0;
  } else if (hitWall) {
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
    clampToPlayableWorld(rx, rz, 0.8, clampScratch);
    if (Math.hypot(clampScratch.x - cx, clampScratch.z - cz) < 0.2) {
      outPos.set(clampScratch.x, 0, clampScratch.z);
      return;
    }
  }
  clampToPlayableWorld(e.x, e.z, 1.0, clampScratch);
  outPos.set(clampScratch.x, 0, clampScratch.z);
}

function moveTowardZero(v: number, delta: number): number {
  return Math.abs(v) <= delta ? 0 : v - Math.sign(v) * delta;
}

/** Syncs mesh transforms, steering pivots, wheel spin, headlights/beams, and brake lights for all vehicles. */
export function syncVehicleEntitiesVisuals(entities: readonly VehicleEntity[], nightGlow: number): void {
  for (let i = 0; i < entities.length; i += 1) {
    const e = entities[i];
    e.rig.root.position.set(e.x, 0, e.z);
    e.rig.root.rotation.y = e.yaw;
    e.rig.leanPivot.rotation.z = e.leanAngle;
    for (let p = 0; p < e.rig.frontSteerPivots.length; p += 1) e.rig.frontSteerPivots[p].rotation.y = e.steerAngle;
    for (let w = 0; w < e.rig.spinWheels.length; w += 1) e.rig.spinWheels[w].rotation.x = -e.wheelSpin;
    e.rig.headlightMat.emissiveIntensity = e.lightsOn ? 2.4 : 0.04;
    e.rig.headlightBeams.visible = e.lightsOn;
    e.rig.brakeLightMat.emissiveIntensity = e.braking || e.gear === 'R'
      ? 2.8
      : (e.lightsOn ? 1.45 : 0.35 + nightGlow * 0.55);
  }
}
