import * as THREE from 'three';
import type { DynamicBoxCollider } from '../player/PlayerCollision';

const OBSTACLE_PADDING = 0.28;

/** Ray-vs-AABB camera obstruction sweep with zero per-frame allocations. */
export class CameraCollision {
  private readonly rayDir = new THREE.Vector3();
  private slabMin = 0;
  private slabMax = 0;

  public computeFraction(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    obstacles: readonly THREE.Box3[],
    dynamicBoxes: readonly DynamicBoxCollider[],
    indoors: boolean,
    isAiming: boolean,
  ): number {
    this.rayDir.subVectors(target, origin);
    if (this.rayDir.lengthSq() < 1e-6) return 1;
    let closest = 1;
    for (let i = 0; i < obstacles.length; i += 1) {
      closest = this.testBox(origin, obstacles[i], closest);
    }
    for (let i = 0; i < dynamicBoxes.length; i += 1) {
      if (dynamicBoxes[i].active) {
        closest = this.testBox(origin, dynamicBoxes[i].box, closest);
      }
    }
    return indoors ? Math.max(closest, 0.06) : Math.max(closest, isAiming ? 0.25 : 0.16);
  }

  private testBox(origin: THREE.Vector3, box: THREE.Box3, closest: number): number {
    let tMin = 0;
    let tMax = 1;
    if (!this.slabAxis(origin.x, this.rayDir.x, box.min.x - OBSTACLE_PADDING, box.max.x + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.y, this.rayDir.y, box.min.y - OBSTACLE_PADDING, box.max.y + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    if (!this.slabAxis(origin.z, this.rayDir.z, box.min.z - OBSTACLE_PADDING, box.max.z + OBSTACLE_PADDING)) return closest;
    if (this.slabMin > tMin) tMin = this.slabMin;
    if (this.slabMax < tMax) tMax = this.slabMax;
    return tMin <= tMax && tMin > 0 && tMin < closest ? tMin : closest;
  }

  private slabAxis(o: number, d: number, min: number, max: number): boolean {
    if (Math.abs(d) < 1e-6) {
      if (o < min || o > max) return false;
      this.slabMin = 0;
      this.slabMax = 1;
      return true;
    }
    const t1 = (min - o) / d;
    const t2 = (max - o) / d;
    this.slabMin = t1 <= t2 ? t1 : t2;
    this.slabMax = t1 <= t2 ? t2 : t1;
    return true;
  }
}
