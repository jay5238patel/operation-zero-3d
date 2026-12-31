import * as THREE from 'three';
import type { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import type { MemoryStore } from '../memory/MemoryStore';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerState } from '../player/PlayerController';
import type { PlayerModel } from '../player/PlayerModel';
import { DrivingSchool, type ActiveLessonState } from '../training/driving/DrivingSchool';
import { DrivingSchoolHUD } from '../training/driving/DrivingSchoolHUD';
import type { ProfileLayout } from '../ui/ButtonLayoutDefaults';
import type { ActiveInteractPrompt } from './LivingWorldWiring';
import type { MapBeacon } from '../ui/VehicleMapLayer';
import { VehicleControlsUI } from '../ui/VehicleControlsUI';
import { DrivingYardBuilder } from '../vehicles/DrivingYardBuilder';
import { VehicleController } from '../vehicles/VehicleController';
import { DRIVING_SCHOOL_ZONE, type VehicleMapBlip } from '../vehicles/VehicleTypes';
import type { WorldTextures } from '../world/WorldTextures';

const SCHOOL_REACH_SQ = DRIVING_SCHOOL_ZONE.radius * DRIVING_SCHOOL_ZONE.radius;

/** Coordinates Piece #7 Driving Yard, Car/Bike controller, Driving HUD, Driving School, and camera chase. */
export class VehiclesWiring {
  public readonly yard: DrivingYardBuilder;
  public readonly controller: VehicleController;
  public readonly school: DrivingSchool;
  private readonly controlsUI: VehicleControlsUI;
  private readonly schoolHUD: DrivingSchoolHUD;
  private readonly playerModel: PlayerModel;
  private readonly thirdPersonCamera: ThirdPersonCamera;
  private readonly onToggleOnFootHUD: (visible: boolean) => void;

  private activeLessonState: ActiveLessonState | null = null;
  private noticeText = '';
  private noticeTimer = 0;
  private readonly seatPos = new THREE.Vector3();
  private readonly chaseState = {
    active: true, distance: 7.4, pivotY: 1.95, yaw: 0, speed: 0, maxSpeed: 17.5, gear: 'P' as 'P' | 'R' | 'N' | 'D', steerAngle: 0,
  };

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    textures: WorldTextures,
    obstacles: readonly THREE.Box3[],
    circles: readonly CircleCollider[],
    worldDynBoxes: readonly DynamicBoxCollider[],
    playerModel: PlayerModel,
    thirdPersonCamera: ThirdPersonCamera,
    memoryStore: MemoryStore,
    onToggleOnFootHUD: (visible: boolean) => void,
    onExitPlayerPos: () => THREE.Vector3,
    npcColliders: readonly CircleCollider[] = [],
  ) {
    this.playerModel = playerModel;
    this.thirdPersonCamera = thirdPersonCamera;
    this.onToggleOnFootHUD = onToggleOnFootHUD;

    this.yard = new DrivingYardBuilder(scene, textures);
    this.school = new DrivingSchool(memoryStore, (msg) => this.pushNotice(msg));
    this.schoolHUD = new DrivingSchoolHUD(container, this.school);

    this.controller = new VehicleController(
      scene,
      obstacles,
      circles,
      worldDynBoxes,
      (impactKmh) => this.school.recordImpact(impactKmh),
      (msg) => this.pushNotice(msg),
      npcColliders,
    );

    this.controlsUI = new VehicleControlsUI(container, {
      onToggleEngine: () => this.controller.toggleEngine(),
      onToggleLights: () => this.controller.toggleLights(),
      onSetGear: (gear) => this.controller.setGear(gear),
      onShiftTier: (delta) => this.controller.shiftDriveTier(delta),
      onToggleHandbrake: () => this.controller.toggleHandbrake(),
      onHorn: () => this.controller.honk(),
      onExit: () => {
        if (this.controller.exitVehicle(onExitPlayerPos())) {
          this.syncMode(false);
        }
      },
    });
  }

  public get isDriving(): boolean {
    return this.controller.isDriving;
  }

  public getActiveKind(): 'car' | 'bike' | null {
    return this.controller.getActiveSpec()?.kind ?? null;
  }

  public isOverlayOpen(): boolean {
    return this.schoolHUD.isOpen();
  }

  public closeOverlay(): void {
    this.schoolHUD.close();
  }

  public applyCarLayout(layout: Readonly<ProfileLayout>): void {
    this.controlsUI.applyLayout(layout);
  }

  public getVehicleBlips(): ReadonlyArray<VehicleMapBlip> {
    return this.controller.getMapBlips();
  }

  public getLessonBeacon(): MapBeacon | null {
    return this.activeLessonState?.beacon ?? null;
  }

  public getNoticeText(): string {
    return this.noticeText;
  }

  public setNightGlow(factor: number): void {
    this.controller.setNightGlow(factor);
  }

  public getPrompt(playerPos: THREE.Vector3): ActiveInteractPrompt | null {
    if (this.controller.isDriving) return null;
    const vehPrompt = this.controller.getNearbyPrompt(playerPos);
    if (vehPrompt) return vehPrompt;
    const dx = playerPos.x - DRIVING_SCHOOL_ZONE.x;
    const dz = playerPos.z - DRIVING_SCHOOL_ZONE.z;
    if (dx * dx + dz * dz <= SCHOOL_REACH_SQ) {
      return { id: 'driving_school', label: 'DRIVING SCHOOL', actionLabel: 'DRIVING SCHOOL' };
    }
    return null;
  }

  public tryInteract(playerPos: THREE.Vector3): boolean {
    if (this.controller.isDriving) return false;
    const vehId = this.controller.tryEnterNearest(playerPos);
    if (vehId) {
      this.syncMode(true);
      return true;
    }
    const dx = playerPos.x - DRIVING_SCHOOL_ZONE.x;
    const dz = playerPos.z - DRIVING_SCHOOL_ZONE.z;
    if (dx * dx + dz * dz <= SCHOOL_REACH_SQ) {
      this.schoolHUD.open();
      return true;
    }
    return false;
  }

  public exit(playerPos: THREE.Vector3): boolean {
    if (!this.controller.exitVehicle(playerPos)) return false;
    this.syncMode(false);
    return true;
  }

  public update(deltaSeconds: number, playerState: PlayerState, camera: THREE.PerspectiveCamera): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (this.noticeTimer > 0) {
      this.noticeTimer = Math.max(0, this.noticeTimer - dt);
      if (this.noticeTimer === 0) this.noticeText = '';
    }

    const input = this.controlsUI.consumeInput();
    this.controller.update(dt, input, playerState);
    const snap = this.controller.getSnapshot();
    this.controlsUI.update(snap);

    const activeSpec = this.controller.getActiveSpec();
    if (activeSpec) {
      this.playerModel.group.visible = true;
      const isBike = activeSpec.kind === 'bike';
      const lean = isBike ? this.controller.getActiveLean() : 0;
      const lx = isBike ? -Math.sin(lean) * 0.48 : -0.36;
      const ly = isBike ? 0.30 - (1 - Math.cos(lean)) * 0.35 : 0.02;
      const lz = isBike ? 0.32 : 0.02;
      const cosY = Math.cos(snap.yaw);
      const sinY = Math.sin(snap.yaw);
      this.seatPos.set(snap.x + cosY * lx + sinY * lz, ly, snap.z - sinY * lx + cosY * lz);
      this.playerModel.group.rotation.order = 'YXZ';
      this.playerModel.group.rotation.set(0, snap.yaw, lean);
      this.playerModel.update(dt, {
        position: this.seatPos, yaw: snap.yaw,
        stance: 'sit', driveMode: isBike ? 'bike' : 'car',
        moving: false, sprinting: false, grounded: true, aiming: false, speed: 0,
      });
      this.chaseState.distance = activeSpec.chaseDistance;
      this.chaseState.pivotY = activeSpec.chasePivotY;
      this.chaseState.yaw = snap.yaw;
      this.chaseState.speed = snap.speedMs;
      this.chaseState.maxSpeed = activeSpec.maxForwardSpeed;
      this.chaseState.gear = snap.gear;
      this.chaseState.steerAngle = snap.steerAngle;
      this.thirdPersonCamera.setVehicleChase(this.chaseState);
    }

    this.activeLessonState = this.school.update(dt, snap);
    this.schoolHUD.updateBanner(this.activeLessonState);
    this.yard.setBeacon(this.activeLessonState?.beacon ?? null);
    this.yard.update(dt, camera);
  }

  public reset(): void {
    this.school.abortLesson();
    this.controller.resetVehiclePosition('car');
    this.controller.resetVehiclePosition('bike');
    this.syncMode(false);
  }

  public dispose(): void {
    this.schoolHUD.dispose();
    this.controlsUI.dispose();
    this.controller.dispose();
    this.yard.dispose();
  }

  private syncMode(driving: boolean): void {
    this.controlsUI.setVisible(driving);
    this.onToggleOnFootHUD(!driving);
    if (!driving) {
      this.playerModel.group.visible = true;
      this.playerModel.group.rotation.set(0, this.playerModel.group.rotation.y, 0);
      this.thirdPersonCamera.setVehicleChase(null);
    }
  }

  private pushNotice(text: string): void {
    this.noticeText = text;
    this.noticeTimer = 2.6;
  }
}
