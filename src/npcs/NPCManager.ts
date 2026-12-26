import * as THREE from 'three';
import type { MemoryStore } from '../memory/MemoryStore';
import type { PlayerState } from '../player/PlayerController';
import type { ClockSnapshot } from '../world/CalendarClock';
import { buildNPCModelRig, createNPCSharedResources, type NPCSharedResources } from './NPCModelBuilder';
import { animateNpcEntity, stepNpcEntity, type NPCEntity } from './NPCMotion';
import { NPC_ROSTER } from './NPCRoster';
import { resolveNpcSchedule, type NPCRoutineTarget } from './NPCSchedule';

export interface NPCMapBlip {
  x: number;
  z: number;
  color: string;
  sleeping: boolean;
}

export interface NPCPrompt {
  readonly id: string;
  readonly name: string;
  readonly job: string;
  readonly routineLabel: string;
  readonly zoneLabel: string;
  readonly actionLabel: string;
}

export interface NPCInspectResult {
  readonly name: string;
  readonly job: string;
  readonly routineLabel: string;
  readonly zoneLabel: string;
  readonly isSleeping: boolean;
  readonly newlyLogged: boolean;
  readonly timeStampLabel: string;
}

export interface ZonePopulationCounts {
  houses: number;
  office: number;
  market: number;
  park: number;
}

const INSPECT_RADIUS_SQ = 2.85 * 2.85;

/** Manages 10 autonomous scheduled civilian NPCs, proximity inspection, Intel logging, and map blips. */
export class NPCManager {
  public readonly group = new THREE.Group();
  private readonly store: MemoryStore;
  private readonly shared: NPCSharedResources;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly entities: NPCEntity[] = [];
  private readonly mapBlips: NPCMapBlip[] = [];
  private readonly counts: ZonePopulationCounts = { houses: 0, office: 0, market: 0, park: 0 };

  private lastJumpVersion = -1;
  private nearestIndex = -1;
  private nearestPrompt: NPCPrompt | null = null;
  private lastPromptId = '';
  private lastPromptRoutine = '';
  private lastClockLabel = '';

  constructor(scene: THREE.Scene, store: MemoryStore, initialClock: Readonly<ClockSnapshot>) {
    this.store = store;
    this.group.name = 'LivingNPCs';
    this.shared = createNPCSharedResources();

    for (let i = 0; i < NPC_ROSTER.length; i += 1) {
      const def = NPC_ROSTER[i];
      const rig = buildNPCModelRig(def, this.shared, this.disposables);
      const target: NPCRoutineTarget = {
        zoneId: 'houses',
        zoneLabel: 'Residential Houses',
        label: 'Initializing',
        x: -30,
        z: 0,
        isSleeping: false,
      };
      resolveNpcSchedule(def, initialClock.dayOfWeek, initialClock.hour, initialClock.minute, target);
      rig.group.position.set(target.x, 0, target.z);
      this.group.add(rig.group);

      this.entities.push({
        def, rig, x: target.x, z: target.z, yaw: 0, walkPhase: i * 0.7, target, moving: false,
      });
      this.mapBlips.push({ x: target.x, z: target.z, color: def.mapColor, sleeping: target.isSleeping });
    }

    this.lastJumpVersion = initialClock.jumpVersion;
    this.refreshCounts();
    scene.add(this.group);
  }

  public getMapBlips(): ReadonlyArray<NPCMapBlip> {
    return this.mapBlips;
  }

  public getPopulationCounts(): Readonly<ZonePopulationCounts> {
    return this.counts;
  }

  public getActivePrompt(): NPCPrompt | null {
    return this.nearestPrompt;
  }

  public update(deltaSeconds: number, clock: Readonly<ClockSnapshot>, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    const snapped = clock.jumpVersion !== this.lastJumpVersion;
    if (snapped) this.lastJumpVersion = clock.jumpVersion;
    this.lastClockLabel = `${clock.dayNameShort} ${clock.timeText12h}`;

    const speedScale = clock.mode === 'FAST' ? 3.2 : 1.0;
    const px = playerState.position.x;
    const pz = playerState.position.z;
    let bestIdx = -1;
    let bestDistSq = INSPECT_RADIUS_SQ;
    let countsDirty = snapped;

    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      const prevZone = e.target.zoneId;
      resolveNpcSchedule(e.def, clock.dayOfWeek, clock.hour, clock.minute, e.target);
      if (e.target.zoneId !== prevZone) countsDirty = true;

      if (snapped) {
        e.x = e.target.x;
        e.z = e.target.z;
        e.moving = false;
      } else {
        stepNpcEntity(e, dt, speedScale);
      }

      e.rig.group.position.set(e.x, 0, e.z);
      e.rig.group.rotation.y = e.yaw;
      animateNpcEntity(e, dt, speedScale);

      const blip = this.mapBlips[i];
      blip.x = e.x;
      blip.z = e.z;
      blip.sleeping = e.target.isSleeping;

      const dSq = (px - e.x) * (px - e.x) + (pz - e.z) * (pz - e.z);
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    if (countsDirty) this.refreshCounts();
    this.updatePromptSelection(bestIdx);
  }

  public inspectNearest(): NPCInspectResult | null {
    if (this.nearestIndex < 0) return null;
    const e = this.entities[this.nearestIndex];
    const alreadyKnown = this.store.data.intelNotes.some(
      (n) => n.category === 'NPC' && n.npcName === e.def.name,
    );
    let newlyLogged = false;
    if (!alreadyKnown) {
      const content = `${e.def.job}. Observed at ${e.target.zoneLabel} (${this.lastClockLabel}) — ${e.target.label}.`;
      const saved = this.store.addIntelNote(`${e.def.name} · ${e.def.job}`, 'NPC', content, e.def.name);
      newlyLogged = Boolean(saved);
      if (newlyLogged) void this.store.flush(false);
    }
    return {
      name: e.def.name,
      job: e.def.job,
      routineLabel: e.target.label,
      zoneLabel: e.target.zoneLabel,
      isSleeping: e.target.isSleeping,
      newlyLogged,
      timeStampLabel: this.lastClockLabel,
    };
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.shared.dispose();
  }

  private updatePromptSelection(bestIdx: number): void {
    for (let i = 0; i < this.entities.length; i += 1) {
      this.entities[i].rig.badge.visible = i === bestIdx;
    }
    this.nearestIndex = bestIdx;
    if (bestIdx < 0) {
      this.nearestPrompt = null;
      this.lastPromptId = '';
      this.lastPromptRoutine = '';
      return;
    }
    const e = this.entities[bestIdx];
    if (e.def.id !== this.lastPromptId || e.target.label !== this.lastPromptRoutine) {
      this.lastPromptId = e.def.id;
      this.lastPromptRoutine = e.target.label;
      this.nearestPrompt = {
        id: e.def.id,
        name: e.def.name,
        job: e.def.job,
        routineLabel: e.target.label,
        zoneLabel: e.target.zoneLabel,
        actionLabel: `OBSERVE · ${e.def.name.split(' ')[0].toUpperCase()}`,
      };
    }
  }

  private refreshCounts(): void {
    let houses = 0, office = 0, market = 0, park = 0;
    for (let i = 0; i < this.entities.length; i += 1) {
      const z = this.entities[i].target.zoneId;
      if (z === 'houses') houses += 1;
      else if (z === 'office') office += 1;
      else if (z === 'market') market += 1;
      else park += 1;
    }
    this.counts.houses = houses;
    this.counts.office = office;
    this.counts.market = market;
    this.counts.park = park;
  }
}
