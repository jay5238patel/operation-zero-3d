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

/** Deterministic unique slot index per NPC id so up to 8 park visitors never share the same seat. */
const NPC_SEAT_INDEX: Record<string, number> = {
  npc_arjun: 0,
  npc_priya: 1,
  npc_vikram: 2,
  npc_ananya: 3,
  npc_karan: 4,
  npc_meena: 5,
  npc_rohan: 6,
  npc_suresh: 7,
  npc_fatima: 3,
  npc_ravi: 2,
  npc_kabir: 7,
};

export function getBenchSeatForNpc(npcId: string, fallbackSlot: number): ParkBenchSeatSlot {
  const idx = NPC_SEAT_INDEX[npcId] ?? fallbackSlot;
  return PARK_BENCH_SLOTS[((idx % PARK_BENCH_SLOTS.length) + PARK_BENCH_SLOTS.length) % PARK_BENCH_SLOTS.length];
}
