import type * as THREE from 'three';
import type { CharacterMemory } from '../memory/MemorySchema';
import type { MemoryStore } from '../memory/MemoryStore';
import { NPCManager, type NPCMapBlip } from '../npcs/NPCManager';
import type { PlayerState } from '../player/PlayerController';
import type { StationPrompt } from '../training/survival/SurvivalStations';
import { NPCInspectUI } from '../ui/NPCInspectUI';
import { SpyWatchUI } from '../ui/SpyWatchUI';
import { Atmosphere } from '../world/Atmosphere';
import { CalendarClock } from '../world/CalendarClock';
import type { HouseSwitchPrompt } from '../world/HouseAppliances';
import { HouseOccupancySync } from '../world/HouseOccupancySync';
import {
  CAFETERIA_COUNTER_PROMPT_X,
  CAFETERIA_COUNTER_PROMPT_Z,
  CAFETERIA_REACH_SQ,
} from '../world/MarketCafeteria';
import { findNearestAvailableSeat, type PlayerSeatSlot } from '../world/SeatingSystem';
import { TownDistrict } from '../world/TownDistrict';

export type ActiveInteractPrompt =
  | StationPrompt
  | { readonly id: string; readonly label: string; readonly actionLabel: string };

/** Wires CalendarClock, Atmosphere, TownDistrict (2F Office, switches/fans, Cafeteria), NPCManager, SpyWatchUI, and NPCInspectUI. */
export class LivingWorldWiring {
  public readonly clock: CalendarClock;
  public readonly npcs: NPCManager;
  public readonly atmosphere: Atmosphere;
  private readonly district: TownDistrict;
  private readonly occupancySync = new HouseOccupancySync();
  private readonly spyWatch: SpyWatchUI;
  private readonly npcInspect: NPCInspectUI;
  private onJumpRedraw?: () => void;
  private onNightGlow?: (factor: number) => void;

  constructor(
    container: HTMLElement,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    worldGroup: THREE.Group,
    district: TownDistrict,
    memoryStore: MemoryStore,
  ) {
    this.district = district;
    this.clock = new CalendarClock(scene, worldGroup, (watchState, flushNow) => {
      memoryStore.data.watchState = watchState;
      memoryStore.markDirty(false);
      if (flushNow) void memoryStore.flush(false);
    });
    const initSnap = this.clock.getSnapshot();
    this.atmosphere = new Atmosphere(renderer, scene, initSnap.phase);
    this.atmosphere.syncClockTime(initSnap.hour, initSnap.minute, initSnap.second);
    this.district.setOfficeOpen(initSnap.officeOpen, initSnap.officeLunchBreak);
    this.district.setCafeteriaOpen(initSnap.cafeteriaOpen);
    this.district.setNightGlow(this.atmosphere.nightGlow);

    this.npcs = new NPCManager(scene, memoryStore, initSnap);
    this.npcs.setCelestialProvider(() => this.atmosphere.getCelestialState());
    this.occupancySync.sync(this.district.enterables.appliances, this.npcs, this.atmosphere.nightGlow, true);
    this.npcInspect = new NPCInspectUI(container);
    this.spyWatch = new SpyWatchUI(container, this.clock, {
      getPopulationCounts: () => this.npcs.getPopulationCounts(),
      onTimeJump: () => {
        const snap = this.clock.getSnapshot();
        this.atmosphere.applyPhase(snap.phase, 1);
        this.atmosphere.syncClockTime(snap.hour, snap.minute, snap.second);
        this.district.setOfficeOpen(snap.officeOpen, snap.officeLunchBreak);
        this.district.setCafeteriaOpen(snap.cafeteriaOpen);
        this.district.setNightGlow(this.atmosphere.nightGlow);
        this.onNightGlow?.(this.atmosphere.nightGlow);
        this.onJumpRedraw?.();
      },
    });
  }

  public bindJumpRedraw(fn: () => void): void { this.onJumpRedraw = fn; }
  public bindNightGlow(fn: (factor: number) => void): void { this.onNightGlow = fn; fn(this.atmosphere.nightGlow); }
  public attachTopBarActions(logbookBtn: HTMLButtonElement, settingsBtn: HTMLButtonElement): void {
    this.spyWatch.attachTopBarActions(logbookBtn, settingsBtn);
  }
  public getTopBarElement(): HTMLElement { return this.spyWatch.getTopBarElement(); }
  public getNpcBlips(): ReadonlyArray<NPCMapBlip> { return this.npcs.getMapBlips(); }
  public isOfficeOpen(): boolean { return this.clock.getSnapshot().officeOpen; }
  public isCafeteriaOpen(): boolean { return this.clock.getSnapshot().cafeteriaOpen; }
  public isOverlayOpen(): boolean { return this.spyWatch.isOpen() || this.npcInspect.isOpen(); }
  public getDoorFeedback(): string { return this.district.enterables.getFeedbackText(); }
  public getSwitchPrompt(playerPos: THREE.Vector3): HouseSwitchPrompt | null {
    return this.district.enterables.appliances.getActiveSwitchPrompt(playerPos);
  }
  public toggleHouseLight(houseIndex: number): boolean {
    return this.district.enterables.appliances.toggleLight(houseIndex);
  }
  public toggleHouseFan(houseIndex: number): boolean {
    return this.district.enterables.appliances.toggleFan(houseIndex);
  }
  public findNearestSeat(playerPos: THREE.Vector3): PlayerSeatSlot | null {
    return findNearestAvailableSeat(playerPos, (x, z, fy, rSq) => this.npcs.isNpcOccupyingSeat(x, z, fy, rSq));
  }
  public getCafeteriaPrompt(playerPos: THREE.Vector3): ActiveInteractPrompt | null {
    if (playerPos.y > 1.2) return null;
    const dx = playerPos.x - CAFETERIA_COUNTER_PROMPT_X;
    const dz = playerPos.z - CAFETERIA_COUNTER_PROMPT_Z;
    if (dx * dx + dz * dz > CAFETERIA_REACH_SQ) return null;
    return this.isCafeteriaOpen()
      ? { id: 'cafeteria', label: 'MARKET CAFETERIA', actionLabel: 'BUY · CAFETERIA' }
      : { id: 'cafeteria', label: 'MARKET CAFETERIA', actionLabel: 'CAFETERIA CLOSED' };
  }

  public applySavedMemory(memory: CharacterMemory, playerState: PlayerState): void {
    this.clock.applySavedState(memory.watchState);
    const snap = this.clock.getSnapshot();
    this.atmosphere.applyPhase(snap.phase, 1);
    this.atmosphere.syncClockTime(snap.hour, snap.minute, snap.second);
    this.atmosphere.followPlayer(playerState.position);
    this.district.setOfficeOpen(snap.officeOpen, snap.officeLunchBreak);
    this.district.setCafeteriaOpen(snap.cafeteriaOpen);
    this.district.setNightGlow(this.atmosphere.nightGlow);
    this.onNightGlow?.(this.atmosphere.nightGlow);
    this.npcs.update(0, snap, playerState, this.district.enterables.dynamicColliders);
    this.occupancySync.sync(this.district.enterables.appliances, this.npcs, this.atmosphere.nightGlow, true);
    this.district.enterables.update(0.016, playerState.position, snap.officeOpen, false, undefined, this.atmosphere.nightGlow);
    this.atmosphere.setIndoorDimFactor(this.district.enterables.getIndoorDimFactor());
    this.spyWatch.refresh(true);
  }

  public update(deltaSeconds: number, playerState: PlayerState, camera: THREE.PerspectiveCamera): void {
    this.clock.update(deltaSeconds);
    const snap = this.clock.getSnapshot();
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    this.atmosphere.applyPhase(snap.phase, 1 - Math.exp(-3.2 * dt));
    this.atmosphere.syncClockTime(snap.hour, snap.minute, snap.second);
    this.npcs.update(deltaSeconds, snap, playerState, this.district.enterables.dynamicColliders);
    this.occupancySync.sync(this.district.enterables.appliances, this.npcs, this.atmosphere.nightGlow, false);
    this.district.enterables.update(
      deltaSeconds, playerState.position, snap.officeOpen,
      this.npcs.isOfficeNpcNearDoor(), (dx, dz) => this.npcs.isNpcNearDoor(dx, dz),
      this.atmosphere.nightGlow,
    );
    this.atmosphere.setIndoorDimFactor(this.district.enterables.getIndoorDimFactor());
    this.atmosphere.followPlayer(playerState.position);
    this.atmosphere.followCamera(camera);
    this.district.setOfficeOpen(snap.officeOpen, snap.officeLunchBreak);
    this.district.setCafeteriaOpen(snap.cafeteriaOpen);
    this.district.setNightGlow(this.atmosphere.nightGlow);
    this.onNightGlow?.(this.atmosphere.nightGlow);
    this.district.updateSigns(camera);
    this.spyWatch.refresh(false);
  }

  public syncStatic(playerState: PlayerState, camera?: THREE.PerspectiveCamera): void {
    const snap = this.clock.getSnapshot();
    this.atmosphere.applyPhase(snap.phase, 1);
    this.atmosphere.syncClockTime(snap.hour, snap.minute, snap.second);
    this.atmosphere.followPlayer(playerState.position);
    this.npcs.update(0, snap, playerState, this.district.enterables.dynamicColliders);
    this.occupancySync.sync(this.district.enterables.appliances, this.npcs, this.atmosphere.nightGlow, true);
    this.district.enterables.update(0.016, playerState.position, snap.officeOpen, false, undefined, this.atmosphere.nightGlow);
    this.atmosphere.setIndoorDimFactor(this.district.enterables.getIndoorDimFactor());
    this.district.setOfficeOpen(snap.officeOpen, snap.officeLunchBreak);
    this.district.setCafeteriaOpen(snap.cafeteriaOpen);
    this.district.setNightGlow(this.atmosphere.nightGlow);
    this.onNightGlow?.(this.atmosphere.nightGlow);
    if (camera) {
      this.atmosphere.followCamera(camera);
      this.district.updateSigns(camera);
    }
    this.spyWatch.refresh(false);
  }

  public pickPrompt(stationPrompt: StationPrompt | null, playerPos?: THREE.Vector3): ActiveInteractPrompt | null {
    if (playerPos) {
      const doorPrompt = this.district.enterables.getActivePrompt(playerPos, this.clock.getSnapshot().officeOpen);
      if (doorPrompt) return doorPrompt;
      const cafePrompt = this.getCafeteriaPrompt(playerPos);
      if (cafePrompt) return cafePrompt;
      const seat = this.findNearestSeat(playerPos);
      if (seat) return { id: 'player_sit', label: seat.label, actionLabel: 'SIT' };
    }
    const npcPrompt = this.npcs.getActivePrompt();
    if (npcPrompt) return { id: npcPrompt.id, label: npcPrompt.name, actionLabel: npcPrompt.actionLabel };
    return stationPrompt;
  }

  public tryInteractDoor(playerPos: THREE.Vector3): boolean {
    return this.district.enterables.tryInteract(playerPos, this.clock.getSnapshot().officeOpen);
  }

  public tryInspectNpc(): boolean {
    if (!this.npcs.getActivePrompt()) return false;
    const result = this.npcs.inspectNearest();
    if (!result) return false;
    this.npcInspect.open(result);
    return true;
  }

  public dispose(): void {
    this.spyWatch.dispose();
    this.npcInspect.dispose();
    this.npcs.dispose();
    this.district.dispose();
    this.atmosphere.dispose();
  }
}
