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
  e.x = THREE.MathUtils.clamp(e.x + (dx / dist) * step, -YARD_CLAMP, YARD_CLAMP);
  e.z = THREE.MathUtils.clamp(e.z + (dz / dist) * step, -YARD_CLAMP, YARD_CLAMP);
  e.yaw = Math.atan2(dx, dz);
  e.moving = true;
}

/** Lightweight arm/leg swing and sleeping posture update. */
export function animateNpcEntity(e: NPCEntity, dt: number, speedScale: number): void {
  if (e.moving) {
    e.walkPhase += dt * 7.5 * Math.min(speedScale, 1.8);
    const swing = Math.sin(e.walkPhase) * 0.45;
    e.rig.armL.rotation.x = swing;
    e.rig.armR.rotation.x = -swing;
    e.rig.legL.rotation.x = -swing;
    e.rig.legR.rotation.x = swing;
  } else {
    e.rig.armL.rotation.x = 0;
    e.rig.armR.rotation.x = 0;
    e.rig.legL.rotation.x = 0;
    e.rig.legR.rotation.x = 0;
  }
  e.rig.bodyGroup.scale.y = e.target.isSleeping ? 0.62 : 1.0;
}
