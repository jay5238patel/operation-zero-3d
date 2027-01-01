import * as THREE from 'three';
import { CafeteriaOrders } from '../food/CafeteriaOrders';
import type { FoodItemDef } from '../food/FoodMenu';
import type { MemoryStore } from '../memory/MemoryStore';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';
import type { PlayerState } from '../player/PlayerController';
import type { ClockSnapshot } from '../world/CalendarClock';
import { INTERIOR_FLOOR_Y } from '../world/EnterableFurniture';
import { getOfficeFloorY } from '../world/OfficeStairs';
import { findHouseIndexAt, isInsideOffice, isInsideSafeHouse, OFFICE_WORK_FACINGS } from '../world/TownZones';
import { buildNPCModelRig, createNPCSharedResources, type NPCSharedResources } from './NPCModelBuilder';
import { animateNpcEntity, stepNpcEntity, type NPCEntity } from './NPCMotion';
import { NPCPhoneHelper } from './NPCPhoneHelper';
import { NPC_ROSTER } from './NPCRoster';
import { resolveNpcSchedule, type NPCRoutineTarget } from './NPCSchedule';
import { separateNpcs, tryNpcMeleeHit } from './NPCSeparation';
import { updateNpcShadow } from './NPCShadowHelper';
import { isRameshWateringHour, ParkCaretakerHelper } from './ParkCaretaker';

export interface NPCMapBlip { x: number; z: number; color: string; sleeping: boolean; }
export interface NPCPrompt {
  readonly id: string; readonly name: string; readonly job: string;
  readonly routineLabel: string; readonly zoneLabel: string; readonly actionLabel: string;
}
export interface NPCInspectResult {
  readonly name: string; readonly job: string; readonly routineLabel: string;
  readonly zoneLabel: string; readonly isSleeping: boolean; readonly newlyLogged: boolean;
  readonly timeStampLabel: string; readonly phonePct?: number; readonly phoneCharging?: boolean;
}
export interface ZonePopulationCounts { houses: number; office: number; market: number; park: number; }

const INSPECT_RADIUS_SQ = 2.85 * 2.85, NPC_COLLIDER_RADIUS = 0.42, DISTANT_ANIM_SQ = 35 * 35;

/** Manages 12 scheduled civilian NPCs, Ramesh watering can/spray, Kabir cook animation, handheld NPC food, and Intel logging. */
export class NPCManager {
  public readonly group = new THREE.Group();
  public readonly npcColliders: CircleCollider[] = [];
  private readonly store: MemoryStore;
  private readonly shared: NPCSharedResources;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly entities: NPCEntity[] = [];
  private readonly mapBlips: NPCMapBlip[] = [];
  private readonly counts: ZonePopulationCounts = { houses: 0, office: 0, market: 0, park: 0 };
  private readonly phones: NPCPhoneHelper;
  private readonly caretaker = new ParkCaretakerHelper();
  private readonly cafeOrders = new CafeteriaOrders();
  private lightDirProvider: (() => { lightDir: THREE.Vector3; isMoon: boolean }) | null = null;
  private cafeOrderHook?: (npcId: string, item: FoodItemDef) => void;
  private kabirCooking = false;
  private lastJumpVersion = -1;
  private nearestIndex = -1;
  private nearestPrompt: NPCPrompt | null = null;
  private lastPromptId = '';
  private lastPromptRoutine = '';
  private lastClockLabel = '';
  private officeDoorBusy = false;
  private animFrame = 0;

  constructor(scene: THREE.Scene, store: MemoryStore, initialClock: Readonly<ClockSnapshot>) {
    this.store = store;
    this.group.name = 'LivingNPCs';
    this.shared = createNPCSharedResources();
    for (let i = 0; i < NPC_ROSTER.length; i += 1) {
      const def = NPC_ROSTER[i];
      const rig = buildNPCModelRig(def, this.shared, this.disposables);
      if (def.id === 'npc_ramesh') this.caretaker.attachToHand(rig.handR);
      const target: NPCRoutineTarget = { zoneId: 'houses', zoneLabel: 'Residential Houses', label: 'Initializing', x: -30, z: 0, isSleeping: false, isSeated: false };
      resolveNpcSchedule(def, initialClock.dayOfWeek, initialClock.hour, initialClock.minute, target);
      const sleepingPose = target.isSleeping && isInsideSafeHouse(target.x, target.z);
      const seatedPose = !sleepingPose && Boolean(target.isSeated);
      const y = target.y !== undefined ? target.y : isInsideOffice(target.x, target.z) || isInsideSafeHouse(target.x, target.z) ? INTERIOR_FLOOR_Y : 0;
      const yaw = target.facingYaw !== undefined ? target.facingYaw : def.workplace === 'office' && isInsideOffice(target.x, target.z) ? OFFICE_WORK_FACINGS[def.workSlot % OFFICE_WORK_FACINGS.length] : 0;
      rig.group.position.set(target.x, y, target.z); rig.group.rotation.y = yaw;
      this.group.add(rig.group);
      this.entities.push({ def, rig, x: target.x, y, z: target.z, yaw, walkPhase: i * 0.7, target, moving: false, sleepingPose, seatedPose, staggerTimer: 0 });
      this.npcColliders.push({ x: target.x, z: target.z, radius: NPC_COLLIDER_RADIUS, minY: y, maxY: y + 1.9, active: !sleepingPose && !(seatedPose && isInsideOffice(target.x, target.z)), isNpc: true });
      this.mapBlips.push({ x: target.x, z: target.z, color: def.mapColor, sleeping: target.isSleeping });
    }
    this.phones = new NPCPhoneHelper(this.entities);
    this.lastJumpVersion = initialClock.jumpVersion;
    this.refreshCounts();
    scene.add(this.group);
  }

  public setCelestialProvider(fn: () => { lightDir: THREE.Vector3; isMoon: boolean }): void { this.lightDirProvider = fn; }
  public setCafeOrderHook(fn: (npcId: string, item: FoodItemDef) => void): void { this.cafeOrderHook = fn; }
  public setKabirCooking(cooking: boolean): void { this.kabirCooking = cooking; }
  public serveFoodToNpc(npcId: string, item: FoodItemDef): void {
    const e = this.entities.find((it) => it.def.id === npcId);
    if (e) this.cafeOrders.giveFood(npcId, e.rig.handR, item, 42);
  }
  public getMapBlips(): ReadonlyArray<NPCMapBlip> { return this.mapBlips; }
  public getPopulationCounts(): Readonly<ZonePopulationCounts> { return this.counts; }
  public getActivePrompt(): NPCPrompt | null { return this.nearestPrompt; }
  public isOfficeNpcNearDoor(): boolean { return this.officeDoorBusy; }
  public tryMeleeHit(px: number, py: number, pz: number, fwdX: number, fwdZ: number, reach: number, minDot: number): boolean {
    return tryNpcMeleeHit(this.entities, px, py, pz, fwdX, fwdZ, reach, minDot);
  }
  public isNpcNearDoor(doorX: number, doorZ: number): boolean {
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      if (e.moving && e.y < 1.5 && Math.hypot(e.x - doorX, e.z - doorZ) < 2.2) return true;
    }
    return false;
  }
  public isOwnerAtHome(houseIndex: number, bySchedule = false): boolean {
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      if (e.def.homeIndex !== houseIndex) continue;
      return bySchedule ? e.target.zoneId === 'houses' : findHouseIndexAt(e.x, e.z) === houseIndex;
    }
    return false;
  }
  public isNpcOccupyingSeat(x: number, z: number, floorY: number, radiusSq: number): boolean {
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      if (Math.abs(e.y - floorY) > 0.85) continue;
      if ((e.x - x) ** 2 + (e.z - z) ** 2 <= radiusSq) return true;
    }
    return false;
  }

  public update(deltaSeconds: number, clock: Readonly<ClockSnapshot>, playerState: PlayerState, doorColliders?: readonly DynamicBoxCollider[]): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    const snapped = clock.jumpVersion !== this.lastJumpVersion;
    if (snapped) { this.lastJumpVersion = clock.jumpVersion; this.cafeOrders.clearAll(); }
    this.lastClockLabel = `${clock.dayNameShort} ${clock.timeText12h}`;
    this.animFrame = (this.animFrame + 1) & 3;
    const speedScale = clock.mode === 'FAST' ? 3.2 : 1.0;
    const px = playerState.position.x, py = playerState.position.y, pz = playerState.position.z;
    const tFloat = clock.hour + clock.minute / 60;
    let bestIdx = -1, bestDistSq = INSPECT_RADIUS_SQ, countsDirty = snapped, doorBusy = false;

    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      const prevZone = e.target.zoneId;
      resolveNpcSchedule(e.def, clock.dayOfWeek, clock.hour, clock.minute, e.target);
      if (e.target.zoneId !== prevZone) countsDirty = true;
      if (snapped) {
        e.x = e.target.x; e.z = e.target.z; e.moving = false; e.staggerTimer = 0;
        e.sleepingPose = e.target.isSleeping && isInsideSafeHouse(e.x, e.z);
        e.seatedPose = !e.sleepingPose && Boolean(e.target.isSeated);
        e.y = e.target.y !== undefined ? e.target.y : isInsideOffice(e.x, e.z) || isInsideSafeHouse(e.x, e.z) ? INTERIOR_FLOOR_Y : 0;
        if (e.target.facingYaw !== undefined) e.yaw = e.target.facingYaw;
        else if (e.def.workplace === 'office' && isInsideOffice(e.x, e.z)) e.yaw = OFFICE_WORK_FACINGS[e.def.workSlot % OFFICE_WORK_FACINGS.length];
      } else if ((e.staggerTimer ?? 0) > 0) {
        e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt); e.moving = false;
      } else {
        stepNpcEntity(e, dt, speedScale, clock.officeOpen, doorColliders);
      }
      if (e.moving && e.y < 1.5 && Math.hypot(e.x - 31.41, e.z - 6.0) < 2.2) doorBusy = true;
      if (!e.sleepingPose && !e.seatedPose) {
        e.y = isInsideOffice(e.x, e.z) ? getOfficeFloorY(e.x, e.z, e.y) : isInsideSafeHouse(e.x, e.z) ? INTERIOR_FLOOR_Y : 0;
      }
      // Kabir faces & steps toward stove behind counter while cooking
      if (e.def.id === 'npc_kabir' && this.kabirCooking && !e.moving && e.target.zoneId === 'market') {
        e.yaw = THREE.MathUtils.lerp(e.yaw, Math.PI, Math.min(1, dt * 8));
        e.z = THREE.MathUtils.lerp(e.z, -38.55, Math.min(1, dt * 4));
      }
      // Seated Cafeteria diners (evening or lunch break) order/eat handheld food
      const wantsFood = clock.cafeteriaOpen && e.seatedPose && e.target.zoneId === 'market' && e.z < -25;
      if (wantsFood && !this.cafeOrders.hasFood(e.def.id)) {
        if (snapped) this.cafeOrders.giveFood(e.def.id, e.rig.handR, this.cafeOrders.pickItemForNpc(i), 38);
        else if (this.cafeOrders.canRequestOrder(e.def.id)) this.cafeOrderHook?.(e.def.id, this.cafeOrders.pickItemForNpc(i));
      }
      const isRamesh = e.def.id === 'npc_ramesh';
      const rameshShift = isRamesh && clock.dayOfWeek !== 0 && tFloat >= 6 && tFloat < 14 && e.target.zoneId === 'park';
      const rameshWatering = rameshShift && isRameshWateringHour(clock.dayOfWeek, tFloat) && !e.moving;
      if (isRamesh) this.caretaker.update(dt, rameshShift, rameshWatering);
      e.holdingItem = rameshShift || this.cafeOrders.hasFood(e.def.id);
      e.eatingNow = this.cafeOrders.hasFood(e.def.id) && e.seatedPose;
    }

    separateNpcs(this.entities);
    this.cafeOrders.update(dt);
    const cel = this.lightDirProvider?.();
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      e.rig.group.position.set(e.x, e.y, e.z); e.rig.group.rotation.y = e.yaw;
      const dSq = (px - e.x) ** 2 + (pz - e.z) ** 2;
      if (snapped || dSq <= DISTANT_ANIM_SQ || (i & 3) === this.animFrame) animateNpcEntity(e, snapped || dSq <= DISTANT_ANIM_SQ ? dt : dt * 4, speedScale);
      if (cel) updateNpcShadow(e, cel.lightDir, cel.isMoon);
      const col = this.npcColliders[i];
      col.x = e.x; col.z = e.z; col.minY = e.y; col.maxY = e.y + 1.9;
      col.active = !e.sleepingPose && !(e.seatedPose && isInsideOffice(e.x, e.z));
      this.mapBlips[i].x = e.x; this.mapBlips[i].z = e.z; this.mapBlips[i].sleeping = e.target.isSleeping;
      if (Math.abs(py - e.y) < 1.4 && dSq <= bestDistSq) { bestDistSq = dSq; bestIdx = i; }
    }
    this.phones.update(this.entities, dt, clock.mode === 'FAST');
    this.officeDoorBusy = doorBusy;
    if (countsDirty) this.refreshCounts();
    this.updatePromptSelection(bestIdx);
  }

  public inspectNearest(): NPCInspectResult | null {
    if (this.nearestIndex < 0) return null;
    const e = this.entities[this.nearestIndex];
    const phone = this.phones.getState(this.nearestIndex);
    const alreadyKnown = this.store.data.intelNotes.some((n) => n.category === 'NPC' && n.npcName === e.def.name);
    let newlyLogged = false;
    if (!alreadyKnown) {
      const content = `${e.def.job}. Observed at ${e.target.zoneLabel} (${this.lastClockLabel}) — ${e.target.label}.`;
      newlyLogged = Boolean(this.store.addIntelNote(`${e.def.name} · ${e.def.job}`, 'NPC', content, e.def.name));
      if (newlyLogged) void this.store.flush(false);
    }
    return {
      name: e.def.name, job: e.def.job, routineLabel: e.target.label, zoneLabel: e.target.zoneLabel,
      isSleeping: e.target.isSleeping, newlyLogged, timeStampLabel: this.lastClockLabel,
      phonePct: phone ? Math.round(phone.batteryPct) : 100, phoneCharging: phone ? phone.charging : false,
    };
  }

  public dispose(): void {
    this.caretaker.dispose(); this.cafeOrders.dispose(); this.phones.dispose(); this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0; this.shared.dispose();
  }

  private updatePromptSelection(bestIdx: number): void {
    for (let i = 0; i < this.entities.length; i += 1) this.entities[i].rig.badge.visible = i === bestIdx && !this.entities[i].sleepingPose;
    this.nearestIndex = bestIdx;
    if (bestIdx < 0) { this.nearestPrompt = null; this.lastPromptId = ''; this.lastPromptRoutine = ''; return; }
    const e = this.entities[bestIdx];
    if (e.def.id !== this.lastPromptId || e.target.label !== this.lastPromptRoutine) {
      this.lastPromptId = e.def.id; this.lastPromptRoutine = e.target.label;
      this.nearestPrompt = {
        id: e.def.id, name: e.def.name, job: e.def.job, routineLabel: e.target.label,
        zoneLabel: e.target.zoneLabel, actionLabel: `OBSERVE · ${e.def.name.split(' ')[0].toUpperCase()}`,
      };
    }
  }

  private refreshCounts(): void {
    let houses = 0, office = 0, market = 0, park = 0;
    for (let i = 0; i < this.entities.length; i += 1) {
      const z = this.entities[i].target.zoneId;
      if (z === 'houses') houses += 1; else if (z === 'office') office += 1; else if (z === 'market') market += 1; else park += 1;
    }
    this.counts.houses = houses; this.counts.office = office; this.counts.market = market; this.counts.park = park;
  }
}
