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

export const AIRSPACE_BOUNDS = {
  minX: -280,
  maxX: 280,
  minZ: -240,
  maxZ: 280,
  maxY: 160,
  warnMargin: 28,
} as const;

export const SAVED_WORLD_BOUNDS = {
  minX: -92,
  maxX: 122,
  minZ: -84,
  maxZ: 114,
} as const;

const CITY_HALF = 49.2;
const ROAD_MIN_X = AIRSTRIP.roadCenterX - AIRSTRIP.roadHalfWidth + 0.15;
const ROAD_MAX_X = AIRSTRIP.roadCenterX + AIRSTRIP.roadHalfWidth - 0.15;

/**
 * Checks whether (x, z) falls inside the South airstrip corridor (connector road, apron, or runway).
 * If so, clamps seamlessly without teleporting and returns true.
 */
export function tryClampToAirstripZone(
  x: number,
  z: number,
  radius: number,
  out: { x: number; z: number },
): boolean {
  const a = AIRSTRIP;
  const roadLo = ROAD_MIN_X + radius;
  const roadHi = ROAD_MAX_X - radius;

  // On the runway band (z >= apronMaxZ - margin)
  if (z >= a.apronMaxZ - 0.5 && x >= a.runwayMinX - 2 && x <= a.runwayMaxX + 2) {
    let tx = Math.max(a.runwayMinX + radius, Math.min(a.runwayMaxX - radius, x));
    let tz = Math.min(a.runwayMaxZ - radius, z);
    // Prevent clipping straight North off the runway shoulder outside the apron width
    if (tz < a.apronMaxZ + radius && (tx < a.apronMinX + radius || tx > a.apronMaxX - radius)) {
      tz = a.apronMaxZ + radius;
    }
    out.x = tx;
    out.z = tz;
    return true;
  }

  // On the apron band (z in [apronMinZ..apronMaxZ])
  if (z >= a.apronMinZ - 0.5 && z < a.apronMaxZ - 0.5 && x >= a.apronMinX - 2 && x <= a.apronMaxX + 2) {
    let tx = Math.max(a.apronMinX + radius, Math.min(a.apronMaxX - radius, x));
    let tz = z;
    // North edge of apron only opens onto the connector road
    if (tz < a.apronMinZ + radius && (tx < roadLo || tx > roadHi)) {
      tz = a.apronMinZ + radius;
    }
    out.x = tx;
    out.z = tz;
    return true;
  }

  // Connector road linking Town SE intersection (z=20/49.2) straight South to apron (z=64)
  if (z > CITY_HALF - radius && z < a.apronMinZ - 0.5) {
    if (x >= ROAD_MIN_X - 1.5 && x <= ROAD_MAX_X + 1.5) {
      out.x = Math.max(roadLo, Math.min(roadHi, x));
      out.z = z;
      return true;
    }
  }

  // Crossing out of town South border into connector road
  if (z >= CITY_HALF - radius - 1.2 && z <= CITY_HALF - radius && x >= roadLo && x <= roadHi) {
    out.x = x;
    out.z = z;
    return true;
  }

  return false;
}
