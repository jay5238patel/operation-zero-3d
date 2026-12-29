import type * as THREE from 'three';

export type VehicleId = 'car' | 'bike';
export type VehicleKind = 'car' | 'bike';
export type Gear = 'P' | 'R' | 'N' | 'D';
export type DriveTier = 1 | 2 | 3 | 4 | 5;

export const DRIVE_TIER_CAP_KMH: Readonly<Record<DriveTier, number | null>> = {
  1: 15,
  2: 30,
  3: 50,
  4: 75,
  5: null, // Full vehicle max speed
};

export const DRIVE_TIER_ACCEL_SCALE: Readonly<Record<DriveTier, number>> = {
  1: 0.72,
  2: 0.86,
  3: 0.96,
  4: 1.06,
  5: 1.18,
};

export interface VehicleControlInput {
  steer: number; // -1 (left) .. +1 (right)
  gas: boolean;
  brake: boolean;
}

export interface VehicleSpec {
  readonly id: VehicleId;
  readonly kind: VehicleKind;
  readonly label: string;
  readonly promptLabel: string;
  readonly halfWidth: number;
  readonly halfLength: number;
  readonly collisionRadius: number;
  readonly wheelRadius: number;
  readonly maxForwardSpeed: number; // m/s
  readonly maxReverseSpeed: number; // m/s
  readonly accel: number; // m/s^2
  readonly brakeDecel: number; // m/s^2
  readonly drag: number; // s^-1
  readonly turnRate: number; // rad/s at optimal speed
  readonly chaseDistance: number;
  readonly chasePivotY: number;
  readonly spawnX: number;
  readonly spawnZ: number;
  readonly spawnYaw: number;
}

export function getDriveTierMaxSpeedMs(tier: DriveTier, spec: VehicleSpec): number {
  const cap = DRIVE_TIER_CAP_KMH[tier];
  return cap === null ? spec.maxForwardSpeed : Math.min(spec.maxForwardSpeed, cap / 3.6);
}

export interface VehicleSnapshot {
  readonly activeId: VehicleId | null;
  readonly activeKind: VehicleKind | null;
  readonly activeLabel: string;
  readonly speedKmh: number;
  readonly speedMs: number;
  readonly engineOn: boolean;
  readonly gear: Gear;
  readonly driveTier: DriveTier;
  readonly handbrake: boolean;
  readonly lightsOn: boolean;
  readonly hornPulse: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly steerAngle: number;
}

export interface VehicleMapBlip {
  readonly id: VehicleId;
  readonly kind: VehicleKind;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface ZonePoint {
  readonly x: number;
  readonly z: number;
}

export interface DrivingYardConstants {
  readonly centerX: number;
  readonly centerZ: number;
  readonly width: number;
  readonly depth: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** North-East Roadside Driving Yard (flush with NE ring-road intersection at x=23.1, z=-20). */
export const DRIVING_YARD: DrivingYardConstants = {
  centerX: 33.5,
  centerZ: -20.0,
  width: 19.0,
  depth: 18.0,
  minX: 24.0,
  maxX: 43.0,
  minZ: -29.0,
  maxZ: -11.0,
};

export const DRIVING_SCHOOL_ZONE = {
  x: 26.2,
  z: -13.8,
  radius: 3.4,
  label: 'DRIVING SCHOOL',
} as const;

export const REVERSE_BAY = {
  centerX: 39.2,
  centerZ: -20.0,
  halfW: 3.1,
  halfD: 2.0,
  minX: 36.1,
  maxX: 42.3,
  minZ: -22.0,
  maxZ: -18.0,
} as const;

export const ROAD_CHECKPOINTS: ReadonlyArray<ZonePoint> = [
  { x: 6.0, z: -20.0 },
  { x: -16.0, z: -20.0 },
  { x: -20.0, z: 4.0 },
  { x: 0.0, z: 20.0 },
];

export const BRAKE_ZONE = {
  x: 20.0,
  z: 12.0,
  radius: 3.6,
} as const;

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  car: {
    id: 'car',
    kind: 'car',
    label: 'Tactical Sedan',
    promptLabel: 'DRIVE CAR',
    halfWidth: 0.96,
    halfLength: 2.12,
    collisionRadius: 1.55,
    wheelRadius: 0.36,
    maxForwardSpeed: 30.56, // ~110 km/h max speed in D5
    maxReverseSpeed: 6.2,   // ~22 km/h
    accel: 8.6,
    brakeDecel: 15.5,
    drag: 0.65,
    turnRate: 2.15,
    chaseDistance: 7.4,
    chasePivotY: 1.95,
    spawnX: 32.0,
    spawnZ: -25.0,
    spawnYaw: Math.PI / 2, // Faces West (-X) straight toward the ring-road exit
  },
  bike: {
    id: 'bike',
    kind: 'bike',
    label: 'Street Motorbike',
    promptLabel: 'RIDE BIKE',
    halfWidth: 0.4,
    halfLength: 1.05,
    collisionRadius: 0.85,
    wheelRadius: 0.34,
    maxForwardSpeed: 34.72, // ~125 km/h max speed in D5
    maxReverseSpeed: 2.4,   // ~8.6 km/h walk-back
    accel: 11.4,
    brakeDecel: 16.5,
    drag: 0.58,
    turnRate: 2.55,
    chaseDistance: 5.8,
    chasePivotY: 1.65,
    spawnX: 32.0,
    spawnZ: -15.2,
    spawnYaw: Math.PI / 2,
  },
};

export interface VehicleRig {
  readonly root: THREE.Group;
  readonly leanPivot: THREE.Group;
  readonly frontSteerPivots: THREE.Object3D[];
  readonly spinWheels: THREE.Object3D[];
  readonly headlightMat: THREE.MeshLambertMaterial;
  readonly brakeLightMat: THREE.MeshLambertMaterial;
  readonly headlightBeams: THREE.Group;
  readonly disposables: Array<{ dispose: () => void }>;
}
