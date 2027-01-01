import * as THREE from 'three';
import { isInsideOffice, isInsideSafeHouse } from '../world/TownZones';
import type { NPCEntity } from './NPCMotion';

/**
 * Updates an NPC's ground shadow ellipse to align opposite the live Sun/Moon azimuth
 * and elongate realistically at dawn/dusk/sunset (near-zero GPU cost, zero extra shadow maps).
 */
export function updateNpcShadow(
  e: NPCEntity,
  lightDir: THREE.Vector3,
  isMoon: boolean,
): void {
  const sh = e.rig.shadow;
  if (e.sleepingPose) {
    sh.visible = false;
    return;
  }
  const indoors = isInsideSafeHouse(e.x, e.z) || isInsideOffice(e.x, e.z);
  if (indoors) {
    // Keep a subtle compact contact dot indoors where direct sunlight is blocked
    sh.visible = !e.seatedPose;
    sh.position.set(0, 0.056, 0);
    sh.scale.set(0.85, 0.85, 1);
    sh.rotation.set(-Math.PI / 2, 0, 0);
    return;
  }
  if (e.seatedPose) {
    sh.visible = false;
    return;
  }

  sh.visible = true;
  const lx = lightDir.x;
  const lz = lightDir.z;
  const ly = Math.max(0.18, lightDir.y);
  const horizLen = Math.hypot(lx, lz);
  const stretch = Math.min(3.15, Math.max(1.0, horizLen / ly * 0.95));

  // World-space shadow cast direction (opposite Sun/Moon)
  const dirX = horizLen > 0.001 ? -lx / horizLen : 0.7;
  const dirZ = horizLen > 0.001 ? -lz / horizLen : 0.7;

  // Convert world offset into NPC local frame (group is rotated by e.yaw around Y)
  const cosY = Math.cos(e.yaw);
  const sinY = Math.sin(e.yaw);
  const localX = dirX * cosY - dirZ * sinY;
  const localZ = dirX * sinY + dirZ * cosY;

  const offset = (stretch - 0.65) * 0.32;
  sh.position.set(localX * offset, 0.056, localZ * offset);
  // CircleGeometry lies in XY plane; Rx(-PI/2) * Rz(theta) maps local +Y to (-sin(theta), 0, -cos(theta))
  const localAngle = Math.atan2(-localX, -localZ);
  sh.rotation.set(-Math.PI / 2, 0, localAngle);
  sh.scale.set(0.86, stretch * 1.08, 1);

  const mat = sh.material as THREE.MeshBasicMaterial;
  mat.opacity = isMoon ? 0.16 : 0.28 + Math.max(0, 0.1 - ly * 0.08);
}
