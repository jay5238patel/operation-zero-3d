/** Unified open-world ground and flyable airspace bounds (no fragmented inner grass walls). */
export const WORLD_GROUND_LIMIT = 360;
export const AIRSPACE_SOFT_LIMIT = 390;
export const AIRSPACE_HARD_LIMIT = 420;
export const AIRSPACE_MAX_Y = 180;

export const UNIFIED_AIRSPACE_BOUNDS = {
  minX: -AIRSPACE_HARD_LIMIT,
  maxX: AIRSPACE_HARD_LIMIT,
  minZ: -AIRSPACE_HARD_LIMIT,
  maxZ: AIRSPACE_HARD_LIMIT,
  maxY: AIRSPACE_MAX_Y,
  warnMargin: AIRSPACE_HARD_LIMIT - AIRSPACE_SOFT_LIMIT, // 30m -> triggers at ±390m
} as const;

export const UNIFIED_SAVED_WORLD_BOUNDS = {
  minX: -(WORLD_GROUND_LIMIT - 2),
  maxX: WORLD_GROUND_LIMIT - 2,
  minZ: -(WORLD_GROUND_LIMIT - 2),
  maxZ: WORLD_GROUND_LIMIT - 2,
} as const;

/** Clamps planar (x, z) to one seamless ±360m open-world ground square with zero inner grass walls. */
export function clampToPlayableWorld(
  x: number,
  z: number,
  radius: number,
  out: { x: number; z: number },
): void {
  const limit = WORLD_GROUND_LIMIT - Math.max(0, radius);
  out.x = x < -limit ? -limit : x > limit ? limit : x;
  out.z = z < -limit ? -limit : z > limit ? limit : z;
}
