import * as THREE from 'three';
import type { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import type { MemoryStore } from '../memory/MemoryStore';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerState } from '../player/PlayerController';
import type { PlayerModel } from '../player/PlayerModel';
import { FlyingSchool } from '../training/flying/FlyingSchool';
import { FlyingSchoolHUD } from '../training/flying/FlyingSchoolHUD';
import { FlyingSchoolRings } from '../training/flying/FlyingSchoolRings';
import type { AirMapData } from '../ui/AirstripMapLayer';
import type { ProfileLayout } from '../ui/ButtonLayoutDefaults';
import { CockpitChecklistUI } from '../ui/CockpitChecklistUI';
import { FlightControlsUI } from '../ui/FlightControlsUI';
import { PlaneController } from '../vehicles/PlaneController';
import { FLIGHT_SCHOOL_ZONE } from '../world/AirstripData';
import { AirstripZone } from '../world/AirstripZone';
import type { Atmosphere } from '../world/Atmosphere';
import type { ActiveInteractPrompt } from './LivingWorldWiring';

const SCHOOL_REACH_SQ = FLIGHT_SCHOOL_ZONE.radius * FLIGHT_SCHOOL_ZONE.radius;

/** Coordinates Piece #8 Training Airstrip, Aeroplane, Flight HUD, Cockpit Checklist, Flying School, and Chase Cam. */
export class AviationWiring {
  public readonly airstrip: AirstripZone;
  public readonly plane: PlaneController;
  public readonly school: FlyingSchool;
  private readonly rings: FlyingSchoolRings;
  private readonly flightUI: FlightControlsUI;
  private readonly cockpitUI: CockpitChecklistUI;
  private readonly schoolHUD: FlyingSchoolHUD;
  private readonly playerModel: PlayerModel;
  private readonly cameraCtrl: ThirdPersonCamera;
  private readonly atmosphere: Atmosphere;
  private readonly onToggleOnFoot: (visible: boolean) => void;
  private noticeText = '';
  private noticeTimer = 0;
  private readonly pilotPos = new THREE.Vector3();
  private readonly pilotEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private isOverlayBlockedFn: () => boolean = () => false;

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    airstrip: AirstripZone,
    obstacles: readonly THREE.Box3[],
    circles: readonly CircleCollider[],
    dynBoxes: readonly DynamicBoxCollider[],
    playerModel: PlayerModel,
    cameraCtrl: ThirdPersonCamera,
    atmosphere: Atmosphere,
    memoryStore: MemoryStore,
    onToggleOnFoot: (visible: boolean) => void,
    onExitPlayerPos: () => THREE.Vector3,
  ) {
    this.playerModel = playerModel;
    this.cameraCtrl = cameraCtrl;
    this.atmosphere = atmosphere;
    this.onToggleOnFoot = onToggleOnFoot;

    this.airstrip = airstrip;
    this.rings = new FlyingSchoolRings(scene);
    this.plane = new PlaneController(scene, obstacles, circles, dynBoxes, (msg, warn) => this.pushNotice(msg, !!warn));
    this.cockpitUI = new CockpitChecklistUI(container, this.plane);

    this.school = new FlyingSchool(
      memoryStore,
      this.plane,
      this.rings,
      (msg, warn) => this.pushNotice(msg, !!warn),
      (guided) => this.cockpitUI.open(guided),
    );
    this.plane.setChecklistCompleteCallback((errors) => this.school.handleChecklistCompleted(errors));
    this.plane.setCrashCallback((reason) => this.school.abortLesson(reason));

    this.schoolHUD = new FlyingSchoolHUD(container, this.school, () => this.boardPlane(false));
    this.flightUI = new FlightControlsUI(container, {
      onCycleFlaps: () => this.plane.cycleFlaps(),
      onToggleGear: () => this.plane.toggleGear(),
      onToggleLights: () => this.plane.toggleLights(),
      onOpenCockpit: () => { if (!this.plane.state.airborne) this.cockpitUI.open(!this.school.isLessonActive || this.school.currentMode === 'guided'); },
      onExit: () => this.exit(onExitPlayerPos()),
      isBlocked: () => this.isOverlayBlockedFn(),
    });
  }

  public setBlockedProvider(fn: () => boolean): void { this.isOverlayBlockedFn = fn; }
  public get isFlying(): boolean { return this.plane.isBoarded; }
  public getActiveKind(): 'plane_ground' | 'plane_air' | null {
    return !this.plane.isBoarded ? null : this.plane.state.airborne ? 'plane_air' : 'plane_ground';
  }
  public isOverlayOpen(): boolean { return this.cockpitUI.isOpen() || this.schoolHUD.isOpen(); }
  public closeOverlay(): void { this.cockpitUI.close(); this.schoolHUD.close(); }
  public applyAeroplaneLayout(layout: Readonly<ProfileLayout>): void { this.flightUI.applyLayout(layout); }
  public getNoticeText(): string { return this.noticeText; }
  public setNightGlow(factor: number): void { this.airstrip.setNightGlow(factor); }

  public getAirMapData(): AirMapData {
    return { plane: this.plane.getMapBlip(), waypoints: this.rings.getMapWaypoints() };
  }

  public getPrompt(playerPos: THREE.Vector3): ActiveInteractPrompt | null {
    if (this.plane.isBoarded) return null;
    if (this.plane.isPlayerNear(playerPos)) return { id: 'board_plane', label: 'TRAINER AIRCRAFT', actionLabel: 'BOARD PLANE' };
    const dx = playerPos.x - FLIGHT_SCHOOL_ZONE.x;
    const dz = playerPos.z - FLIGHT_SCHOOL_ZONE.z;
    if (dx * dx + dz * dz <= SCHOOL_REACH_SQ) return { id: 'flying_school', label: 'FLIGHT SCHOOL', actionLabel: 'FLIGHT SCHOOL' };
    return null;
  }

  public tryInteract(playerPos: THREE.Vector3): boolean {
    if (this.plane.isBoarded) return false;
    if (this.plane.isPlayerNear(playerPos)) { this.boardPlane(true); return true; }
    const dx = playerPos.x - FLIGHT_SCHOOL_ZONE.x;
    const dz = playerPos.z - FLIGHT_SCHOOL_ZONE.z;
    if (dx * dx + dz * dz <= SCHOOL_REACH_SQ) { this.schoolHUD.open(); return true; }
    return false;
  }

  public exit(playerPos: THREE.Vector3): boolean {
    if (!this.plane.exit(playerPos)) return false;
    this.syncMode(false);
    return true;
  }

  public update(dt: number, playerState: PlayerState, camera: THREE.PerspectiveCamera): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (this.noticeTimer > 0) {
      this.noticeTimer = Math.max(0, this.noticeTimer - safeDt);
      if (this.noticeTimer === 0) this.noticeText = '';
    }

    const thrOverride = this.flightUI.consumeThrottleOverride();
    const thrStep = this.flightUI.consumeThrottleStep();
    if (this.plane.isBoarded) {
      if (thrOverride !== null) this.plane.state.throttle = thrOverride;
      else if (thrStep !== 0) this.plane.state.throttle = Math.max(0, Math.min(1, this.plane.state.throttle + thrStep));
    }
    const input = this.flightUI.consumeInput();
    const snap = this.plane.update(safeDt, input);
    this.flightUI.update(snap, this.plane.canExitSafely);

    if (this.plane.isBoarded) {
      playerState.position.set(snap.x, snap.y, snap.z);
      this.pilotEuler.set(snap.pitch, snap.yaw, -snap.roll);
      this.pilotPos.set(0, 0.94, -0.35).applyEuler(this.pilotEuler);
      this.pilotPos.x += snap.x; this.pilotPos.y += snap.y; this.pilotPos.z += snap.z;
      this.playerModel.group.visible = true;
      this.playerModel.group.rotation.order = 'YXZ';
      this.playerModel.update(safeDt, {
        position: this.pilotPos, yaw: snap.yaw,
        stance: 'sit', driveMode: 'plane',
        moving: false, sprinting: false, grounded: true, aiming: false, speed: 0,
      });
      this.playerModel.group.rotation.set(snap.pitch, snap.yaw, -snap.roll);
      this.cameraCtrl.setFlightChase({
        x: snap.x, y: snap.y, z: snap.z, yaw: snap.yaw,
        pitch: snap.pitch, roll: snap.roll, speedMs: snap.speedMs, airborne: snap.airborne,
      });
      this.atmosphere.setAirborneView(snap.airborne, snap.y);
    } else {
      this.atmosphere.setAirborneView(false, 0);
    }

    this.schoolHUD.updateBanner(this.school.update(safeDt, snap));
    this.airstrip.update(safeDt, camera);
  }

  public reset(): void {
    this.school.abortLesson();
    this.plane.isBoarded = false;
    this.plane.resetToApron(true);
    this.syncMode(false);
  }

  public dispose(): void {
    this.schoolHUD.dispose();
    this.cockpitUI.dispose();
    this.flightUI.dispose();
    this.rings.dispose();
    this.plane.dispose();
    this.airstrip.dispose();
  }

  private boardPlane(autoOpenChecklist: boolean): void {
    this.plane.board();
    this.syncMode(true);
    if (autoOpenChecklist && !this.plane.state.ignitionRunning) this.cockpitUI.open(true);
  }

  private syncMode(flying: boolean): void {
    this.flightUI.setVisible(flying);
    this.onToggleOnFoot(!flying);
    if (!flying) {
      this.playerModel.group.visible = true;
      this.playerModel.group.rotation.set(0, this.playerModel.group.rotation.y, 0);
      this.cameraCtrl.setFlightChase(null);
      this.atmosphere.setAirborneView(false, 0);
    }
  }

  private pushNotice(text: string, _warn: boolean): void {
    this.noticeText = text;
    this.noticeTimer = 2.8;
  }
}
