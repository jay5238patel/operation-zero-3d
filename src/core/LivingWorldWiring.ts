import type * as THREE from 'three';
import type { CharacterMemory } from '../memory/MemorySchema';
import type { MemoryStore } from '../memory/MemoryStore';
import { NPCManager, type NPCMapBlip } from '../npcs/NPCManager';
import type { PlayerState } from '../player/PlayerController';
import type { StationPrompt } from '../training/survival/SurvivalStations';
import { NPCInspectUI } from '../ui/NPCInspectUI';
import { SpyWatchUI } from '../ui/SpyWatchUI';
import { CalendarClock } from '../world/CalendarClock';
import { TownDistrict } from '../world/TownDistrict';

export type ActiveInteractPrompt =
  | StationPrompt
  | { readonly id: string; readonly label: string; readonly actionLabel: string };

/** Wires Piece #6 CalendarClock, TownDistrict, NPCManager, SpyWatchUI, and NPCInspectUI cleanly. */
export class LivingWorldWiring {
  public readonly clock: CalendarClock;
  public readonly npcs: NPCManager;
  private readonly district: TownDistrict;
  private readonly spyWatch: SpyWatchUI;
  private readonly npcInspect: NPCInspectUI;
  private onJumpRedraw?: () => void;

  constructor(
    container: HTMLElement,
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
    this.district.setOfficeOpen(this.clock.getSnapshot().officeOpen);
    this.npcs = new NPCManager(scene, memoryStore, this.clock.getSnapshot());
    this.npcInspect = new NPCInspectUI(container);
    this.spyWatch = new SpyWatchUI(container, this.clock, {
      getPopulationCounts: () => this.npcs.getPopulationCounts(),
      onTimeJump: () => {
        this.district.setOfficeOpen(this.clock.getSnapshot().officeOpen);
        this.onJumpRedraw?.();
      },
    });
  }

  public bindJumpRedraw(fn: () => void): void {
    this.onJumpRedraw = fn;
  }

  public getNpcBlips(): ReadonlyArray<NPCMapBlip> {
    return this.npcs.getMapBlips();
  }

  public isOfficeOpen(): boolean {
    return this.clock.getSnapshot().officeOpen;
  }

  public isOverlayOpen(): boolean {
    return this.spyWatch.isOpen() || this.npcInspect.isOpen();
  }

  public applySavedMemory(memory: CharacterMemory, playerState: PlayerState): void {
    this.clock.applySavedState(memory.watchState);
    const snap = this.clock.getSnapshot();
    this.district.setOfficeOpen(snap.officeOpen);
    this.npcs.update(0, snap, playerState);
    this.spyWatch.refresh(true);
  }

  public update(deltaSeconds: number, playerState: PlayerState): void {
    this.clock.update(deltaSeconds);
    const snap = this.clock.getSnapshot();
    this.district.setOfficeOpen(snap.officeOpen);
    this.npcs.update(deltaSeconds, snap, playerState);
    this.spyWatch.refresh(false);
  }

  public syncStatic(playerState: PlayerState): void {
    const snap = this.clock.getSnapshot();
    this.district.setOfficeOpen(snap.officeOpen);
    this.npcs.update(0, snap, playerState);
    this.spyWatch.refresh(false);
  }

  public pickPrompt(stationPrompt: StationPrompt | null): ActiveInteractPrompt | null {
    const npcPrompt = this.npcs.getActivePrompt();
    if (npcPrompt) {
      return { id: npcPrompt.id, label: npcPrompt.name, actionLabel: npcPrompt.actionLabel };
    }
    return stationPrompt;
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
  }
}
