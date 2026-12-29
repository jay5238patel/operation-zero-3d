/** Shared geometry constants & smooth ramp elevation solver for the 2-floor Office Complex. */
export const OFFICE_CENTER_X = 36.5;
export const OFFICE_CENTER_Z = 6.0;
export const OFFICE_FLOOR1_Y = 0.09;
export const OFFICE_FLOOR2_Y = 3.6;
export const OFFICE_SLAB_THICKNESS = 0.22;
export const OFFICE_WALL_HEIGHT = 7.4;
export const OFFICE_ROOF_BOTTOM_Y = 7.15;

// Staircase tucked along West interior wall, South of entrance door (z=5..7)
export const STAIR_MIN_X = 31.65;
export const STAIR_MAX_X = 33.45;
export const STAIR_BOTTOM_Z = 7.8;
export const STAIR_TOP_Z = 13.1;
export const STAIR_RUN = STAIR_TOP_Z - STAIR_BOTTOM_Z;
export const STAIR_RISE = OFFICE_FLOOR2_Y - OFFICE_FLOOR1_Y;
export const STAIR_MID_X = (STAIR_MIN_X + STAIR_MAX_X) * 0.5;

// Stairwell cutout in 2nd-floor slab (leaves generous headroom all the way up)
export const STAIRWELL_HOLE_MIN_X = 31.59;
export const STAIRWELL_HOLE_MAX_X = 33.55;
export const STAIRWELL_HOLE_MIN_Z = 7.55;
export const STAIRWELL_HOLE_MAX_Z = 13.1;

// Waypoints used by NPCs walking smoothly between Ground Floor and 2nd Floor
export const OFFICE_STAIR_BOTTOM_WP = { x: STAIR_MID_X, z: 7.25 };
export const OFFICE_STAIR_TOP_WP = { x: STAIR_MID_X, z: 13.75 };

export function isWithinOfficeBuilding(x: number, z: number): boolean {
  return x >= 31.3 && x <= 41.7 && z >= -2.9 && z <= 14.9;
}

export function isOnOfficeStairRamp(x: number, z: number): boolean {
  return x >= STAIR_MIN_X - 0.1 && x <= STAIR_MAX_X + 0.05 && z >= STAIR_BOTTOM_Z && z <= STAIR_TOP_Z;
}

/** Returns smooth walkable floor height at (x, z) given current entity y so stairs never snap or clip. */
export function getOfficeFloorY(x: number, z: number, currentY: number): number {
  if (!isWithinOfficeBuilding(x, z)) return 0;

  if (isOnOfficeStairRamp(x, z)) {
    const t = Math.min(Math.max((z - STAIR_BOTTOM_Z) / STAIR_RUN, 0), 1);
    return OFFICE_FLOOR1_Y + t * STAIR_RISE;
  }

  // Top landing directly South of the stair exit stays at 2nd floor height
  if (x >= STAIR_MIN_X - 0.1 && x <= STAIRWELL_HOLE_MAX_X + 0.05 && z > STAIR_TOP_Z && z <= 14.75) {
    return currentY >= 2.0 ? OFFICE_FLOOR2_Y : OFFICE_FLOOR1_Y;
  }

  return currentY >= 2.15 ? OFFICE_FLOOR2_Y : OFFICE_FLOOR1_Y;
}
