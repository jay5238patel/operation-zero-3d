import * as THREE from 'three';
import type { DynamicBoxCollider, OrientedBoxData } from '../player/PlayerCollision';
import type { PlaneState } from './PlanePhysics';

interface LocalPart {
  readonly ox: number;
  readonly oz: number;
  readonly hx: number;
  readonly hz: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * 3 solid oriented bounding box colliders for the parked Trainer Aeroplane:
 * - Fuselage & nose cowling (blocks walking/driving right through the body)
 * - Main high wings (10.2m span)
 * - Horizontal tail / nose landing gear footprint
 * Leaves a clear boarding zone on the left side beside the cockpit door (~2.4m..5.2m).
 */
const PLANE_PARTS: ReadonlyArray<LocalPart> = [
  { ox: 0, oz: 0.25, hx: 0.72, hz: 3.15, minY: 0, maxY: 2.85 },    // Fuselage + tail boom
  { ox: 0, oz: -0.55, hx: 4.95, hz: 0.78, minY: 1.45, maxY: 2.85 }, // High wings (player can crouch/walk close under outer wing, cars blocked)
  { ox: 0, oz: -0.15, hx: 1.45, hz: 0.36, minY: 0, maxY: 1.5 },     // Main landing gear legs
];

function makeObb(part: LocalPart): DynamicBoxCollider {
  const obb: OrientedBoxData = {
    cx: 0, cz: part.oz, cos: 1, sin: 0,
    halfW: part.hx, halfD: part.hz, minY: part.minY, maxY: part.maxY,
  };
  return { box: new THREE.Box3(), active: true, obb };
}

export class PlaneCollision {
  public readonly dynamicColliders: DynamicBoxCollider[];

  constructor() {
    this.dynamicColliders = PLANE_PARTS.map((p) => makeObb(p));
  }

  public sync(s: PlaneState, isBoarded: boolean): void {
    const active = !isBoarded && !s.airborne;
    const cosY = Math.cos(s.yaw);
    const sinY = Math.sin(s.yaw);

    for (let i = 0; i < this.dynamicColliders.length; i += 1) {
      const col = this.dynamicColliders[i];
      col.active = active;
      if (!active || !col.obb) continue;
      const p = PLANE_PARTS[i];
      // Local +Z rotates by +yaw around Y: wx = x + ox*cos + oz*sin, wz = z - ox*sin + oz*cos
      const wx = s.x + p.ox * cosY + p.oz * sinY;
      const wz = s.z - p.ox * sinY + p.oz * cosY;
      col.obb.cx = wx;
      col.obb.cz = wz;
      col.obb.cos = cosY;
      col.obb.sin = sinY;
      col.obb.halfW = p.hx;
      col.obb.halfD = p.hz;
      col.obb.minY = s.y + p.minY;
      col.obb.maxY = s.y + p.maxY;

      const extX = Math.abs(cosY) * p.hx + Math.abs(sinY) * p.hz;
      const extZ = Math.abs(sinY) * p.hx + Math.abs(cosY) * p.hz;
      col.box.min.set(wx - extX, s.y + p.minY, wz - extZ);
      col.box.max.set(wx + extX, s.y + p.maxY, wz + extZ);
    }
  }
}
