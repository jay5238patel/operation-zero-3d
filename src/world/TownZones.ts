export type TownZoneId = 'houses' | 'office' | 'park' | 'market';

export interface ZonePoint {
  readonly x: number;
  readonly z: number;
}

export interface TownZoneDef {
  readonly id: TownZoneId;
  readonly label: string;
  readonly shortLabel: string;
  readonly color: string;
  readonly fillRgba: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly centerX: number;
  readonly centerZ: number;
}

export const TOWN_ZONES: ReadonlyArray<TownZoneDef> = [
  {
    id: 'houses',
    label: 'Residential Houses',
    shortLabel: 'HOUSES',
    color: '#d98a6c',
    fillRgba: 'rgba(217, 138, 108, 0.18)',
    minX: -43,
    maxX: -25,
    minZ: -8,
    maxZ: 38,
    centerX: -34,
    centerZ: 15,
  },
  {
    id: 'office',
    label: 'Office Complex',
    shortLabel: 'OFFICE',
    color: '#5ca7e6',
    fillRgba: 'rgba(92, 167, 230, 0.2)',
    minX: 23,
    maxX: 43,
    minZ: -7,
    maxZ: 25,
    centerX: 33,
    centerZ: 8,
  },
  {
    id: 'park',
    label: 'Public Park',
    shortLabel: 'PARK',
    color: '#5ec478',
    fillRgba: 'rgba(94, 196, 120, 0.2)',
    minX: -18,
    maxX: 18,
    minZ: 23,
    maxZ: 41,
    centerX: 0,
    centerZ: 32,
  },
  {
    id: 'market',
    label: 'Market Square',
    shortLabel: 'MARKET',
    color: '#f0b650',
    fillRgba: 'rgba(240, 182, 80, 0.18)',
    minX: -19,
    maxX: 19,
    minZ: -41,
    maxZ: -23,
    centerX: 0,
    centerZ: -32,
  },
];

/** House centers (solid 6x4.2x6.5 buildings sit behind their east-facing doors). */
export const HOUSE_SLOTS: ReadonlyArray<{ x: number; z: number; roofColor: number; wallColor: number }> = [
  { x: -37, z: -2, roofColor: 0x8b4537, wallColor: 0xe4d7c5 },
  { x: -37, z: 9, roofColor: 0x5c6f7e, wallColor: 0xd9e0df },
  { x: -37, z: 20, roofColor: 0x9b5a3c, wallColor: 0xe7dec8 },
  { x: -37, z: 31, roofColor: 0x4f6d5a, wallColor: 0xdfe3d5 },
];

/** Clear front-door outer approach waypoints for each residential house (0..3). */
export const HOME_WAYPOINTS: ReadonlyArray<ZonePoint> = [
  { x: -32.1, z: -2 },
  { x: -32.1, z: 9 },
  { x: -32.1, z: 20 },
  { x: -32.1, z: 31 },
];

export interface BedSleepSpot {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly yaw: number;
}

export function getHouseDoorPoints(homeIndex: number): { out: ZonePoint; inside: ZonePoint; doorX: number; doorZ: number } {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  return {
    out: { x: h.x + 4.9, z: h.z },
    inside: { x: h.x + 1.55, z: h.z },
    doorX: h.x + 3.16,
    doorZ: h.z,
  };
}

/** Three distinct sleeping spots inside each house (BedSW, BedNW, and floor CotSE). */
export function getHouseBedSpot(homeIndex: number, bedSlot: number): BedSleepSpot {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  const slot = bedSlot % 3;
  if (slot === 0) return { x: h.x - 1.55, z: h.z + 2.05, y: 0.72, yaw: Math.PI / 2 };
  if (slot === 1) return { x: h.x - 1.55, z: h.z - 2.05, y: 0.72, yaw: Math.PI / 2 };
  return { x: h.x + 1.75, z: h.z + 2.05, y: 0.28, yaw: Math.PI / 2 };
}

/** Standing/relaxing spots inside each house clear of beds, cot, table, and doorway aisle. */
export function getHouseRelaxSpot(homeIndex: number, slot: number): ZonePoint {
  const h = HOUSE_SLOTS[((homeIndex % HOUSE_SLOTS.length) + HOUSE_SLOTS.length) % HOUSE_SLOTS.length];
  const s = slot % 3;
  if (s === 0) return { x: h.x + 0.72, z: h.z - 1.1 };
  if (s === 1) return { x: h.x + 0.72, z: h.z + 0.85 };
  return { x: h.x - 0.48, z: h.z - 0.15 };
}

export function findHouseIndexAt(x: number, z: number): number {
  for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
    const h = HOUSE_SLOTS[i];
    if (x >= h.x - 3.15 && x <= h.x + 3.05 && z >= h.z - 3.05 && z <= h.z + 3.05) return i;
  }
  return -1;
}

/** Spaced courtyard spots outside the Office Complex entrance (used before opening hours). */
export const OFFICE_COURTYARD_WAYPOINTS: ReadonlyArray<ZonePoint> = [
  { x: 27.2, z: 2.2 },
  { x: 28.4, z: 4.4 },
  { x: 27.6, z: 6.2 },
  { x: 28.4, z: 8.0 },
  { x: 27.2, z: 10.2 },
];

export interface OfficeSeatWaypoint extends ZonePoint {
  readonly y: number;
  readonly facingYaw: number;
  readonly isSeated: boolean;
}

/** Indoor Office Complex seated desk chairs across BOTH Ground (y=0.09) and 2nd Floor (y=3.60). NPC forward = +Z. */
export const OFFICE_WAYPOINTS: ReadonlyArray<OfficeSeatWaypoint> = [
  { x: 39.25, z: 0.05, y: 0.09, facingYaw: Math.PI, isSeated: true },         // Arjun — 1F Desk 0 facing monitor (-Z)
  { x: 39.25, z: 2.45, y: 0.09, facingYaw: Math.PI, isSeated: true },         // Priya — 1F Desk 1 facing monitor (-Z)
  { x: 36.2, z: 0.75, y: 3.6, facingYaw: Math.PI, isSeated: true },           // Vikram — 2F Executive Desk facing (-Z)
  { x: 36.72, z: 5.4, y: 0.09, facingYaw: -Math.PI * 0.5, isSeated: true },   // Ananya — 1F Reception facing visitors (-X)
  { x: 39.3, z: 6.85, y: 3.6, facingYaw: Math.PI, isSeated: true },           // Karan — 2F Desk 1 facing monitor (-Z)
];

/** Idle facing yaw (radians) at each Office workstation so staff face their desks or visitors. */
export const OFFICE_WORK_FACINGS: ReadonlyArray<number> = [
  Math.PI,
  Math.PI,
  Math.PI,
  -Math.PI * 0.5,
  Math.PI,
];

export const OFFICE_DOOR_OUT: ZonePoint = { x: 29.8, z: 6.0 };
export const OFFICE_DOOR_IN: ZonePoint = { x: 32.8, z: 6.0 };

export function isInsideOffice(x: number, z: number): boolean {
  return x >= 31.35 && x <= 41.55 && z >= -2.78 && z <= 14.78;
}

export function isInsideSafeHouse(x: number, z: number): boolean {
  return findHouseIndexAt(x, z) >= 0;
}

/** Clear stall fronts inside Market Square (slot 3 replaced by MarketCafeteria). */
export const MARKET_SLOTS: ReadonlyArray<{ x: number; z: number; awningColor: number }> = [
  { x: -13, z: -36.5, awningColor: 0xd45b4e },
  { x: -4.5, z: -36.5, awningColor: 0x3b8fb5 },
  { x: 4.5, z: -36.5, awningColor: 0x4da368 },
  { x: 13, z: -36.5, awningColor: 0xd99634 },
];

/** Vendor positions strictly BEHIND stall counters (z=-38.35), facing outward toward plaza (+Z, NPC yaw=0). */
export const MARKET_VENDOR_WAYPOINTS: ReadonlyArray<ZonePoint & { facingYaw: number }> = [
  { x: -14.1, z: -38.35, facingYaw: 0 }, // Meena — Stall 0 Left
  { x: -11.9, z: -38.35, facingYaw: 0 }, // Rohan — Stall 0 Right
  { x: -4.5, z: -38.35, facingYaw: 0 },  // Fatima — Stall 1
  { x: 4.5, z: -38.35, facingYaw: 0 },   // Suresh — Stall 2
];

/** 11 unique non-overlapping plaza spots in Market Square (each >= 2.1m apart, clear of stalls & cafeteria tables). */
export const MARKET_WAYPOINTS: ReadonlyArray<ZonePoint & { facingYaw?: number }> = [
  { x: -14.2, z: -33.2, facingYaw: Math.PI },
  { x: -11.6, z: -33.2, facingYaw: Math.PI },
  { x: -5.8, z: -33.2, facingYaw: Math.PI },
  { x: -3.1, z: -33.2, facingYaw: Math.PI },
  { x: 3.1, z: -33.2, facingYaw: Math.PI },
  { x: 5.9, z: -33.2, facingYaw: Math.PI },
  { x: 12.6, z: -34.2, facingYaw: Math.PI },
  { x: -12.0, z: -28.0, facingYaw: Math.PI * 0.2 },
  { x: -7.5, z: -27.0, facingYaw: 0 },
  { x: -2.0, z: -27.5, facingYaw: -Math.PI * 0.15 },
  { x: 4.5, z: -27.2, facingYaw: 0 },
];

/** Clear benches/paths inside Public Park (offset away from bench seats and fountain rim). */
export const PARK_WAYPOINTS: ReadonlyArray<ZonePoint> = [
  { x: -9.5, z: 27.2 },
  { x: -6.5, z: 33.4 },
  { x: 0.0, z: 26.2 },
  { x: 6.5, z: 33.4 },
  { x: 9.5, z: 27.2 },
];

/** Open walkway transit hub on the outer yard ring to avoid central obstacles. */
export function pickZoneCorridorWaypoint(fromX: number, fromZ: number, toX: number, toZ: number): ZonePoint | null {
  const crossX = (fromX < -18 && toX > 18) || (fromX > 18 && toX < -18);
  const crossZ = (fromZ < -20 && toZ > 20) || (fromZ > 20 && toZ < -20);
  if (crossX && Math.abs(fromZ) < 18 && Math.abs(toZ) < 18) {
    return { x: 0, z: fromZ + toZ >= 0 ? 20 : -20 };
  }
  if (crossZ && Math.abs(fromX) < 18 && Math.abs(toX) < 18) {
    return { x: fromX + toX >= 0 ? 20 : -20, z: 0 };
  }
  return null;
}
