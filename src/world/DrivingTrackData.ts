export { clampToPlayableWorld } from './WorldBounds';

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

