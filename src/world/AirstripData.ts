/** Shared geometry, runway, hangar, airspace, and playable-world bounds for Piece #8 Training Airstrip. */
export const AIRSTRIP = {
  // Connector road running straight South from Town East Avenue SE intersection (x=20, z=20)
  roadCenterX: 20.0,
  roadHalfWidth: 3.1,
  roadStartZ: 23.1,
  roadEndZ: 64.0,

  // Paved tarmac Apron & Taxiway North of Runway
  apronMinX: -24.0,
  apronMaxX: 44.0,
  apronMinZ: 64.0,
  apronMaxZ: 97.0,

  // 200m × 16m straight East-West Asphalt Runway (headings 09 West->East, 27 East->West)
  runwayMinX: -90.0,
  runwayMaxX: 110.0,
  runwayMinZ: 97.0,
  runwayMaxZ: 113.0,
  runwayCenterX: 10.0,
  runwayCenterZ: 105.0,
  runwayLength: 200.0,
  runwayWidth: 16.0,
  threshold09X: -82.0,
  threshold27X: 102.0,

  // Walk-in Open Steel Hangar on North side of Apron (open front bay faces South +Z)
  hangarCenterX: -10.0,
  hangarCenterZ: 72.0,
  hangarWidth: 18.0,
  hangarDepth: 12.0,
  hangarHeight: 7.4,

  windsockPos: { x: -20.5, z: 92.5 },
  signPos: { x: 25.6, z: 62.2 },
} as const;

export const FLIGHT_SCHOOL_ZONE = {
  x: -10.0,
  z: 82.0,
  radius: 4.0,
} as const;

// yaw = -PI/2 faces East (+X) down the apron toward taxiway & runway
export const PLANE_SPAWN = {
  x: 16.0,
  z: 84.0,
  yaw: -Math.PI * 0.5,
} as const;

export const RUNWAY_START_09 = {
  x: -78.0,
  z: 105.0,
  yaw: -Math.PI * 0.5,
} as const;

import { UNIFIED_AIRSPACE_BOUNDS, UNIFIED_SAVED_WORLD_BOUNDS } from './WorldBounds';

export const AIRSPACE_BOUNDS = UNIFIED_AIRSPACE_BOUNDS;
export const SAVED_WORLD_BOUNDS = UNIFIED_SAVED_WORLD_BOUNDS;

