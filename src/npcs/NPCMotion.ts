import * as THREE from 'three';
import { pickZoneCorridorWaypoint } from '../world/TownZones';
import type { NPCModelRig } from './NPCModelBuilder';
import type { NPCDef } from './NPCRoster';
import type { NPCRoutineTarget } from './NPCSchedule';

export interface NPCEntity {
  def: NPCDef;
  rig: NPCModelRig;
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  target: NPCRoutineTarget;
  moving: boolean;
}

const YARD_CLAMP = 46;
const STAND_Y = 0.745;

/** Advances one NPC smoothly toward its target waypoint, avoiding the central yard obstacles. */
export function stepNpcEntity(e: NPCEntity, dt: number, speedScale: number): void {
  const dest = pickZoneCorridorWaypoint(e.x, e.z, e.target.x, e.target.z) ?? e.target;
  const dx = dest.x - e.x;
  const dz = dest.z - e.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) {
    e.moving = false;
    return;
  }

  const step = Math.min(dist, e.def.walkSpeed * speedScale * dt);
  let nx = THREE.MathUtils.clamp(e.x + (dx / dist) * step, -YARD_CLAMP, YARD_CLAMP);
  let nz = THREE.MathUtils.clamp(e.z + (dz / dist) * step, -YARD_CLAMP, YARD_CLAMP);

  // Keep NPCs outside the park fountain stone rim (center 0, 32, clearance 3.0m)
  const fx = nx;
  const fz = nz - 32;
  const fDistSq = fx * fx + fz * fz;
  if (fDistSq < 3.0 * 3.0 && fDistSq > 1e-4) {
    const fDist = Math.sqrt(fDistSq);
    nx = (fx / fDist) * 3.0;
    nz = 32 + (fz / fDist) * 3.0;
  }

  e.x = nx;
  e.z = nz;
  e.yaw = Math.atan2(dx, dz);
  e.moving = true;
}

/** Smooth procedural arm/leg swing, subtle torso bob, idle sway, and resting posture when sleeping. */
export function animateNpcEntity(e: NPCEntity, dt: number, speedScale: number): void {
  const blend = 1 - Math.exp(-10 * dt);
  const rig = e.rig;
  let armTargetL = 0;
  let armTargetR = 0;
  let legTargetL = 0;
  let legTargetR = 0;
  let bodyY = STAND_Y;
  let bodyPitch = 0;

  if (e.target.isSleeping) {
    bodyY = 0.56;
    bodyPitch = 0.28;
    armTargetL = 0.22;
    armTargetR = 0.22;
    legTargetL = -0.35;
    legTargetR = -0.35;
  } else if (e.moving) {
    e.walkPhase += dt * 7.8 * Math.min(speedScale, 1.8);
    const swing = Math.sin(e.walkPhase) * 0.5;
    armTargetL = swing;
    armTargetR = -swing;
    legTargetL = -swing * 0.92;
    legTargetR = swing * 0.92;
    bodyY = STAND_Y + Math.abs(Math.cos(e.walkPhase)) * 0.035;
    bodyPitch = 0.06;
  } else {
    e.walkPhase += dt * 1.8;
    const breath = Math.sin(e.walkPhase);
    bodyY = STAND_Y + breath * 0.01;
    armTargetL = breath * 0.03;
    armTargetR = -breath * 0.03;
  }

  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bodyY, blend);
  rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, bodyPitch, blend);
  rig.armL.rotation.x = THREE.MathUtils.lerp(rig.armL.rotation.x, armTargetL, blend);
  rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, armTargetR, blend);
  rig.legL.rotation.x = THREE.MathUtils.lerp(rig.legL.rotation.x, legTargetL, blend);
  rig.legR.rotation.x = THREE.MathUtils.lerp(rig.legR.rotation.x, legTargetR, blend);
}
