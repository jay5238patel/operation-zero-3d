import type { NPCEntity } from './NPCMotion';

const MIN_NPC_SEPARATION = 0.86;
const MIN_NPC_SEP_SQ = MIN_NPC_SEPARATION * MIN_NPC_SEPARATION;
const YARD_LIMIT = 46;

/**
 * Lightweight pairwise NPC-to-NPC cylinder separation so walking or standing NPCs
 * smoothly push apart and never merge into a single body (day or night).
 * Sleeping NPCs and cross-floor pairs are skipped; seated NPCs are anchored in place.
 */
export function separateNpcs(entities: readonly NPCEntity[]): void {
  const n = entities.length;
  for (let i = 0; i < n; i += 1) {
    const a = entities[i];
    if (a.sleepingPose) continue;
    for (let j = i + 1; j < n; j += 1) {
      const b = entities[j];
      if (b.sleepingPose) continue;
      if (Math.abs(a.y - b.y) > 0.85) continue;
      if (a.seatedPose && b.seatedPose) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dSq = dx * dx + dz * dz;
      if (dSq >= MIN_NPC_SEP_SQ) continue;

      const dist = dSq > 1e-6 ? Math.sqrt(dSq) : 0;
      const overlap = MIN_NPC_SEPARATION - dist;
      const nx = dist > 1e-6 ? dx / dist : (i % 2 === 0 ? 1 : -1);
      const nz = dist > 1e-6 ? dz / dist : 0;

      if (a.seatedPose) {
        b.x = clampYard(b.x + nx * overlap);
        b.z = clampYard(b.z + nz * overlap);
      } else if (b.seatedPose) {
        a.x = clampYard(a.x - nx * overlap);
        a.z = clampYard(a.z - nz * overlap);
      } else {
        const half = overlap * 0.5;
        a.x = clampYard(a.x - nx * half);
        a.z = clampYard(a.z - nz * half);
        b.x = clampYard(b.x + nx * half);
        b.z = clampYard(b.z + nz * half);
      }
    }
  }
}

function clampYard(v: number): number {
  return v < -YARD_LIMIT ? -YARD_LIMIT : v > YARD_LIMIT ? YARD_LIMIT : v;
}

/** Non-lethal melee check in front of player; staggers & nudges the nearest hit NPC back smoothly. */
export function tryNpcMeleeHit(
  entities: readonly NPCEntity[],
  px: number,
  py: number,
  pz: number,
  fwdX: number,
  fwdZ: number,
  reach: number,
  minDot: number,
): boolean {
  let bestIdx = -1;
  let bestDistSq = reach * reach;
  for (let i = 0; i < entities.length; i += 1) {
    const e = entities[i];
    if (e.sleepingPose || Math.abs(e.y - py) > 1.2) continue;
    const dx = e.x - px;
    const dz = e.z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq > bestDistSq || dSq < 1e-4) continue;
    const dist = Math.sqrt(dSq);
    const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
    if (dot < minDot) continue;
    bestDistSq = dSq;
    bestIdx = i;
  }
  if (bestIdx < 0) return false;
  const target = entities[bestIdx];
  const dx = target.x - px;
  const dz = target.z - pz;
  const dist = Math.hypot(dx, dz) || 1;
  if (!target.seatedPose) {
    target.x = clampYard(target.x + (dx / dist) * 0.65);
    target.z = clampYard(target.z + (dz / dist) * 0.65);
    target.yaw = Math.atan2(-dx, -dz);
  }
  target.staggerTimer = 0.55;
  return true;
}

