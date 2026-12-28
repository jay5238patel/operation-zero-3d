import type { CircleCollider } from '../player/PlayerCollision';

export interface VehicleNpcHit {
  hit: boolean;
  pushX: number;
  pushZ: number;
}

/** Checks vehicle oriented footprint against active NPC cylinders; zero allocations. */
export function resolveVehicleVsNpcs(
  vx: number,
  vz: number,
  yaw: number,
  halfWidth: number,
  halfLength: number,
  npcColliders: readonly CircleCollider[],
  out: VehicleNpcHit,
): boolean {
  out.hit = false;
  out.pushX = 0;
  out.pushZ = 0;

  // Three.js rotation.y: forward = (-sin, -cos), right = (cos, -sin)
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  let totalPushX = 0;
  let totalPushZ = 0;
  let anyHit = false;

  for (let i = 0; i < npcColliders.length; i += 1) {
    const c = npcColliders[i];
    if (c.active === false) continue;

    const dx = c.x - vx;
    const dz = c.z - vz;
    // Project NPC offset into vehicle local frame
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const qx = lx < -halfWidth ? -halfWidth : lx > halfWidth ? halfWidth : lx;
    const qz = lz < -halfLength ? -halfLength : lz > halfLength ? halfLength : lz;
    const rx = lx - qx;
    const rz = lz - qz;
    const dSq = rx * rx + rz * rz;
    const pad = c.radius + 0.08;

    if (dSq >= pad * pad) continue;

    anyHit = true;
    let pushLx = 0;
    let pushLz = 0;
    if (dSq > 1e-6) {
      const dist = Math.sqrt(dSq);
      const pen = pad - dist;
      // Push vehicle OPPOSITE the vector from box surface to NPC
      pushLx = -(rx / dist) * pen;
      pushLz = -(rz / dist) * pen;
    } else {
      const penX = halfWidth - Math.abs(lx) + pad;
      const penZ = halfLength - Math.abs(lz) + pad;
      if (penX < penZ) pushLx = lx >= 0 ? -penX : penX;
      else pushLz = lz >= 0 ? -penZ : penZ;
    }

    // Rotate local push vector back to world space
    totalPushX += pushLx * cosY + pushLz * sinY;
    totalPushZ += -pushLx * sinY + pushLz * cosY;
  }

  if (anyHit) {
    out.hit = true;
    out.pushX = totalPushX;
    out.pushZ = totalPushZ;
  }
  return anyHit;
}
