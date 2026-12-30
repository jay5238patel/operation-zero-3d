import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';
import { resolveCircleVsObbAxis } from '../world/DoorCollisionHelper';
import { getOfficeFloorY, OFFICE_FLOOR2_Y, OFFICE_STAIR_BOTTOM_WP, OFFICE_STAIR_TOP_WP } from '../world/OfficeStairs';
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
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  target: NPCRoutineTarget;
  moving: boolean;
  sleepingPose: boolean;
  seatedPose: boolean;
  staggerTimer?: number;
}

const YARD_CLAMP = 46;
const STAND_Y = 0.74;
const SEAT_HIP_Y = 0.53;
const NPC_RADIUS = 0.36;

function pickNavWaypoint(e: NPCEntity, officeOpen: boolean): ZonePoint {
  const fromHouse = findHouseIndexAt(e.x, e.z);
  const toHouse = findHouseIndexAt(e.target.x, e.target.z);

  if (fromHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(fromHouse);
    if (Math.abs(e.z - door.doorZ) > 0.65 && e.x < door.inside.x + 0.6) return door.inside;
    return door.out;
  }

  if (toHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(toHouse);
    if (e.x <= door.out.x + 0.3 && Math.abs(e.z - door.doorZ) <= 0.85 && e.x > door.inside.x) return door.inside;
    return pickZoneCorridorWaypoint(e.x, e.z, door.out.x, door.out.z) ?? door.out;
  }

  const fromIn = isInsideOffice(e.x, e.z);
  const toIn = isInsideOffice(e.target.x, e.target.z);
  const on2F = fromIn && e.y >= 2.15;
  const target2F = toIn && (e.target.y ?? 0) >= 2.15;

  if (!fromIn && toIn) {
    if (!officeOpen) return OFFICE_DOOR_OUT;
    if (e.x >= 29.2 && Math.abs(e.z - 6.0) <= 0.85) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  // Walking down from 2nd floor toward Ground Floor or outside
  if (on2F && !target2F) {
    if (e.x > 33.8 && e.z < 13.35) return { x: 34.4, z: 13.75 };
    if (e.z > 13.15 && e.x > 33.1) return OFFICE_STAIR_TOP_WP;
    return OFFICE_STAIR_BOTTOM_WP;
  }

  // Exiting stairwell top landing onto 2nd floor before walking East to desk
  if (on2F && target2F && e.x < 33.8 && e.z < 14.5) {
    if (e.z < 13.3) return OFFICE_STAIR_TOP_WP;
    return { x: 34.4, z: 13.75 };
  }

  // Walking up from Ground Floor to 2nd Floor
  if (fromIn && !on2F && target2F) {
    if (e.x > 34.0 && Math.abs(e.z - 6.0) < 3.0) return { x: 33.9, z: 6.2 };
    if (e.x > 33.5 || e.z < 6.8) return OFFICE_STAIR_BOTTOM_WP;
    return OFFICE_STAIR_TOP_WP;
  }

  if (fromIn && !toIn) {
    if (e.x > 36.2 && Math.abs(e.z - 6.0) < 2.3) return { x: 37.1, z: e.z < 6.0 ? 2.8 : 9.2 };
    if (e.x > 34.2) return { x: 33.9, z: e.z < 6.0 ? 2.8 : 9.2 };
    if (e.x > 32.2 && Math.abs(e.z - 6.0) > 0.75) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  if (fromIn && toIn && !on2F && !target2F) {
    if (e.x < 36.4 && e.target.x > 36.1 && Math.abs(e.target.z - 6.0) < 2.2) {
      if (e.x < 34.8 && e.z > 3.3 && e.z < 8.7) return { x: 33.8, z: 2.8 };
      return { x: 37.1, z: e.z < 6.0 ? 2.8 : 9.2 };
    }
    if (e.x < 34.6 && e.target.x > 36.1) {
      const sideZ = e.target.z < 6.0 ? 2.8 : 9.2;
      if (Math.abs(e.z - sideZ) > 0.75) return { x: 33.9, z: sideZ };
      return { x: 37.1, z: sideZ };
    }
  }

  return pickZoneCorridorWaypoint(e.x, e.z, e.target.x, e.target.z) ?? e.target;
}

/** Advances one NPC smoothly toward its target waypoint through doorways & Office stairs. */
export function stepNpcEntity(
  e: NPCEntity,
  dt: number,
  speedScale: number,
  officeOpen = true,
  doorColliders?: readonly DynamicBoxCollider[],
): void {
  const dest = pickNavWaypoint(e, officeOpen);
  const dx = dest.x - e.x;
  const dz = dest.z - e.z;
  const dist = Math.hypot(dx, dz);
  const sameFloor = !isInsideOffice(e.x, e.z) || Math.abs(e.y - (e.target.y ?? 0.09)) < 0.8;
  const isFinal = dest === e.target && sameFloor;

  if (isFinal && dist < 0.25) {
    e.moving = false;
    e.sleepingPose = e.target.isSleeping && findHouseIndexAt(e.x, e.z) >= 0;
    e.seatedPose = !e.sleepingPose && Boolean(e.target.isSeated);
    if (e.seatedPose || e.sleepingPose) {
      e.x = e.target.x;
      e.z = e.target.z;
      if (e.target.y !== undefined) e.y = e.target.y;
    }
    const desiredYaw = e.target.facingYaw !== undefined
      ? e.target.facingYaw
      : e.def.workplace === 'office' && isInsideOffice(e.x, e.z)
        ? OFFICE_WORK_FACINGS[e.def.workSlot % OFFICE_WORK_FACINGS.length]
        : null;
    if (desiredYaw !== null) {
      e.yaw = (e.sleepingPose || e.seatedPose) ? desiredYaw : THREE.MathUtils.lerp(e.yaw, desiredYaw, 1 - Math.exp(-6 * dt));
    }
    return;
  }

  e.sleepingPose = false;
  e.seatedPose = false;
  if (dist < 0.08) {
    e.moving = false;
    return;
  }

  const step = Math.min(dist, e.def.walkSpeed * speedScale * dt);
  let nx = THREE.MathUtils.clamp(e.x + (dx / dist) * step, -YARD_CLAMP, YARD_CLAMP);
  let nz = THREE.MathUtils.clamp(e.z + (dz / dist) * step, -YARD_CLAMP, YARD_CLAMP);

  const fx = nx;
  const fz = nz - 32;
  const fDistSq = fx * fx + fz * fz;
  if (fDistSq < 3.0 * 3.0 && fDistSq > 1e-4) {
    const fDist = Math.sqrt(fDistSq);
    nx = (fx / fDist) * 3.0;
    nz = 32 + (fz / fDist) * 3.0;
  }

  if (doorColliders) {
    for (let i = 0; i < doorColliders.length; i += 1) {
      const dc = doorColliders[i];
      if (!dc.active || !dc.obb) continue;
      if (e.y >= dc.obb.maxY + 0.5 || e.y < dc.obb.minY - 1.6) continue;
      if (Math.abs(dc.obb.sin) > 0.35) {
        nx = resolveCircleVsObbAxis(nx, nz, true, NPC_RADIUS, dc.obb);
        nz = resolveCircleVsObbAxis(nx, nz, false, NPC_RADIUS, dc.obb);
      }
    }
  }

  e.x = nx;
  e.z = nz;
  if (isInsideOffice(nx, nz)) {
    const goingUp = (e.target.y ?? 0) >= 2.15 && nz > 12.9 && nx <= 33.6;
    e.y = goingUp ? OFFICE_FLOOR2_Y : getOfficeFloorY(nx, nz, e.y);
  }
  e.yaw = Math.atan2(dx, dz);
  e.moving = true;
}

/** Smooth procedural walk, idle, flat back-sleeping posture, and seated bench/chair posture. */
export function animateNpcEntity(e: NPCEntity, dt: number, speedScale: number): void {
  const blend = 1 - Math.exp(-10 * dt);
  const rig = e.rig;
  let armTargetL = 0, armTargetR = 0;
  let legTargetL = 0, legTargetR = 0;
  let shinTargetL = 0.02, shinTargetR = 0.02;
  let bodyY = STAND_Y;
  let bodyPitch = 0;

  if (e.sleepingPose) {
    bodyY = 0.14; bodyPitch = -Math.PI / 2;
    armTargetL = 0.1; armTargetR = 0.1; shinTargetL = 0; shinTargetR = 0;
    rig.shadow.visible = false;
  } else if (e.seatedPose) {
    bodyY = SEAT_HIP_Y; bodyPitch = -0.06;
    legTargetL = -1.44; legTargetR = -1.44;
    shinTargetL = 1.44; shinTargetR = 1.44;
    armTargetL = -0.34; armTargetR = -0.34;
    rig.shadow.visible = false;
  } else if ((e.staggerTimer ?? 0) > 0) {
    rig.shadow.visible = true;
    bodyY = STAND_Y - 0.03;
    bodyPitch = -0.22;
    armTargetL = -0.85; armTargetR = -0.78;
    legTargetL = 0.14; legTargetR = -0.14;
  } else if (e.moving) {
    rig.shadow.visible = true;
    e.walkPhase += dt * 7.8 * Math.min(speedScale, 1.8);
    const swing = Math.sin(e.walkPhase) * 0.5;
    armTargetL = swing; armTargetR = -swing;
    legTargetL = -swing * 0.92; legTargetR = swing * 0.92;
    shinTargetL = Math.max(0, swing) * 0.44; shinTargetR = Math.max(0, -swing) * 0.44;
    bodyY = STAND_Y + Math.abs(Math.cos(e.walkPhase)) * 0.035;
    bodyPitch = 0.06;
  } else {
    rig.shadow.visible = true;
    e.walkPhase += dt * 1.8;
    const breath = Math.sin(e.walkPhase);
    bodyY = STAND_Y + breath * 0.01;
    armTargetL = breath * 0.03; armTargetR = -breath * 0.03;
  }

  const snapNow = e.sleepingPose || e.seatedPose;
  rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, bodyY, snapNow ? 1 : blend);
  rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(rig.bodyGroup.rotation.x, bodyPitch, snapNow ? 1 : blend);
  rig.armL.rotation.x = THREE.MathUtils.lerp(rig.armL.rotation.x, armTargetL, blend);
  rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, armTargetR, blend);
  rig.legL.rotation.x = THREE.MathUtils.lerp(rig.legL.rotation.x, legTargetL, snapNow ? 1 : blend);
  rig.legR.rotation.x = THREE.MathUtils.lerp(rig.legR.rotation.x, legTargetR, snapNow ? 1 : blend);
  rig.shinL.rotation.x = THREE.MathUtils.lerp(rig.shinL.rotation.x, shinTargetL, snapNow ? 1 : blend);
  rig.shinR.rotation.x = THREE.MathUtils.lerp(rig.shinR.rotation.x, shinTargetR, snapNow ? 1 : blend);
}
