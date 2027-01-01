import type * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import { PLANE_SPAWN, RUNWAY_START_09 } from '../world/AirstripData';
import {
  applyChecklistStep,
  getNextChecklistStep,
  isChecklistComplete,
  isChecklistStepDone,
  type ChecklistStepId,
} from './PlaneChecklist';
import { PlaneCollision } from './PlaneCollision';
import { PlaneModel } from './PlaneModel';
import {
  createInitialPlaneState,
  isOnRunwaySurface,
  METERS_TO_FEET,
  stepPlanePhysics,
  WORLD_MS_TO_KMH,
  WORLD_MS_TO_KNOTS,
  type PlaneControlInput,
  type PlaneSnapshot,
  type PlaneState,
} from './PlanePhysics';

export { CHECKLIST_STEPS, type ChecklistStepId } from './PlaneChecklist';

export interface PlaneMapBlip {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly yaw: number;
  readonly airborne: boolean;
}

/** Owns the Trainer Aeroplane entity, solid parked colliders, boarding/exit safety, checklist delegation, and visual sync. */
export class PlaneController {
  public readonly model = new PlaneModel();
  public readonly collision = new PlaneCollision();
  public readonly dynamicColliders: DynamicBoxCollider[] = this.collision.dynamicColliders;
  public readonly state: PlaneState = createInitialPlaneState();
  public isBoarded = false;
  public checklistErrors = 0;

  private readonly obstacles: readonly THREE.Box3[];
  private readonly circles: readonly CircleCollider[];
  private readonly dynBoxes: readonly DynamicBoxCollider[];
  private readonly onNotice: (msg: string, warn?: boolean) => void;
  private onChecklistCompleted?: (errors: number) => void;
  private onCrashReset?: (reason: string) => void;
  private lastAileron = 0;
  private lastRudder = 0;
  private lastElevator = 0;
  private readonly visualState = {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, flapsDeg: 0 as 0 | 15 | 30, gearDown: true,
    lightsOn: false, rpm: 0, aileronInput: 0, rudderInput: 0, elevatorInput: 0,
  };
  private readonly snapshotCache: { -readonly [K in keyof PlaneSnapshot]: PlaneSnapshot[K] };

  constructor(
    scene: THREE.Scene,
    obstacles: readonly THREE.Box3[],
    circles: readonly CircleCollider[],
    dynBoxes: readonly DynamicBoxCollider[],
    onNotice: (msg: string, warn?: boolean) => void,
  ) {
    this.obstacles = obstacles;
    this.circles = circles;
    this.dynBoxes = dynBoxes;
    this.onNotice = onNotice;
    scene.add(this.model.root);
    this.snapshotCache = {
      ...this.state, knots: 0, altitudeFt: 0, groundSpeedKmh: 0, pitchDeg: 0, rollDeg: 0,
      isBoarded: false, onRunway: false, checklistComplete: false,
    };
    this.syncVisuals(0.016);
    this.fillSnapshot();
  }

  public setChecklistCompleteCallback(fn: (errors: number) => void): void { this.onChecklistCompleted = fn; }
  public setCrashCallback(fn: (reason: string) => void): void { this.onCrashReset = fn; }
  public get canExitSafely(): boolean { return !this.state.airborne && this.state.speedMs * WORLD_MS_TO_KMH <= 0.5; }
  public get isChecklistComplete(): boolean { return isChecklistComplete(this.state); }
  public getNextChecklistStep(): ChecklistStepId | null { return getNextChecklistStep(this.state); }
  public isStepDone(id: ChecklistStepId): boolean { return isChecklistStepDone(this.state, id); }

  public triggerChecklistStep(id: ChecklistStepId): { ok: boolean; message: string } {
    const res = applyChecklistStep(this.state, id);
    if (!res.ok) this.checklistErrors += 1;
    else if (id === 'releaseBrake') this.onChecklistCompleted?.(this.checklistErrors);
    return res;
  }

  public isPlayerNear(playerPos: THREE.Vector3): boolean {
    if (this.isBoarded || this.state.airborne) return false;
    return Math.hypot(playerPos.x - this.state.x, playerPos.z - this.state.z) <= 5.2;
  }

  public board(): void { this.isBoarded = true; this.checklistErrors = 0; }

  public exit(outPlayerPos: THREE.Vector3): boolean {
    if (!this.isBoarded) return false;
    if (!this.canExitSafely) {
      this.onNotice(this.state.airborne ? 'Land safely before exiting!' : 'Stop aircraft to 0 km/h before exiting', true);
      return false;
    }
    this.isBoarded = false;
    this.state.ignitionRunning = false;
    this.state.throttle = 0;
    this.state.parkingBrake = true;
    this.state.lightsOn = false;
    const cosY = Math.cos(this.state.yaw);
    const sinY = Math.sin(this.state.yaw);
    // Spawn aft of wing trailing edge (local ox=-3.8, oz=1.35 -> dist 4.03m <= 5.2m board range)
    outPlayerPos.set(this.state.x - cosY * 3.8 + sinY * 1.35, 0, this.state.z + sinY * 3.8 + cosY * 1.35);
    this.onNotice('Engine shut down & parking brake engaged', false);
    return true;
  }

  public cycleFlaps(): void {
    this.state.flapsDeg = this.state.flapsDeg === 0 ? 15 : this.state.flapsDeg === 15 ? 30 : 0;
    this.onNotice(`Flaps set to ${this.state.flapsDeg}°`, false);
  }

  public toggleGear(): void {
    if (!this.state.airborne && this.state.gearDown) {
      this.onNotice('Cannot retract landing gear on the ground!', true);
      return;
    }
    this.state.gearDown = !this.state.gearDown;
    this.onNotice(this.state.gearDown ? 'Landing Gear DOWN' : 'Landing Gear UP', false);
  }

  public toggleLights(): void {
    this.state.lightsOn = !this.state.lightsOn;
    this.onNotice(this.state.lightsOn ? 'Nav & Landing lights ON' : 'Aircraft lights OFF', false);
  }

  public resetToApron(shutdown = true): void {
    Object.assign(this.state, createInitialPlaneState());
    this.state.x = PLANE_SPAWN.x; this.state.z = PLANE_SPAWN.z; this.state.yaw = PLANE_SPAWN.yaw;
    if (!shutdown) { this.state.masterBattery = true; this.state.fuelValve = true; this.state.mixtureRich = true; }
    this.syncVisuals(0.016);
  }

  public resetToRunway09(readyForFlight = false): void {
    const keepLights = this.state.lightsOn;
    Object.assign(this.state, createInitialPlaneState());
    this.state.x = RUNWAY_START_09.x; this.state.z = RUNWAY_START_09.z; this.state.yaw = RUNWAY_START_09.yaw;
    this.state.lightsOn = keepLights;
    if (readyForFlight) {
      this.state.masterBattery = true; this.state.fuelValve = true; this.state.mixtureRich = true;
      this.state.ignitionRunning = true; this.state.oilPressureOk = true; this.state.flapsDeg = 15;
      this.state.parkingBrake = false; this.state.rpm = 760;
    }
    this.syncVisuals(0.016);
  }

  public update(dt: number, input: PlaneControlInput): PlaneSnapshot {
    this.lastElevator = input.pitch; this.lastAileron = input.roll; this.lastRudder = input.yaw;
    // Prevent self-collision against our own parked OBBs inside shared worldDynBoxes (restored immediately in syncVisuals)
    for (let i = 0; i < this.collision.dynamicColliders.length; i += 1) {
      this.collision.dynamicColliders[i].active = false;
    }
    stepPlanePhysics(
      this.state,
      this.isBoarded ? input : { pitch: 0, roll: 0, yaw: 0, throttleDelta: 0, brake: true },
      dt, this.obstacles, this.circles, this.dynBoxes,
      {
        onHint: (msg, warn) => this.onNotice(msg, warn),
        onCrashReset: (reason) => {
          this.onNotice(reason, true);
          this.onCrashReset?.(reason);
          this.resetToRunway09(false);
        },
      },
    );
    this.syncVisuals(dt);
    this.fillSnapshot();
    return this.snapshotCache;
  }

  public getSnapshot(): PlaneSnapshot { return this.snapshotCache; }
  public getMapBlip(): PlaneMapBlip {
    return { x: this.state.x, z: this.state.z, y: this.state.y, yaw: this.state.yaw, airborne: this.state.airborne };
  }
  public dispose(): void { this.model.dispose(); }

  private syncVisuals(dt: number): void {
    const v = this.visualState; const s = this.state;
    v.x = s.x; v.y = s.y; v.z = s.z; v.yaw = s.yaw; v.pitch = s.pitch; v.roll = s.roll;
    v.flapsDeg = s.flapsDeg; v.gearDown = s.gearDown; v.lightsOn = s.lightsOn; v.rpm = s.rpm;
    v.aileronInput = this.lastAileron; v.rudderInput = this.lastRudder; v.elevatorInput = this.lastElevator;
    this.model.sync(v, dt);
    this.collision.sync(s, this.isBoarded);
  }

  private fillSnapshot(): void {
    const s = this.state;
    const c = this.snapshotCache;
    Object.assign(c, s);
    c.knots = Math.round(s.speedMs * WORLD_MS_TO_KNOTS);
    c.altitudeFt = Math.round(Math.max(0, s.y) * METERS_TO_FEET);
    c.groundSpeedKmh = s.speedMs * WORLD_MS_TO_KMH;
    c.pitchDeg = Math.round((s.pitch * 180) / Math.PI);
    c.rollDeg = Math.round((s.roll * 180) / Math.PI);
    c.isBoarded = this.isBoarded;
    c.onRunway = isOnRunwaySurface(s.x, s.z);
    c.checklistComplete = this.isChecklistComplete;
  }
}
