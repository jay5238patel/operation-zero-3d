export interface HouseSlotDef {
  readonly x: number;
  readonly z: number;
  readonly roofColor: number;
  readonly wallColor: number;
  readonly blanketColor: number;
  readonly rugColor: number;
}

export interface BedSleepSpot {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly yaw: number;
}

export interface AlleyPoint {
  readonly x: number;
  readonly z: number;
}

/**
 * 12 separate enterable houses (strictly 1 NPC per house, zero roommates).
 * - East Row (x=-37, indices 0..6): faces East toward Core Town West Avenue.
 * - West Row (x=-52, indices 7..11): faces East onto the Residential Lane (x=-44).
 * Adjacent houses sit 11m center-to-center (4.6m clear paved walkways between them).
 */
export const HOUSE_SLOTS: ReadonlyArray<HouseSlotDef> = [
  // East Row (0..3 preserve original Piece 7.1 coordinates for saved-pose safety)
  { x: -37, z: -2, roofColor: 0x8b4537, wallColor: 0xe4d7c5, blanketColor: 0x3b6378, rugColor: 0x6b3e3a },  // 0 Arjun
  { x: -37, z: 9, roofColor: 0x5c6f7e, wallColor: 0xd9e0df, blanketColor: 0x4f7859, rugColor: 0x3e5468 },   // 1 Priya
  { x: -37, z: 20, roofColor: 0x9b5a3c, wallColor: 0xe7dec8, blanketColor: 0x7d4c4c, rugColor: 0x68533b },  // 2 Vikram
  { x: -37, z: 31, roofColor: 0x4f6d5a, wallColor: 0xdfe3d5, blanketColor: 0x5b5278, rugColor: 0x415c4c },  // 3 Ananya
  { x: -37, z: -13, roofColor: 0x6d5244, wallColor: 0xe3d2c3, blanketColor: 0x3d6d7a, rugColor: 0x5e4a3d }, // 4 Karan
  { x: -37, z: -24, roofColor: 0xa44d3f, wallColor: 0xe8e0cf, blanketColor: 0x8a5b3e, rugColor: 0x4f415e }, // 5 Meena
  { x: -37, z: 42, roofColor: 0x4b6a7a, wallColor: 0xd4dde2, blanketColor: 0x506e4d, rugColor: 0x6e4f3e },  // 6 Rohan
  // West Row (clear of West Ring Blvd x=-60 and linked to East alleys)
  { x: -52, z: -13, roofColor: 0x3e7054, wallColor: 0xdbe3d4, blanketColor: 0x44755e, rugColor: 0x5d4b3c }, // 7 Fatima
  { x: -52, z: -2, roofColor: 0x7f5838, wallColor: 0xe5d8c0, blanketColor: 0x87563a, rugColor: 0x3f4e63 },  // 8 Suresh
  { x: -52, z: 9, roofColor: 0x597349, wallColor: 0xdce2d1, blanketColor: 0x51784c, rugColor: 0x634b42 },   // 9 Ravi
  { x: -52, z: 20, roofColor: 0x8f4634, wallColor: 0xe6d4c6, blanketColor: 0x7a4236, rugColor: 0x4a5768 },  // 10 Kabir
  { x: -52, z: 31, roofColor: 0x476b4c, wallColor: 0xdde5d6, blanketColor: 0x3c6b4d, rugColor: 0x4c5e4a },  // 11 Ramesh
];

/** Clear front-door outer approach waypoints matching HOUSE_SLOTS (0..11). */
export const HOME_WAYPOINTS: ReadonlyArray<AlleyPoint> = HOUSE_SLOTS.map((h) => ({ x: h.x + 4.9, z: h.z }));

/** 4.6m-wide East Row cross-walkway Z centers linking the Residential Lane (x=-44) to West Avenue. */
export const RESIDENTIAL_ALLEYS_Z: ReadonlyArray<number> = [-18.5, -7.5, 3.5, 14.5, 25.5, 36.5];

export const RESIDENTIAL_LANE_X = -44.0;

export function getHouseDoorPoints(homeIndex: number): {
  out: AlleyPoint; inside: AlleyPoint; doorX: number; doorZ: number;
} {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  return {
    out: { x: h.x + 4.9, z: h.z },
    inside: { x: h.x + 1.55, z: h.z },
    doorX: h.x + 3.16,
    doorZ: h.z,
  };
}

/** Single bed sleeping spot inside each individual house (West-South corner, pillow at West). */
export function getHouseBedSpot(homeIndex: number, _bedSlot = 0): BedSleepSpot {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  return { x: h.x - 1.55, z: h.z + 1.95, y: 0.72, yaw: Math.PI / 2 };
}

/** Standing/relaxing spot inside each individual house clear of bed, desk, kitchen, bath nook, and doorway. */
export function getHouseRelaxSpot(homeIndex: number, _slot = 0): AlleyPoint {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  return { x: h.x + 0.55, z: h.z - 0.15 };
}

export function findHouseIndexAt(x: number, z: number): number {
  for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
    const h = HOUSE_SLOTS[i];
    if (x >= h.x - 3.15 && x <= h.x + 3.05 && z >= h.z - 3.05 && z <= h.z + 3.05) return i;
  }
  return -1;
}

/** Returns nearest clear East Row cross-walkway Z between two points so West Row NPCs never clip walls. */
export function pickNearestResidentialAlleyZ(fromZ: number, toZ: number): number {
  const midZ = (fromZ + toZ) * 0.5;
  let best = RESIDENTIAL_ALLEYS_Z[0];
  let bestDist = Math.abs(midZ - best);
  for (let i = 1; i < RESIDENTIAL_ALLEYS_Z.length; i += 1) {
    const d = Math.abs(midZ - RESIDENTIAL_ALLEYS_Z[i]);
    if (d < bestDist) { bestDist = d; best = RESIDENTIAL_ALLEYS_Z[i]; }
  }
  return best;
}
