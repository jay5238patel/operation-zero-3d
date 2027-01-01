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

  const thrust = s.ignitionRunning ? s.throttle * (s.mixtureRich ? 12.2 : 6.2) : 0;
  const flapsDrag = 1 + (s.flapsDeg / 30) * 0.24;
  const gearDrag = s.gearDown ? 1.1 : 1.0;

  if (!s.airborne) {
    stepGroundRoll(s, input, dt, thrust, flapsDrag, obstacles, circles, dynBoxes, cb);
    return;
  }

  // Airborne 3D flight dynamics (mobile-friendly with gentle auto-level stability assist)
  const airspeedKts = s.speedMs * WORLD_MS_TO_KNOTS;
  const stallKts = s.flapsDeg >= 30 ? 28 : s.flapsDeg >= 15 ? 32 : 36;
  const drag = (0.0082 * s.speedMs * s.speedMs + 0.038 * s.speedMs) * flapsDrag * gearDrag;
  const pitchGravity = -Math.sin(s.pitch) * 6.2;
  s.speedMs = THREE.MathUtils.clamp(s.speedMs + (thrust - drag * 0.52 + pitchGravity) * dt, 0, 48);

  const pitchRate = 0.88 * Math.min(1, s.speedMs / 15);
  const rollRate = 1.48 * Math.min(1, s.speedMs / 14);
  s.pitch = THREE.MathUtils.clamp(s.pitch + input.pitch * pitchRate * dt, -0.58, 0.62);
  s.roll = THREE.MathUtils.clamp(s.roll + input.roll * rollRate * dt, -0.82, 0.82);

  // Auto-level damping when pilot releases controls (gentler mobile landing assist)
  if (Math.abs(input.roll) < 0.04) s.roll *= Math.max(0, 1 - 1.95 * dt);
  if (Math.abs(input.pitch) < 0.04) s.pitch *= Math.max(0, 1 - 0.9 * dt);

  // Coordinated bank turn + rudder yaw
  const bankTurn = -Math.sin(s.roll) * 0.84;
  const rudderTurn = -input.yaw * 0.48;
  s.yaw += (bankTurn + rudderTurn) * dt;

  // Soft airspace perimeter warning + gentle turn-back assist near ±390m (no sudden wall snap!)
  const b = AIRSPACE_BOUNDS;
  const nearEdge = s.x < b.minX + b.warnMargin || s.x > b.maxX - b.warnMargin
    || s.z < b.minZ + b.warnMargin || s.z > b.maxZ - b.warnMargin || s.y > b.maxY - 12;
  s.boundaryWarning = nearEdge;
  if (nearEdge) {
    const homeYaw = Math.atan2(s.x, s.z);
    let diff = (homeYaw - s.yaw) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    const distEdge = Math.max(Math.abs(s.x) - (b.maxX - b.warnMargin), Math.abs(s.z) - (b.maxZ - b.warnMargin), 0);
    const steerGain = THREE.MathUtils.clamp(distEdge / b.warnMargin, 0.15, 1);
    s.yaw += diff * Math.min(1, dt * 1.45 * steerGain);
  }

  // Stall detection & gentle recovery nose-drop
  const highPitchStall = s.pitch > 0.5 && airspeedKts < 52;
  s.stallWarning = airspeedKts < stallKts || highPitchStall;
  if (s.stallWarning) {
    s.pitch = Math.max(-0.3, s.pitch - 0.42 * dt);
  }

  // Lift + climb rate from pitch, flaps, and airspeed
  const liftBonus = s.flapsDeg >= 30 ? 2.6 : s.flapsDeg >= 15 ? 1.8 : 0.2;
  const stallSink = s.stallWarning ? -6.5 : 0;
  const targetVy = s.speedMs * Math.sin(s.pitch) + liftBonus * (s.speedMs / 22) + stallSink - (s.speedMs < 15.5 ? (15.5 - s.speedMs) * 0.35 : 0);
  s.verticalSpeedMs = THREE.MathUtils.lerp(s.verticalSpeedMs, THREE.MathUtils.clamp(targetVy, -16, 18), 1 - Math.exp(-4.5 * dt));

  const horizSpeed = s.speedMs * Math.cos(s.pitch);
  s.x = THREE.MathUtils.clamp(s.x - Math.sin(s.yaw) * horizSpeed * dt, b.minX, b.maxX);
  s.z = THREE.MathUtils.clamp(s.z - Math.cos(s.yaw) * horizSpeed * dt, b.minZ, b.maxZ);
  s.y += s.verticalSpeedMs * dt;
  if (s.y > b.maxY) { s.y = b.maxY; s.verticalSpeedMs = Math.min(0, s.verticalSpeedMs); s.pitch = Math.min(0.05, s.pitch); }

  // Forgiving touchdown evaluation for mobile flight training
  if (s.y <= 0) {
    s.y = 0;
    const okGear = s.gearDown;
    const okSpeed = s.speedMs * WORLD_MS_TO_KNOTS <= 108;
    const okAttitude = Math.abs(s.roll) <= 0.56 && s.pitch >= -0.36;
    const okSink = s.verticalSpeedMs >= -11.0;
    if (!okGear) { cb.onCrashReset('Gear-up belly landing! Reset to runway 09.'); return; }
    if (!okAttitude || !okSink || !okSpeed) {
      cb.onCrashReset(!okSink ? 'Hard landing impact! Reset to runway 09.' : !okSpeed ? 'Touchdown too fast! Reset to runway 09.' : 'Unstable landing angle! Reset to runway 09.');
      return;
    }
    s.airborne = false; s.stallWarning = false; s.boundaryWarning = false;
    s.roll = 0; s.pitch = 0; s.verticalSpeedMs = 0;
    cb.onHint(isOnRunwaySurface(s.x, s.z) ? 'Touchdown! Reduce throttle & hold BRAKE' : 'Off-runway landing! Taxi carefully', !isOnRunwaySurface(s.x, s.z));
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
  const braking = s.parkingBrake || input.brake;
  if (braking) {
    s.speedMs = Math.max(0, s.speedMs - 13.5 * dt);
  } else if (s.throttle <= 0.005) {
    // Strictly zero idle creep at THR 0% so EXIT stays accessible on ground
    s.speedMs = Math.max(0, s.speedMs - 2.6 * dt);
    if (s.speedMs < 0.28) s.speedMs = 0;
  } else {
    const rollingDrag = (0.04 * s.speedMs + 0.0045 * s.speedMs * s.speedMs) * flapsDrag;
    s.speedMs = THREE.MathUtils.clamp(s.speedMs + (thrust - rollingDrag) * dt, 0, 40);
  }

  // Ground steering via Yaw L/R
  const steerFactor = Math.min(1, s.speedMs / 3.0);
  s.yaw -= input.yaw * (0.98 - Math.min(0.42, s.speedMs / 65)) * steerFactor * dt;

  const prevX = s.x; const prevZ = s.z;
  const propX = prevX - Math.sin(s.yaw) * s.speedMs * dt;
  const propZ = prevZ - Math.cos(s.yaw) * s.speedMs * dt;
  const nx = resolveCollisionAxis(propX, prevZ, prevX, prevZ, 0, true, PLANE_COLLISION_RADIUS, obstacles, circles, dynBoxes);
  const nz = resolveCollisionAxis(nx, propZ, prevX, prevZ, 0, false, PLANE_COLLISION_RADIUS, obstacles, circles, dynBoxes);
  clampToPlayableWorld(nx, nz, 2.8, clampOut);
  const hitWall = Math.hypot(clampOut.x - propX, clampOut.z - propZ) > 0.08;
  s.x = clampOut.x;
  s.z = clampOut.z;
  if (hitWall && s.speedMs > 1.5) s.speedMs *= 0.25;

  // Accessible mobile rotation speed: ~40 KTS with Flaps 15°, ~36 KTS Flaps 30°, ~48 KTS clean
  const kts = s.speedMs * WORLD_MS_TO_KNOTS;
  const rotateKts = s.flapsDeg >= 30 ? 36 : s.flapsDeg >= 15 ? 40 : 48;
  if (kts >= rotateKts * 0.82 && input.pitch > 0.12) {
    s.pitch = THREE.MathUtils.lerp(s.pitch, 0.2, 1 - Math.exp(-5.0 * dt));
  } else {
    s.pitch = THREE.MathUtils.lerp(s.pitch, 0, 1 - Math.exp(-6.0 * dt));
  }
  if (kts >= rotateKts && input.pitch > 0.12) {
    s.airborne = true;
    s.pitch = Math.max(s.pitch, 0.16);
    s.verticalSpeedMs = 4.6;
    s.y = 0.35;
    cb.onHint('Airborne! Climb & retract Gear (G)', false);
  }
}
