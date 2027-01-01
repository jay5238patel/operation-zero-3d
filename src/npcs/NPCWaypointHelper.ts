import { OFFICE_STAIR_BOTTOM_WP, OFFICE_STAIR_TOP_WP } from '../world/OfficeStairs';
import { pickNearestResidentialAlleyZ, RESIDENTIAL_LANE_X } from '../world/ResidentialLayout';
import {
  findHouseIndexAt,
  getHouseDoorPoints,
  isInsideOffice,
  OFFICE_DOOR_IN,
  OFFICE_DOOR_OUT,
  pickZoneCorridorWaypoint,
  type ZonePoint,
} from '../world/TownZones';

/** Selects the next clear navigation waypoint through house doors, residential alleys, corridors, and Office stairs. */
export function pickNpcNavWaypoint(
  x: number,
  y: number,
  z: number,
  target: ZonePoint & { y?: number },
  officeOpen: boolean,
): ZonePoint {
  const fromHouse = findHouseIndexAt(x, z);
  const toHouse = findHouseIndexAt(target.x, target.z);

  if (fromHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(fromHouse);
    if (Math.abs(z - door.doorZ) > 0.65 && x < door.inside.x + 0.6) return door.inside;
    return door.out;
  }

  if (toHouse >= 0 && fromHouse !== toHouse) {
    const door = getHouseDoorPoints(toHouse);
    if (x <= door.out.x + 0.3 && Math.abs(z - door.doorZ) <= 0.85 && x > door.inside.x) return door.inside;
    // Crossing East Row (x=-40.3..-33.7) to reach West Row (x=-52): use clear 4.6m cross-alley
    if (door.out.x < -41.5 && x > -33.2) {
      const alleyZ = pickNearestResidentialAlleyZ(z, door.out.z);
      if (Math.abs(z - alleyZ) > 1.0) return { x: -30.5, z: alleyZ };
      return { x: RESIDENTIAL_LANE_X, z: alleyZ };
    }
    if (door.out.x < -41.5 && x > -41.5 && Math.abs(z - door.out.z) > 1.2) {
      return { x: RESIDENTIAL_LANE_X, z: pickNearestResidentialAlleyZ(z, door.out.z) };
    }
    return pickZoneCorridorWaypoint(x, z, door.out.x, door.out.z) ?? door.out;
  }

  // Exiting West Row toward East / Core Town: align to nearest 4.6m cross-alley
  if (x < -41.5 && target.x > -33.2) {
    const alleyZ = pickNearestResidentialAlleyZ(z, target.z);
    if (Math.abs(z - alleyZ) > 1.0) return { x: RESIDENTIAL_LANE_X, z: alleyZ };
    return { x: -30.5, z: alleyZ };
  }
  if (x >= -41.5 && x < -33.2 && target.x > -30.5 && fromHouse < 0) {
    return { x: -30.5, z: pickNearestResidentialAlleyZ(z, target.z) };
  }

  const fromIn = isInsideOffice(x, z);
  const toIn = isInsideOffice(target.x, target.z);
  const on2F = fromIn && y >= 2.15;
  const target2F = toIn && (target.y ?? 0) >= 2.15;

  if (!fromIn && toIn) {
    if (!officeOpen) return OFFICE_DOOR_OUT;
    if (x >= 29.2 && Math.abs(z - 6.0) <= 0.85) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  if (on2F && !target2F) {
    if (x > 33.8 && z < 13.35) return { x: 34.4, z: 13.75 };
    if (z > 13.15 && x > 33.1) return OFFICE_STAIR_TOP_WP;
    return OFFICE_STAIR_BOTTOM_WP;
  }

  if (on2F && target2F && x < 33.8 && z < 14.5) {
    if (z < 13.3) return OFFICE_STAIR_TOP_WP;
    return { x: 34.4, z: 13.75 };
  }

  if (fromIn && !on2F && target2F) {
    if (x > 34.0 && Math.abs(z - 6.0) < 3.0) return { x: 33.9, z: 6.2 };
    if (x > 33.5 || z < 6.8) return OFFICE_STAIR_BOTTOM_WP;
    return OFFICE_STAIR_TOP_WP;
  }

  if (fromIn && !toIn) {
    if (x > 36.2 && Math.abs(z - 6.0) < 2.3) return { x: 37.1, z: z < 6.0 ? 2.8 : 9.2 };
    if (x > 34.2) return { x: 33.9, z: z < 6.0 ? 2.8 : 9.2 };
    if (x > 32.2 && Math.abs(z - 6.0) > 0.75) return OFFICE_DOOR_IN;
    return OFFICE_DOOR_OUT;
  }

  if (fromIn && toIn && !on2F && !target2F) {
    if (x < 36.4 && target.x > 36.1 && Math.abs(target.z - 6.0) < 2.2) {
      if (x < 34.8 && z > 3.3 && z < 8.7) return { x: 33.8, z: 2.8 };
      return { x: 37.1, z: z < 6.0 ? 2.8 : 9.2 };
    }
    if (x < 34.6 && target.x > 36.1) {
      const sideZ = target.z < 6.0 ? 2.8 : 9.2;
      if (Math.abs(z - sideZ) > 0.75) return { x: 33.9, z: sideZ };
      return { x: 37.1, z: sideZ };
    }
  }

  // Route cleanly through Public Park perimeter fence gates (4.4m wide; z=30.6 clears tree trunks at ±13.5, 32.0)
  const inParkNow = x > -16.8 && x < 16.8 && z > 23.7 && z < 40.3;
  const toPark = target.x > -16.8 && target.x < 16.8 && target.z > 23.7 && target.z < 40.3;
  if (inParkNow && !toPark) {
    if (target.x < -16.8 && (x > -11.8 || Math.abs(z - 30.6) > 0.9)) return { x: -11.8, z: 30.6 };
    if (target.x < -16.8) return { x: -18.5, z: 30.6 };
    if (target.x > 16.8 && (x < 11.8 || Math.abs(z - 30.6) > 0.9)) return { x: 11.8, z: 30.6 };
    if (target.x > 16.8) return { x: 18.5, z: 30.6 };
    if (Math.abs(x) > 1.3) return { x: 0, z: 27.6 };
    return { x: 0, z: 22.0 };
  }
  if (!inParkNow && toPark) {
    if (x < -16.8) return Math.abs(z - 30.6) > 1.0 ? { x: -18.5, z: 30.6 } : { x: -15.2, z: 30.6 };
    if (x > 16.8) return Math.abs(z - 30.6) > 1.0 ? { x: 18.5, z: 30.6 } : { x: 15.2, z: 30.6 };
    if (Math.abs(x) > 1.5 && z < 23.8) return { x: 0, z: 22.0 };
    if (z <= 23.8) return { x: 0, z: 26.8 };
    if (z >= 40.2) return Math.abs(x) > 1.5 ? { x: 0, z: 42.0 } : { x: 0, z: 37.5 };
  }

  return pickZoneCorridorWaypoint(x, z, target.x, target.z) ?? target;
}
