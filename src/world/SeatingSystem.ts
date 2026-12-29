import type * as THREE from 'three';
import { CAFE_CHAIR_SLOTS } from './MarketCafeteria';
import { PARK_BENCH_SLOTS } from './ParkBenchSlots';

export interface PlayerSeatSlot {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly floorY: number;
  readonly playerYaw: number; // PlayerModel forward is -Z
  readonly exitX: number;
  readonly exitZ: number;
}

const SEAT_REACH_SQ = 1.85 * 1.85;
const NPC_OCCUPY_SQ = 0.55 * 0.55;

function buildAllSeats(): PlayerSeatSlot[] {
  const seats: PlayerSeatSlot[] = [];
  for (let i = 0; i < PARK_BENCH_SLOTS.length; i += 1) {
    const s = PARK_BENCH_SLOTS[i];
    const fwdX = Math.sin(s.facingYaw);
    const fwdZ = Math.cos(s.facingYaw);
    seats.push({
      id: `park_bench_${i}`,
      label: 'Park Bench',
      x: s.x,
      z: s.z,
      floorY: 0,
      playerYaw: s.facingYaw + Math.PI,
      exitX: s.x + fwdX * 0.88,
      exitZ: s.z + fwdZ * 0.88,
    });
  }
  for (let i = 0; i < CAFE_CHAIR_SLOTS.length; i += 1) {
    const c = CAFE_CHAIR_SLOTS[i];
    seats.push({
      id: c.id,
      label: c.label,
      x: c.x,
      z: c.z,
      floorY: c.floorY,
      playerYaw: c.npcFacingYaw + Math.PI,
      exitX: c.exitX,
      exitZ: c.exitZ,
    });
  }
  return seats;
}

export const ALL_PLAYER_SEATS: ReadonlyArray<PlayerSeatSlot> = buildAllSeats();

/** Finds the closest unoccupied Park Bench or Cafeteria Chair seat slot within reach on the same floor. */
export function findNearestAvailableSeat(
  playerPos: THREE.Vector3,
  isNpcAt: (x: number, z: number, floorY: number, radiusSq: number) => boolean,
): PlayerSeatSlot | null {
  let best: PlayerSeatSlot | null = null;
  let bestDistSq = SEAT_REACH_SQ;
  for (let i = 0; i < ALL_PLAYER_SEATS.length; i += 1) {
    const s = ALL_PLAYER_SEATS[i];
    if (Math.abs(s.floorY - playerPos.y) > 0.85) continue;
    const dx = playerPos.x - s.x;
    const dz = playerPos.z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > bestDistSq) continue;
    if (isNpcAt(s.x, s.z, s.floorY, NPC_OCCUPY_SQ)) continue;
    bestDistSq = dSq;
    best = s;
  }
  return best;
}
