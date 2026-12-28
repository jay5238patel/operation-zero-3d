import type * as THREE from 'three';
import type { DynamicBoxCollider, OrientedBoxData } from '../player/PlayerCollision';

export interface DoorSlabBinding {
  readonly pivot: THREE.Group;
  readonly collider: DynamicBoxCollider;
  readonly localCenterZ: number;
  readonly halfThickness: number;
  readonly halfLength: number;
  readonly minY: number;
  readonly maxY: number;
  readonly openAngle: number;
  currentAngle: number;
}

/** Updates both the exact rotated OBB and enclosing AABB for a hinged door slab. */
export function syncDoorSlabCollider(slab: DoorSlabBinding): void {
  const angle = slab.currentAngle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const px = slab.pivot.position.x;
  const pz = slab.pivot.position.z;

  // Three.js rotation.y transforms local (0, 0, z) -> (z * sin, 0, z * cos)
  const cx = px + slab.localCenterZ * sin;
  const cz = pz + slab.localCenterZ * cos;

  let obb: OrientedBoxData | undefined = slab.collider.obb;
  if (!obb) {
    obb = {
      cx,
      cz,
      halfW: slab.halfThickness,
      halfD: slab.halfLength,
      cos,
      sin,
      minY: slab.minY,
      maxY: slab.maxY,
    };
    slab.collider.obb = obb;
  } else {
    obb.cx = cx;
    obb.cz = cz;
    obb.halfW = slab.halfThickness;
    obb.halfD = slab.halfLength;
    obb.cos = cos;
    obb.sin = sin;
    obb.minY = slab.minY;
    obb.maxY = slab.maxY;
  }

  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const hx = slab.halfThickness * absCos + slab.halfLength * absSin;
  const hz = slab.halfThickness * absSin + slab.halfLength * absCos;
  slab.collider.box.min.set(cx - hx, slab.minY, cz - hz);
  slab.collider.box.max.set(cx + hx, slab.maxY, cz + hz);
  slab.collider.active = true;
}

/** Resolves a circle against a rotated OBB on one planar axis without allocating. */
export function resolveCircleVsObbAxis(
  nextX: number,
  nextZ: number,
  isX: boolean,
  radius: number,
  obb: OrientedBoxData,
): number {
  const dx = nextX - obb.cx;
  const dz = nextZ - obb.cz;
  // Inverse of Three.js Y-rotation: world (dx, dz) -> local (lx, lz)
  const lx = dx * obb.cos - dz * obb.sin;
  const lz = dx * obb.sin + dz * obb.cos;

  const qx = lx < -obb.halfW ? -obb.halfW : lx > obb.halfW ? obb.halfW : lx;
  const qz = lz < -obb.halfD ? -obb.halfD : lz > obb.halfD ? obb.halfD : lz;
  const rx = lx - qx;
  const rz = lz - qz;
  const dSq = rx * rx + rz * rz;

  if (dSq >= radius * radius) {
    return isX ? nextX : nextZ;
  }

  let pushLocalX = 0;
  let pushLocalZ = 0;
  if (dSq > 1e-8) {
    const dist = Math.sqrt(dSq);
    const overlap = radius - dist;
    pushLocalX = (rx / dist) * overlap;
    pushLocalZ = (rz / dist) * overlap;
  } else {
    const penX = obb.halfW - Math.abs(lx);
    const penZ = obb.halfD - Math.abs(lz);
    if (penX < penZ) {
      pushLocalX = (lx >= 0 ? 1 : -1) * (penX + radius);
    } else {
      pushLocalZ = (lz >= 0 ? 1 : -1) * (penZ + radius);
    }
  }

  // Rotate push vector back to world space
  if (isX) {
    return nextX + (pushLocalX * obb.cos + pushLocalZ * obb.sin);
  }
  return nextZ + (-pushLocalX * obb.sin + pushLocalZ * obb.cos);
}
