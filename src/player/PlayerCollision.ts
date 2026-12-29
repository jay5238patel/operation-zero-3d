import type * as THREE from 'three';
import { resolveCircleVsObbAxis } from '../world/DoorCollisionHelper';

export interface CircleCollider {
  x: number;
  z: number;
  readonly radius: number;
  minY?: number;
  maxY?: number;
  active?: boolean;
  readonly isNpc?: boolean;
}

export interface OrientedBoxData {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
  minY: number;
  maxY: number;
}

export interface DynamicBoxCollider {
  readonly box: THREE.Box3;
  active: boolean;
  obb?: OrientedBoxData;
}

/** Resolves planar circle-vs-AABB, circle-vs-OBB (doors), and circle-vs-circle collisions along one axis. */
export function resolveCollisionAxis(
  nextX: number,
  nextZ: number,
  prevX: number,
  prevZ: number,
  py: number,
  isX: boolean,
  playerRadius: number,
  obstacles: readonly THREE.Box3[],
  circles: readonly CircleCollider[],
  dynamicBoxes: readonly DynamicBoxCollider[],
): number {
  let result = isX ? nextX : nextZ;

  for (let i = 0; i < obstacles.length; i += 1) {
    const box = obstacles[i];
    if (py >= box.max.y + 0.5 || py < box.min.y - 1.6) continue;
    const xMin = box.min.x - playerRadius;
    const xMax = box.max.x + playerRadius;
    const zMin = box.min.z - playerRadius;
    const zMax = box.max.z + playerRadius;
    const curX = isX ? result : nextX;
    const curZ = isX ? nextZ : result;
    if (curX > xMin && curX < xMax && curZ > zMin && curZ < zMax) {
      result = isX ? (nextX >= prevX ? xMin : xMax) : nextZ >= prevZ ? zMin : zMax;
    }
  }

  for (let i = 0; i < dynamicBoxes.length; i += 1) {
    const entry = dynamicBoxes[i];
    if (!entry.active) continue;
    if (entry.obb) {
      if (py >= entry.obb.maxY + 0.5 || py < entry.obb.minY - 1.6) continue;
      const curX = isX ? result : nextX;
      const curZ = isX ? nextZ : result;
      result = resolveCircleVsObbAxis(curX, curZ, isX, playerRadius, entry.obb);
      continue;
    }
    const box = entry.box;
    if (py >= box.max.y + 0.5 || py < box.min.y - 1.6) continue;
    const xMin = box.min.x - playerRadius;
    const xMax = box.max.x + playerRadius;
    const zMin = box.min.z - playerRadius;
    const zMax = box.max.z + playerRadius;
    const curX = isX ? result : nextX;
    const curZ = isX ? nextZ : result;
    if (curX > xMin && curX < xMax && curZ > zMin && curZ < zMax) {
      result = isX ? (nextX >= prevX ? xMin : xMax) : nextZ >= prevZ ? zMin : zMax;
    }
  }

  for (let i = 0; i < circles.length; i += 1) {
    const c = circles[i];
    if (c.active === false) continue;
    if (c.maxY !== undefined && py >= c.maxY + 0.5) continue;
    if (c.minY !== undefined && py < c.minY - 1.5) continue;
    const minDist = c.radius + playerRadius;
    const curX = isX ? result : nextX;
    const curZ = isX ? nextZ : result;
    const dx = curX - c.x;
    const dz = curZ - c.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist) {
      const dist = Math.sqrt(dSq);
      if (dist > 1e-4) {
        result = isX ? c.x + (dx / dist) * minDist : c.z + (dz / dist) * minDist;
      } else {
        result = isX ? c.x + minDist : c.z + minDist;
      }
    }
  }

  return result;
}
