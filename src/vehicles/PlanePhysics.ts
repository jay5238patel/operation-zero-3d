import * as THREE from 'three';
import { resolveCollisionAxis, type CircleCollider, type DynamicBoxCollider } from '../player/PlayerCollision';
import { AIRSPACE_BOUNDS, AIRSTRIP, PLANE_SPAWN } from '../world/AirstripData';
import { clampToPlayableWorld } from '../world/DrivingTrackData';

/**
 * Speed scaling tuned for a crisp, realistic-feeling 200m runway on mobile:
 * 1 world m/s = 2.5 knots (so rotation speed ~55 KTS = 22 m/s, stall ~42 KTS = 16.8 m/s, cruise ~105 KTS = 42 m/s).
 * Altitude display uses 1 world meter = 3.28084 ft.
 */
export const WORLD_MS_TO_KNOTS = 2.5;
export const METERS_TO_FEET = 3.28084;
export const WORLD_MS_TO_KMH = 3.6;

export interface PlaneControlInput {
  pitch: number; // +1 nose up (pull back), -1 nose down
  roll: number;  // +1 roll right, -1 roll left
  yaw: number;   // +1 yaw right, -1 yaw left
  throttleDelta: number;
  brake: boolean;
}

export interface PlaneState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speedMs: number;
  verticalSpeedMs: number;
  airborne: boolean;
  stallWarning: boolean;
  boundaryWarning: boolean;
  // Cockpit pre-flight systems
  masterBattery: boolean;
  fuelValve: boolean;
  mixtureRich: boolean;
  ignitionRunning: boolean;
  oilPressureOk: boolean;
  flapsDeg: 0 | 15 | 30;
  gearDown: boolean;
  parkingBrake: boolean;
  lightsOn: boolean;
  throttle: number;
  rpm: number;
}

export interface PlaneSnapshot extends PlaneState {
  readonly knots: number;
  readonly altitudeFt: number;
  readonly groundSpeedKmh: number;
  readonly pitchDeg: number;
  readonly rollDeg: number;
  readonly isBoarded: boolean;
  readonly onRunway: boolean;
  readonly checklistComplete: boolean;
}

const PLANE_COLLISION_RADIUS = 2.6;
const clampOut = { x: 0, z: 0 };

export function createInitialPlaneState(): PlaneState {
  return {
    x: PLANE_SPAWN.x, y: 0, z: PLANE_SPAWN.z, yaw: PLANE_SPAWN.yaw, pitch: 0, roll: 0,
    speedMs: 0, verticalSpeedMs: 0, airborne: false, stallWarning: false, boundaryWarning: false,
    masterBattery: false, fuelValve: false, mixtureRich: false, ignitionRunning: false, oilPressureOk: false,
    flapsDeg: 0, gearDown: true, parkingBrake: true, lightsOn: false, throttle: 0, rpm: 0,
  };
}

export function isOnRunwaySurface(x: number, z: number): boolean {
  return x >= AIRSTRIP.runwayMinX + 2 && x <= AIRSTRIP.runwayMaxX - 2
    && z >= AIRSTRIP.runwayMinZ + 0.8 && z <= AIRSTRIP.runwayMaxZ - 0.8;
}

export interface PlanePhysicsCallbacks {
  readonly onHint: (msg: string, warn?: boolean) => void;
  readonly onCrashReset: (reason: string) => void;
}

/** Advances aircraft engine RPM, ground taxiing, takeoff roll, 3D flight lift/drag/stall, and landing checks. */
export function stepPlanePhysics(
  s: PlaneState,
  input: PlaneControlInput,
  dt: number,
  obstacles: readonly THREE.Box3[],
  circles: readonly CircleCollider[],
  dynBoxes: readonly DynamicBoxCollider[],
  cb: PlanePhysicsCallbacks,
): void {
  // Smooth throttle adjustment when boarded
  if (input.throttleDelta !== 0) {
    s.throttle = THREE.MathUtils.clamp(s.throttle + input.throttleDelta * dt * 0.72, 0, 1);
  }
  const targetRpm = s.ignitionRunning ? 720 + s.throttle * 1880 : 0;
  s.rpm = THREE.MathUtils.lerp(s.rpm, targetRpm, 1 - Math.exp(-(s.ignitionRunning ? 3.5 : 1.8) * dt));

  const thrust = s.ignitionRunning ? s.throttle * (s.mixtureRich ? 10.6 : 5.5) : 0;
  const flapsDrag = 1 + (s.flapsDeg / 30) * 0.28;
  const gearDrag = s.gearDown ? 1.12 : 1.0;

  if (!s.airborne) {
    stepGroundRoll(s, input, dt, thrust, flapsDrag, obstacles, circles, dynBoxes, cb);
    return;
  }

  // Airborne 3D flight dynamics (mobile-friendly with gentle auto-level stability assist)
  const airspeedKts = s.speedMs * WORLD_MS_TO_KNOTS;
  const stallKts = s.flapsDeg >= 30 ? 34 : s.flapsDeg >= 15 ? 38 : 43;
  const drag = (0.0085 * s.speedMs * s.speedMs + 0.04 * s.speedMs) * flapsDrag * gearDrag;
  const pitchGravity = -Math.sin(s.pitch) * 6.8;
  s.speedMs = THREE.MathUtils.clamp(s.speedMs + (thrust - drag * 0.55 + pitchGravity) * dt, 0, 48);

  const pitchRate = 0.85 * Math.min(1, s.speedMs / 18);
  const rollRate = 1.45 * Math.min(1, s.speedMs / 16);
  s.pitch = THREE.MathUtils.clamp(s.pitch + input.pitch * pitchRate * dt, -0.58, 0.62);
  s.roll = THREE.MathUtils.clamp(s.roll + input.roll * rollRate * dt, -0.82, 0.82);

  // Auto-level damping when pilot releases controls
  if (Math.abs(input.roll) < 0.04) s.roll *= Math.max(0, 1 - 1.35 * dt);
  if (Math.abs(input.pitch) < 0.04) s.pitch *= Math.max(0, 1 - 0.55 * dt);

  // Coordinated bank turn + rudder yaw
  const bankTurn = -Math.sin(s.roll) * 0.82;
  const rudderTurn = -input.yaw * 0.48;
  s.yaw += (bankTurn + rudderTurn) * dt;

  // Stall detection & gentle recovery nose-drop
  const highPitchStall = s.pitch > 0.49 && airspeedKts < 62;
  s.stallWarning = airspeedKts < stallKts || highPitchStall;
  if (s.stallWarning) {
    s.pitch = Math.max(-0.32, s.pitch - 0.45 * dt);
  }

  // Lift + climb rate from pitch, flaps, and airspeed
  const liftBonus = s.flapsDeg >= 30 ? 2.4 : s.flapsDeg >= 15 ? 1.5 : 0;
  const stallSink = s.stallWarning ? -7.2 : 0;
  const targetVy = s.speedMs * Math.sin(s.pitch) + liftBonus * (s.speedMs / 28) + stallSink - (s.speedMs < 20 ? (20 - s.speedMs) * 0.35 : 0);
  s.verticalSpeedMs = THREE.MathUtils.lerp(s.verticalSpeedMs, THREE.MathUtils.clamp(targetVy, -16, 18), 1 - Math.exp(-4.2 * dt));

  const horizSpeed = s.speedMs * Math.cos(s.pitch);
  s.x -= Math.sin(s.yaw) * horizSpeed * dt;
  s.z -= Math.cos(s.yaw) * horizSpeed * dt;
  s.y += s.verticalSpeedMs * dt;

  // Soft airspace perimeter bounds + warning
  const b = AIRSPACE_BOUNDS;
  const nearEdge = s.x < b.minX + b.warnMargin || s.x > b.maxX - b.warnMargin
    || s.z < b.minZ + b.warnMargin || s.z > b.maxZ - b.warnMargin || s.y > b.maxY - 12;
  s.boundaryWarning = nearEdge;
  if (s.x < b.minX || s.x > b.maxX) { s.x = THREE.MathUtils.clamp(s.x, b.minX, b.maxX); s.yaw = Math.atan2(s.x, s.z); }
  if (s.z < b.minZ || s.z > b.maxZ) { s.z = THREE.MathUtils.clamp(s.z, b.minZ, b.maxZ); s.yaw = Math.atan2(s.x, s.z); }
  if (s.y > b.maxY) { s.y = b.maxY; s.verticalSpeedMs = Math.min(0, s.verticalSpeedMs); s.pitch = Math.min(0.05, s.pitch); }

  // Touchdown evaluation
  if (s.y <= 0) {
    s.y = 0;
    const okGear = s.gearDown;
    const okSpeed = s.speedMs * WORLD_MS_TO_KNOTS <= 92;
    const okAttitude = Math.abs(s.roll) <= 0.42 && s.pitch >= -0.26;
    const okSink = s.verticalSpeedMs >= -8.0;
    if (!okGear) { cb.onCrashReset('Gear-up belly landing! Reset to runway 09.'); return; }
    if (!okAttitude || !okSink || !okSpeed) {
      cb.onCrashReset(!okSink ? 'Hard landing impact! Reset to runway 09.' : !okSpeed ? 'Touchdown too fast! Reset to runway 09.' : 'Unstable landing angle! Reset to runway 09.');
      return;
    }
    s.airborne = false;
    s.stallWarning = false;
    s.boundaryWarning = false;
    s.roll = 0;
    s.pitch = 0;
    s.verticalSpeedMs = 0;
    cb.onHint(isOnRunwaySurface(s.x, s.z) ? 'Touchdown! Reduce throttle & brake' : 'Off-runway landing! Taxi carefully', !isOnRunwaySurface(s.x, s.z));
  }
}

function stepGroundRoll(
  s: PlaneState, input: PlaneControlInput, dt: number, thrust: number, flapsDrag: number,
  obstacles: readonly THREE.Box3[], circles: readonly CircleCollider[], dynBoxes: readonly DynamicBoxCollider[],
  cb: PlanePhysicsCallbacks,
): void {
  s.boundaryWarning = false;
  s.stallWarning = false;
  s.roll = THREE.MathUtils.lerp(s.roll, 0, 1 - Math.exp(-10 * dt));

  if (s.parkingBrake && s.throttle > 0.12 && s.ignitionRunning) {
    cb.onHint('Parking Brake ON · Release in Cockpit', true);
  }
  const braking = s.parkingBrake || input.brake || (s.throttle < 0.08 && input.pitch > 0.4 && s.speedMs < 14);
  if (braking) {
    s.speedMs = Math.max(0, s.speedMs - 11.5 * dt);
  } else {
    const rollingDrag = (0.045 * s.speedMs + 0.005 * s.speedMs * s.speedMs) * flapsDrag;
    s.speedMs = THREE.MathUtils.clamp(s.speedMs + (thrust - rollingDrag) * dt, 0, 38);
  }

  // Ground steering via Yaw L/R
  const steerFactor = Math.min(1, s.speedMs / 3.5);
  s.yaw -= input.yaw * (0.95 - Math.min(0.4, s.speedMs / 65)) * steerFactor * dt;

  const prevX = s.x; const prevZ = s.z;
  const propX = prevX - Math.sin(s.yaw) * s.speedMs * dt;
  const propZ = prevZ - Math.cos(s.yaw) * s.speedMs * dt;
  let nx = resolveCollisionAxis(propX, prevZ, prevX, prevZ, 0, true, PLANE_COLLISION_RADIUS, obstacles, circles, dynBoxes);
  let nz = resolveCollisionAxis(nx, propZ, prevX, prevZ, 0, false, PLANE_COLLISION_RADIUS, obstacles, circles, dynBoxes);
  clampToPlayableWorld(nx, nz, 2.2, clampOut);
  const hitWall = Math.hypot(clampOut.x - propX, clampOut.z - propZ) > 0.08;
  s.x = clampOut.x;
  s.z = clampOut.z;
  if (hitWall && s.speedMs > 1.5) s.speedMs *= 0.25;

  // Liftoff check at rotation speed (~52 KTS with takeoff flaps, ~58 KTS clean)
  const kts = s.speedMs * WORLD_MS_TO_KNOTS;
  const rotateKts = s.flapsDeg >= 15 ? 50 : 58;
  if (kts >= rotateKts * 0.86 && input.pitch > 0.15) {
    s.pitch = THREE.MathUtils.lerp(s.pitch, 0.18, 1 - Math.exp(-4.5 * dt));
  } else {
    s.pitch = THREE.MathUtils.lerp(s.pitch, 0, 1 - Math.exp(-6 * dt));
  }
  if (kts >= rotateKts && input.pitch > 0.15) {
    s.airborne = true;
    s.pitch = Math.max(s.pitch, 0.14);
    s.verticalSpeedMs = 4.2;
    s.y = 0.25;
    cb.onHint('Airborne! Climb & retract Gear (G)', false);
  }
}
