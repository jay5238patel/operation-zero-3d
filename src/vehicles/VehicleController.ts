import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerState } from '../player/PlayerController';
import { VehicleAudio } from './VehicleAudio';
import { buildSedanCar, buildStreetBike } from './VehicleModels';
import {
  placePlayerBesideVehicle,
  stepVehiclePhysics,
  updateVehicleColliderBox,
  type VehicleEntity,
} from './VehiclePhysics';
import {
  VEHICLE_SPECS,
  type Gear,
  type VehicleControlInput,
  type VehicleId,
  type VehicleMapBlip,
  type VehicleRig,
  type VehicleSnapshot,
  type VehicleSpec,
} from './VehicleTypes';

const INTERACT_DIST_SQ = 3.4 * 3.4;

/** Manages drivable Car & Motorbike state, lights, audio horn, enter/exit, and map blips. */
export class VehicleController {
  public readonly group = new THREE.Group();
  public readonly dynamicColliders: DynamicBoxCollider[] = [];
  private readonly entities: VehicleEntity[] = [];
  private readonly audio = new VehicleAudio();
  private readonly obstacles: readonly THREE.Box3[];
  private readonly circles: readonly CircleCollider[];
  private readonly worldDynBoxes: readonly DynamicBoxCollider[];
  private readonly npcColliders: readonly CircleCollider[];
  private readonly onImpact?: (speedKmh: number, id: VehicleId) => void;
  private readonly onNotice?: (text: string, warn: boolean) => void;

  private activeEntity: VehicleEntity | null = null;
  private nightGlow = 0;
  private hornPulse = 0;
  private lastHintAt = 0;
  private readonly blips: VehicleMapBlip[] = [];
  private readonly snapshot: VehicleSnapshot = {
    activeId: null, activeKind: null, activeLabel: '', speedKmh: 0, speedMs: 0,
    engineOn: false, gear: 'P', handbrake: true, hornPulse: 0, x: 0, z: 0, yaw: 0, steerAngle: 0,
  };

  constructor(
    scene: THREE.Scene, obstacles: readonly THREE.Box3[], circles: readonly CircleCollider[],
    worldDynBoxes: readonly DynamicBoxCollider[],
    onImpact?: (speedKmh: number, id: VehicleId) => void,
    onNotice?: (text: string, warn: boolean) => void,
    npcColliders: readonly CircleCollider[] = [],
  ) {
    this.group.name = 'Vehicles';
    this.obstacles = obstacles; this.circles = circles; this.worldDynBoxes = worldDynBoxes;
    this.npcColliders = npcColliders;
    this.onImpact = onImpact; this.onNotice = onNotice;
    this.addEntity(VEHICLE_SPECS.car, buildSedanCar());
    this.addEntity(VEHICLE_SPECS.bike, buildStreetBike());
    scene.add(this.group);
    this.syncVisuals();
  }

  public get isDriving(): boolean { return this.activeEntity !== null; }
  public getActiveSpec(): VehicleSpec | null { return this.activeEntity?.spec ?? null; }

  public getSnapshot(): Readonly<VehicleSnapshot> {
    const e = this.activeEntity;
    const ms = this.snapshot as { -readonly [K in keyof VehicleSnapshot]: VehicleSnapshot[K] };
    ms.activeId = e ? e.spec.id : null; ms.activeKind = e ? e.spec.kind : null; ms.activeLabel = e ? e.spec.label : '';
    ms.speedMs = e ? e.speed : 0; ms.speedKmh = e ? Math.round(Math.abs(e.speed) * 3.6) : 0;
    ms.engineOn = e ? e.engineOn : false; ms.gear = e ? e.gear : 'P'; ms.handbrake = e ? e.handbrake : true;
    ms.hornPulse = this.hornPulse; ms.x = e ? e.x : 0; ms.z = e ? e.z : 0;
    ms.yaw = e ? e.yaw : 0; ms.steerAngle = e ? e.steerAngle : 0;
    return this.snapshot;
  }

  public getMapBlips(): ReadonlyArray<VehicleMapBlip> {
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      const b = this.blips[i] as { -readonly [K in keyof VehicleMapBlip]: VehicleMapBlip[K] };
      b.x = e.x; b.z = e.z; b.yaw = e.yaw; b.active = e === this.activeEntity;
    }
    return this.blips;
  }

  public setNightGlow(factor: number): void {
    this.nightGlow = THREE.MathUtils.clamp(factor, 0, 1);
  }

  public getNearbyPrompt(playerPos: THREE.Vector3): { id: string; label: string; actionLabel: string } | null {
    if (this.activeEntity) return null;
    let best: VehicleEntity | null = null;
    let bestDistSq = INTERACT_DIST_SQ;
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      const dSq = (playerPos.x - e.x) ** 2 + (playerPos.z - e.z) ** 2;
      if (dSq <= bestDistSq) { bestDistSq = dSq; best = e; }
    }
    return best ? { id: `vehicle_${best.spec.id}`, label: best.spec.label, actionLabel: best.spec.promptLabel } : null;
  }

  public tryEnterNearest(playerPos: THREE.Vector3): VehicleId | null {
    const prompt = this.getNearbyPrompt(playerPos);
    if (!prompt) return null;
    const id = prompt.id.replace('vehicle_', '') as VehicleId;
    const target = this.entities.find((e) => e.spec.id === id);
    if (!target) return null;
    this.activeEntity = target;
    target.collider.active = false;
    this.onNotice?.(`Entered ${target.spec.label} · Start Engine (P -> D/R)`, false);
    return id;
  }

  public exitVehicle(playerPos: THREE.Vector3): boolean {
    const e = this.activeEntity;
    if (!e) return false;
    e.speed = 0; e.braking = false;
    placePlayerBesideVehicle(e, playerPos, this.obstacles, this.circles, this.worldDynBoxes, this.dynamicColliders);
    e.collider.active = true;
    updateVehicleColliderBox(e);
    this.activeEntity = null;
    return true;
  }

  public toggleEngine(): void {
    const e = this.activeEntity;
    if (!e) return;
    e.engineOn = !e.engineOn;
    this.audio.playIgnition(e.engineOn);
    this.onNotice?.(`${e.spec.label} Engine ${e.engineOn ? 'ON' : 'OFF'}`, false);
  }

  public setGear(next: Gear): void {
    const e = this.activeEntity;
    if (!e || e.gear === next) return;
    if (next === 'P' && Math.abs(e.speed) > 1.8) {
      this.hint('Slow down to shift into Park (P)', true);
      return;
    }
    e.gear = next;
    if (next === 'P') e.speed *= 0.2;
  }

  public toggleHandbrake(): void {
    const e = this.activeEntity;
    if (!e) return;
    e.handbrake = !e.handbrake;
    this.onNotice?.(e.handbrake ? 'Handbrake ON' : 'Handbrake OFF', false);
  }

  public honk(): void {
    if (!this.activeEntity) return;
    this.hornPulse = 1;
    this.audio.playHorn(this.activeEntity.spec.kind === 'bike');
    this.onNotice?.(this.activeEntity.spec.kind === 'bike' ? 'Beep! Beep!' : 'Honk!', false);
  }

  public resetVehiclePosition(id: VehicleId): void {
    const e = this.entities.find((item) => item.spec.id === id);
    if (!e) return;
    e.x = e.spec.spawnX; e.z = e.spec.spawnZ; e.yaw = e.spec.spawnYaw;
    e.speed = 0; e.steerAngle = 0; e.leanAngle = 0;
    e.engineOn = false; e.gear = 'P'; e.handbrake = true;
    updateVehicleColliderBox(e);
    this.syncVisuals();
  }

  public update(deltaSeconds: number, input: VehicleControlInput, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    if (this.hornPulse > 0) this.hornPulse = Math.max(0, this.hornPulse - dt * 2.8);
    const e = this.activeEntity;
    if (e) {
      stepVehiclePhysics(
        e, input, dt, this.obstacles, this.circles, this.worldDynBoxes, this.dynamicColliders,
        this.handleHint, this.onImpact, this.npcColliders,
      );
      const mutPos = playerState.position;
      mutPos.set(e.x, e.spec.kind === 'bike' ? 0.34 : 0, e.z);
      if (e.spec.kind === 'bike') {
        mutPos.x += Math.sin(e.yaw) * 0.16;
        mutPos.z += Math.cos(e.yaw) * 0.16;
      }
      (playerState as { yaw: number }).yaw = e.yaw;
      (playerState as { speed: number }).speed = Math.abs(e.speed);
    }
    this.syncVisuals();
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.entities.length; i += 1) {
      const ds = this.entities[i].rig.disposables;
      for (let j = 0; j < ds.length; j += 1) ds[j].dispose();
    }
    this.audio.dispose();
  }

  private addEntity(spec: VehicleSpec, rig: VehicleRig): void {
    const collider: DynamicBoxCollider = { box: new THREE.Box3(), active: true };
    const ent: VehicleEntity = {
      spec, rig, collider, x: spec.spawnX, z: spec.spawnZ, yaw: spec.spawnYaw,
      speed: 0, steerAngle: 0, wheelSpin: 0, leanAngle: 0,
      engineOn: false, gear: 'P', handbrake: true, braking: false,
    };
    this.entities.push(ent);
    this.dynamicColliders.push(collider);
    this.blips.push({ id: spec.id, kind: spec.kind, label: spec.label, x: ent.x, z: ent.z, yaw: ent.yaw, active: false });
    updateVehicleColliderBox(ent);
    this.group.add(rig.root);
  }

  private syncVisuals(): void {
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;
      e.rig.leanPivot.rotation.z = e.leanAngle;
      for (let p = 0; p < e.rig.frontSteerPivots.length; p += 1) e.rig.frontSteerPivots[p].rotation.y = e.steerAngle;
      for (let w = 0; w < e.rig.spinWheels.length; w += 1) e.rig.spinWheels[w].rotation.x = -e.wheelSpin;
      e.rig.headlightMat.emissiveIntensity = e.engineOn ? 0.45 + this.nightGlow * 2.2 : 0.18 + this.nightGlow * 0.9;
      e.rig.brakeLightMat.emissiveIntensity = e.braking || e.gear === 'R' ? 2.8 : 0.7 + this.nightGlow * 1.45;
    }
  }

  private readonly handleHint = (text: string, warn: boolean): void => {
    this.hint(text, warn);
  };

  private hint(text: string, warn: boolean): void {
    const now = performance.now();
    if (now - this.lastHintAt < 1100) return;
    this.lastHintAt = now;
    this.onNotice?.(text, warn);
  }
}
