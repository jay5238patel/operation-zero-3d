import { tryClampToAirstripZone } from './AirstripData';

export interface TrackParkingBay {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly color: number;
}

/** Shared geometry & world-bound constants for the Out-of-City Driving Practice Track (East of Driving Yard). */
export const DRIVING_TRACK = {
  centerX: 92.0,
  centerZ: -20.0,
  straightHalfLen: 34.0, // straight Z from -54 to +14 (68m)
  curveRadius: 22.0,     // centerline turn radius
  roadWidth: 14.0,       // innerR = 15m, outerR = 29m
  innerRadius: 15.0,
  outerRadius: 29.0,
  northCenterZ: -54.0,
  southCenterZ: 14.0,
  westLineX: 70.0,
  eastLineX: 114.0,
  minX: 63.0,
  maxX: 121.0,
  minZ: -83.0,
  maxZ: 43.0,
  // Highway exit ramp joining NE Driving Yard (x=42.6) directly into track West straight (x=70)
  rampStartX: 42.6,
  rampEndX: 70.0,
  rampCenterZ: -20.0,
  rampHalfWidth: 5.0,
  signPos: { x: 44.6, z: -27.5 },
} as const;

export const TRACK_SLALOM_CONES: ReadonlyArray<readonly [number, number]> = [
  [70.0, -9.0],
  [70.0, -3.5],
  [70.0, 2.0],
  [70.0, 7.5],
  [70.0, 13.0],
];

export const TRACK_PARKING_APRON = {
  centerX: 84.5,
  centerZ: -5.0,
  width: 16.0,
  depth: 18.0,
} as const;

export const TRACK_PARKING_BAYS: ReadonlyArray<TrackParkingBay> = [
  { x: 87.5, z: -10.5, w: 6.2, d: 3.3, color: 0xf2f5f7 },
  { x: 87.5, z: -5.0, w: 6.2, d: 3.3, color: 0xf5b942 },
  { x: 87.5, z: 0.5, w: 6.2, d: 3.3, color: 0x38d39f },
];

const CITY_HALF = 49.2;
const RAMP_MIN_Z = DRIVING_TRACK.rampCenterZ - DRIVING_TRACK.rampHalfWidth + 0.15;
const RAMP_MAX_Z = DRIVING_TRACK.rampCenterZ + DRIVING_TRACK.rampHalfWidth - 0.15;

function clampTrackOval(nx: number, nz: number, radius: number, allowRampWest: boolean, out: { x: number; z: number }): void {
  let tx = Math.min(DRIVING_TRACK.maxX - radius, nx);
  if (!allowRampWest) tx = Math.max(DRIVING_TRACK.minX + radius, tx);
  let tz = Math.max(DRIVING_TRACK.minZ + radius, Math.min(DRIVING_TRACK.maxZ - radius, nz));

  if (tz < DRIVING_TRACK.northCenterZ || tz > DRIVING_TRACK.southCenterZ) {
    const cz = tz < DRIVING_TRACK.northCenterZ ? DRIVING_TRACK.northCenterZ : DRIVING_TRACK.southCenterZ;
    const dx = tx - DRIVING_TRACK.centerX;
    const dz = tz - cz;
    const maxR = DRIVING_TRACK.outerRadius - radius;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      tx = DRIVING_TRACK.centerX + (dx / d) * maxR;
      tz = cz + (dz / d) * maxR;
    }
  }
  out.x = tx;
  out.z = tz;
}

/** Clamps planar (x, z) smoothly across Town [-49.2..49.2], Highway Ramp, and Out-of-City Driving Track. */
export function clampToPlayableWorld(
  x: number,
  z: number,
  radius: number,
  out: { x: number; z: number },
): void {
  if (tryClampToAirstripZone(x, z, radius, out)) return;

  const cityLim = CITY_HALF - radius;
  const trackMinX = DRIVING_TRACK.minX + radius;
  const rampLo = RAMP_MIN_Z + radius;
  const rampHi = RAMP_MAX_Z - radius;
  const inRampCorridorZ = z >= rampLo && z <= rampHi;
  const midGapX = (cityLim + trackMinX) * 0.5;

  if (inRampCorridorZ) {
    const nx = Math.max(-cityLim, Math.min(DRIVING_TRACK.maxX - radius, x));
    if (nx > trackMinX) {
      clampTrackOval(nx, z, radius, true, out);
    } else {
      out.x = nx;
      out.z = z;
    }
    return;
  }

  // Only clamp Z into ramp rails when BOTH strictly inside the ramp X span AND actually near the ramp Z band
  const nearRampZ = z >= RAMP_MIN_Z - 1.5 && z <= RAMP_MAX_Z + 1.5;
  if (nearRampZ && x > cityLim + 0.8 && x < trackMinX - 0.8) {
    out.x = x;
    out.z = Math.max(rampLo, Math.min(rampHi, z));
    return;
  }

  if (x <= midGapX) {
    out.x = Math.max(-cityLim, Math.min(cityLim, x));
    out.z = Math.max(-cityLim, Math.min(cityLim, z));
  } else {
    clampTrackOval(x, z, radius, false, out);
  }
}
