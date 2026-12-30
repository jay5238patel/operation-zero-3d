export interface ParkBenchDef {
  readonly x: number;
  readonly z: number;
  readonly backOffsetZ: number;
  readonly facingYaw: number; // NPC forward = +Z
}

export interface ParkBenchSeatSlot {
  readonly x: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly benchIndex: number;
}

/** Shared park bench definitions used by both TownZonesBuilder (geometry) and NPC seating slots. */
export const PARK_BENCHES: ReadonlyArray<ParkBenchDef> = [
  { x: -6.5, z: 29.0, backOffsetZ: -0.28, facingYaw: 0 },       // North-West bench, faces South (+Z) toward fountain
  { x: 6.5, z: 29.0, backOffsetZ: -0.28, facingYaw: 0 },        // North-East bench, faces South (+Z) toward fountain
  { x: -6.5, z: 35.0, backOffsetZ: 0.28, facingYaw: Math.PI },  // South-West bench, faces North (-Z) toward fountain
  { x: 6.5, z: 35.0, backOffsetZ: 0.28, facingYaw: Math.PI },   // South-East bench, faces North (-Z) toward fountain
];

export const PARK_BENCH_SEAT_Y = 0.46;

/** Two seated slots per bench (8 unique slots total) centered on the seat plank facing outward away from backrest. */
export const PARK_BENCH_SLOTS: ReadonlyArray<ParkBenchSeatSlot> = PARK_BENCHES.flatMap((b, benchIndex) => {
  const seatZ = b.z + (b.backOffsetZ > 0 ? -0.02 : 0.02);
  return [
    { x: b.x - 0.52, z: seatZ, facingYaw: b.facingYaw, benchIndex },
    { x: b.x + 0.52, z: seatZ, facingYaw: b.facingYaw, benchIndex },
  ];
});

/** Strictly one NPC per bench seat slot (8 unique seats total). */
const NPC_SEAT_INDEX: Record<string, number> = {
  npc_arjun: 0,
  npc_priya: 1,
  npc_vikram: 2,
  npc_ananya: 3,
  npc_karan: 4,
  npc_meena: 5,
  npc_rohan: 6,
  npc_suresh: 7,
};

/** Unique standing park spots for NPCs beyond the 8 bench seats so zero NPCs ever share a bench slot. */
const NPC_PARK_STAND_SPOTS: Record<string, { x: number; z: number; facingYaw: number }> = {
  npc_fatima: { x: -9.8, z: 31.8, facingYaw: Math.PI * 0.5 },
  npc_ravi: { x: 0.0, z: 27.6, facingYaw: 0 },
  npc_kabir: { x: 9.8, z: 31.8, facingYaw: -Math.PI * 0.5 },
};

export interface ParkSpotAssignment {
  readonly x: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly isSeated: boolean;
}

export function getBenchSeatForNpc(npcId: string, fallbackSlot: number): ParkBenchSeatSlot {
  const idx = NPC_SEAT_INDEX[npcId] ?? fallbackSlot;
  return PARK_BENCH_SLOTS[((idx % PARK_BENCH_SLOTS.length) + PARK_BENCH_SLOTS.length) % PARK_BENCH_SLOTS.length];
}

export function getParkSpotForNpc(npcId: string, fallbackSlot: number): ParkSpotAssignment {
  const stand = NPC_PARK_STAND_SPOTS[npcId];
  if (stand) return { x: stand.x, z: stand.z, facingYaw: stand.facingYaw, isSeated: false };
  const idx = NPC_SEAT_INDEX[npcId] ?? fallbackSlot;
  const seat = PARK_BENCH_SLOTS[((idx % PARK_BENCH_SLOTS.length) + PARK_BENCH_SLOTS.length) % PARK_BENCH_SLOTS.length];
  return { x: seat.x, z: seat.z, facingYaw: seat.facingYaw, isSeated: true };
}

