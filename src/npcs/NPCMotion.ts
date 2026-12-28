import * as THREE from 'three';
import {
  findHouseIndexAt,
  getHouseDoorPoints,
  isInsideOffice,
  OFFICE_DOOR_IN,
  OFFICE_DOOR_OUT,
  OFFICE_WORK_FACINGS,
  pickZoneCorridorWaypoint,
  type ZonePoint,
} from '../world/TownZones';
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
  sleepingPose: boolean;
}

const YARD_CLAMP = 46;
const STAND_Y = 0.745;

function pickNavWaypoint(e: NPCEntity, officeOpen: boolean): ZonePoint {
  const fromHouse = findHouseIndexAt(e.x, e.z);
  const toHouse = findHouseIndexAt(e.target.x, e.target.z);

  // Exiting a residential house through its front doorway
  if (fromHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(fromHouse);
    if (Math.abs(e.z - door.doorZ) > 0.65 && e.x < door.inside.x + 0.6) return door.inside;
    return door.out;
  }

  // Entering a residential house through its front doorway
  if (toHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(toHouse);
    if (e.x <= door.out.x + 0.3 && Math.abs(e.z - door.doorZ) <= 0.85 && e.x > door.inside.x) return door.inside;
    return pickZoneCorridorWaypoint(e.x, e.z, door.out.x, door.out.z) ?? door.out;
  }

  const fromIn = isInsideOffice(e.x, e.z);
  const toIn = isInsideOffice(e.target.x, e.target.z);

  if (!fromIn && toIn) {
    if (!officeOpen) return OFFICE_DOOR_OUT;
    if (e.x >= 29.2 && Math.abs(e.z - 6.0) <= 0.85) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  if (fromIn && !toIn) {
    if (e.x > 35.9 && Math.abs(e.z - 6.0) < 2.3) return { x: 36.8, z: e.z < 6.0 ? 2.7 : 9.2 };
    if (e.x > 33.8) return { x: 33.6, z: e.z < 6.0 ? 2.7 : 9.2 };
    if (e.x > 32.2 && Math.abs(e.z - 6.0) > 0.75) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  // Both inside office: route cleanly around Reception Desk (x:[34.625, 35.875], z:[4.0, 8.0])
  if (fromIn && toIn) {
    if (e.x < 36.25 && e.target.x > 35.9 && Math.abs(e.target.z - 6.0) < 2.2) {
      if (e.x < 34.5 && e.z > 3.3 && e.z < 8.7) return { x: 33.5, z: 2.7 };
      return { x: 36.75, z: e.z < 6.0 ? 2.7 : 9.2 };
    }
    if (e.x < 34.4 && e.target.x > 35.9) {
      const sideZ = e.target.z < 6.0 ? 2.7 : 9.2;
      if (Math.abs(e.z - sideZ) > 0.75) return { x: 33.5, z: sideZ };
      return { x: 36.75, z: sideZ };
    }
  }

  return pickZoneCorridorWaypoint(e.x, e.z, e.target.x, e.target.z) ?? e.target;
}

/** Advances one NPC smoothly toward its target waypoint through doorways and around obstacles. */
export function stepNpcEntity(e: NPCEntity, dt: number, speedScale: number, officeOpen = true): void {
  const dest = pickNavWaypoint(e, officeOpen);
  const dx = dest.x - e.x;
  const dz = dest.z - e.z;
  const dist = Math.hypot(dx, dz);
  const isFinal = dest === e.target;

  if (isFinal && dist < 0.25) {
    e.moving = false;
    const desiredYaw = e.target.isSleeping && e.target.facingYaw !== undefined
      ? e.target.facingYaw
      : e.def.workplace === 'office' && isInsideOffice(e.x, e.z)
        ? OFFICE_WORK_FACINGS[e.def.workSlot % OFFICE_WORK_FACINGS.length]
        : null;
    e.sleepingPose = e.target.isSleeping && findHouseIndexAt(e.x, e.z) >= 0;
    if (desiredYaw !== null) {
      e.yaw = e.sleepingPose ? desiredYaw : THREE.MathUtils.lerp(e.yaw, desiredYaw, 1 - Math.exp(-6 * dt));
    }
    return;
  }

  e.sleepingPose = false;
  if (dist < 0.08) {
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

/** Smooth procedural arm/leg swing, subtle torso bob, idle sway, and flat back-sleeping posture on bed. */
export function animateNpcEntity(e: NPCEntity, dt: number, speedScale: number): void {
  const blend = 1 - Math.exp(-10 * dt);
  const rig = e.rig;
  let armTargetL = 0;
  let armTargetR = 0;
  let legTargetL = 0;
  let legTargetR = 0;
  let bodyY = STAND_Y;
  let bodyPitch = 0;

  if (e.sleepingPose) {
    bodyY = 0.14;
    bodyPitch = -Math.PI / 2;
    armTargetL = 0.1;
    armTargetR = 0.1;
    legTargetL = 0;
    legTargetR = 0;
    rig.shadow.visible = false;
  } else if (e.moving) {
    rig.shadow.visible = true;
    e.walkPhase += dt * 7.8 * Math.min(speedScale, 1.8);
    const swing = Math.sin(e.walkPhase) * 0.5;
    armTargetL = swing;
    armTargetR = -swing;
    legTargetL = -swing * 0.92;
    legTargetR = swing * 0.92;
    bodyY = STAND_Y + Math.abs(Math.cos(e.walkPhase)) * 0.035;
    bodyPitch = 0.06;
  } else {
    rig.shadow.visible = true;
    e.walkPhase += dt * 1.8;
    const breath = Math.sin(e.walkPhase);
    bodyY = STAND_Y + breath * 0.01;
    armTargetL = breath * 0.03;
    armTargetR = -breath * 0.03;
  }

  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bodyY, e.sleepingPose ? 1 : blend);
  rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, bodyPitch, e.sleepingPose ? 1 : blend);
  rig.armL.rotation.x = THREE.MathUtils.lerp(rig.armL.rotation.x, armTargetL, blend);
  rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, armTargetR, blend);
  rig.legL.rotation.x = THREE.MathUtils.lerp(rig.legL.rotation.x, legTargetL, blend);
  rig.legR.rotation.x = THREE.MathUtils.lerp(rig.legR.rotation.x, legTargetR, blend);
}
