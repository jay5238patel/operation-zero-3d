import type * as THREE from 'three';

export interface InteriorCullEntry {
  readonly group: THREE.Object3D;
  readonly doorX: number;
  readonly doorZ: number;
  readonly isOpen: () => boolean;
  readonly isPlayerInside: (px: number, pz: number) => boolean;
  lastVisible: boolean | null;
}

const DEFAULT_CULL_DIST = 35;

/**
 * Lazy distance-based interior culling manager for mobile FPS:
 * Hides interior furniture/prop groups inside closed houses, City Mall, and outer shops
 * whenever the player is >35m away AND the doorway is closed.
 */
export class InteriorCulling {
  private readonly entries: InteriorCullEntry[] = [];
  private readonly cullDistSq: number;

  constructor(cullDistanceMeters = DEFAULT_CULL_DIST) {
    this.cullDistSq = cullDistanceMeters * cullDistanceMeters;
  }

  public register(entry: Omit<InteriorCullEntry, 'lastVisible'>): void {
    this.entries.push({ ...entry, lastVisible: null });
  }

  public update(playerPos: THREE.Vector3): void {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (let i = 0; i < this.entries.length; i += 1) {
      const e = this.entries[i];
      const dx = px - e.doorX;
      const dz = pz - e.doorZ;
      const nearOrOpen = (dx * dx + dz * dz <= this.cullDistSq) || e.isOpen() || e.isPlayerInside(px, pz);
      if (e.lastVisible !== nearOrOpen) {
        e.lastVisible = nearOrOpen;
        e.group.visible = nearOrOpen;
      }
    }
  }

  public getRegisteredCount(): number {
    return this.entries.length;
  }

  public getVisibleCount(): number {
    let n = 0;
    for (let i = 0; i < this.entries.length; i += 1) {
      if (this.entries[i].group.visible) n += 1;
    }
    return n;
  }

  public dispose(): void {
    this.entries.length = 0;
  }
}
