import type { SurvivalStepId } from '../../memory/MemorySchema';
import type { MemoryStore } from '../../memory/MemoryStore';
import type { PlayerState } from '../../player/PlayerController';
import { applyCafePurchase, CAFE_ITEMS, type CafeItemDef, type CafeItemId } from './CafeActions';
import {
  applyCrateDelivery, applyRationPurchase, applyShelterRest, applyUntreatedWater,
  applyWaterPurification, clampPct, ensureSurvivalSkill, ILLNESS_DURATION_SEC,
  ODD_JOB_PAY, RATION_ITEMS, type RationItemDef, type RationItemId,
} from './SurvivalActions';

export { CAFE_ITEMS, ODD_JOB_PAY, RATION_ITEMS, type CafeItemDef, type CafeItemId, type RationItemDef, type RationItemId };

const DIRTY_INTERVAL_SEC = 1.5;
const HUD_EMIT_INTERVAL_SEC = 0.12;

export interface SurvivalSnapshot {
  money: number; hunger: number; thirst: number; stamina: number; energy: number;
  carryingCrate: boolean; illnessSeconds: number; dehydrated: boolean; tired: boolean;
  speedMultiplier: number; feedbackText: string; feedbackIsWarn: boolean;
}

export interface SurvivalActionResult { ok: boolean; message: string; }
export type SurvivalHudListener = (snapshot: Readonly<SurvivalSnapshot>) => void;

/** Real-time Zero-Money Survival simulation delegating discrete actions to SurvivalActions. */
export class SurvivalSystem {
  private readonly store: MemoryStore;
  private readonly listeners = new Set<SurvivalHudListener>();
  private readonly unsubscribeStore: () => void;
  private readonly snapshot: SurvivalSnapshot = {
    money: 0, hunger: 100, thirst: 100, stamina: 100, energy: 100,
    carryingCrate: false, illnessSeconds: 0, dehydrated: false, tired: false,
    speedMultiplier: 1, feedbackText: '', feedbackIsWarn: false,
  };

  private carryingCrate = false;
  private illnessSeconds = 0;
  private prevGrounded = true;
  private dirtyElapsed = 0;
  private hudElapsed = 0;
  private needsPersist = false;
  private feedbackText = '';
  private feedbackIsWarn = false;
  private feedbackTimer = 0;

  constructor(store: MemoryStore) {
    this.store = store;
    this.syncSnapshot();
    this.unsubscribeStore = this.store.subscribe(() => { this.syncSnapshot(); this.emitHud(); });
  }

  public subscribe(listener: SurvivalHudListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => { this.listeners.delete(listener); };
  }

  public getSnapshot(): Readonly<SurvivalSnapshot> { this.syncSnapshot(); return this.snapshot; }
  public isCarryingCrate(): boolean { return this.carryingCrate; }
  public getIllnessSeconds(): number { return this.illnessSeconds; }
  public getFunds(): number { return this.store.data.money; }
  public getStepMastery(id: SurvivalStepId): number { return ensureSurvivalSkill(this.store.data).subSteps[id]?.mastery ?? 0; }
  public isWaterGuidedDone(): boolean { return this.getStepMastery('water_purification') >= 50; }
  public canSprint(): boolean { return !this.carryingCrate && this.store.data.survival.stamina >= 12 && this.store.data.survival.energy >= 12; }
  public canJump(): boolean { return !this.carryingCrate && this.store.data.survival.stamina >= 8; }

  public getSpeedMultiplier(): number {
    const s = this.store.data.survival;
    let mult = this.carryingCrate ? 0.76 : 1;
    if (s.thirst < 15) mult *= 0.68;
    else if (s.thirst < 35) mult *= 0.82;
    if (s.energy < 12) mult *= 0.7;
    else if (s.energy < 30) mult *= 0.84;
    if (this.illnessSeconds > 0) mult *= 0.78;
    return Math.max(0.42, Math.min(1, mult));
  }

  public update(deltaSeconds: number, playerState: PlayerState): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    if (dt <= 0) return;

    const s = this.store.data.survival;
    const prevH = s.hunger;
    const prevT = s.thirst;
    const prevS = s.stamina;
    const prevE = s.energy;

    if (this.illnessSeconds > 0) this.illnessSeconds = Math.max(0, this.illnessSeconds - dt);
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) { this.feedbackText = ''; this.feedbackIsWarn = false; }
    }
    if (this.prevGrounded && !playerState.grounded) s.stamina = clampPct(s.stamina - 6);
    this.prevGrounded = playerState.grounded;

    const sick = this.illnessSeconds > 0;
    const regenScale = sick || s.energy < 30 || s.thirst < 35 ? 0.55 : 1;
    let hRate = 0.032;
    let tRate = 0.045;
    let eRate = 0.022;

    if (playerState.sprinting) {
      hRate = 0.068; tRate = 0.095; eRate = 0.055;
      s.stamina = clampPct(s.stamina - (sick ? 5.8 : 4.0) * dt);
    } else if (this.carryingCrate) {
      hRate = playerState.moving ? 0.085 : 0.045;
      tRate = playerState.moving ? 0.11 : 0.06;
      eRate = playerState.moving ? 0.07 : 0.035;
      s.stamina = clampPct(s.stamina - (playerState.moving ? 4.5 : 0.4) * dt);
    } else if (playerState.moving) {
      hRate = 0.05; tRate = 0.075; eRate = 0.038;
      s.stamina = clampPct(s.stamina + 8.5 * regenScale * dt);
    } else {
      s.stamina = clampPct(s.stamina + 15.5 * regenScale * dt);
    }

    if (sick) { tRate += 0.85; eRate += 0.32; }
    s.hunger = clampPct(s.hunger - hRate * dt);
    s.thirst = clampPct(s.thirst - tRate * dt);
    s.energy = clampPct(s.energy - eRate * dt);

    if (
      Math.abs(s.hunger - prevH) > 0.0001 || Math.abs(s.thirst - prevT) > 0.0001 ||
      Math.abs(s.stamina - prevS) > 0.0001 || Math.abs(s.energy - prevE) > 0.0001
    ) this.needsPersist = true;

    this.dirtyElapsed += dt;
    if (this.needsPersist && this.dirtyElapsed >= DIRTY_INTERVAL_SEC) {
      this.dirtyElapsed = 0;
      this.needsPersist = false;
      this.store.markDirty(false);
    }

    this.hudElapsed += dt;
    if (this.hudElapsed >= HUD_EMIT_INTERVAL_SEC) {
      this.hudElapsed = 0;
      this.syncSnapshot();
      this.emitHud();
    }
  }

  public drinkUntreatedWater(): SurvivalActionResult {
    this.illnessSeconds = ILLNESS_DURATION_SEC;
    const message = applyUntreatedWater(this.store.data);
    this.persistAction(message, true);
    return { ok: true, message };
  }

  public completeWaterPurification(mode: 'guided' | 'exam'): SurvivalActionResult {
    if (mode === 'exam') this.illnessSeconds = 0;
    const message = applyWaterPurification(this.store.data, mode);
    this.persistAction(message, false);
    return { ok: true, message };
  }

  public pickupCrate(): SurvivalActionResult {
    if (this.carryingCrate) return { ok: false, message: 'Already carrying a crate.' };
    if (this.store.data.survival.stamina < 5) {
      const message = 'Too exhausted to lift crate. Rest first!';
      this.setFeedback(message, true);
      return { ok: false, message };
    }
    this.carryingCrate = true;
    const message = 'Carrying crate! Deliver to the North-East Drop Zone (+₹50).';
    this.setFeedback(message, false);
    return { ok: true, message };
  }

  public dropCrateDelivery(): SurvivalActionResult {
    if (!this.carryingCrate) return { ok: false, message: 'Pick up a crate first.' };
    this.carryingCrate = false;
    const message = applyCrateDelivery(this.store.data);
    this.persistAction(message, false);
    return { ok: true, message };
  }

  public buyRation(itemId: RationItemId): SurvivalActionResult {
    const res = applyRationPurchase(this.store.data, itemId);
    if (!res.ok) return { ok: false, message: res.message };
    if (res.illnessReduction > 0) this.illnessSeconds = Math.max(0, this.illnessSeconds - res.illnessReduction);
    this.persistAction(res.message, false);
    return { ok: true, message: res.message };
  }

  public buyCafeItem(itemId: CafeItemId, isOpen: boolean): SurvivalActionResult {
    const res = applyCafePurchase(this.store.data, itemId, isOpen);
    if (!res.ok) { this.setFeedback(res.message, true); return res; }
    this.persistAction(res.message, false);
    return res;
  }

  public restAtShelter(): SurvivalActionResult {
    const message = applyShelterRest(this.store.data);
    this.persistAction(message, false);
    return { ok: true, message };
  }

  public drainStamina(amount: number): void {
    this.store.data.survival.stamina = clampPct(this.store.data.survival.stamina - Math.max(0, amount));
    this.needsPersist = true; this.syncSnapshot(); this.emitHud();
  }

  public showTransientFeedback(message: string, isWarn: boolean): void { this.setFeedback(message, isWarn); }

  public resetTransientState(): void {
    this.carryingCrate = false; this.illnessSeconds = 0; this.feedbackText = ''; this.feedbackIsWarn = false;
    this.feedbackTimer = 0; this.needsPersist = false; this.dirtyElapsed = 0; this.syncSnapshot(); this.emitHud();
  }

  public dispose(): void { this.unsubscribeStore(); this.listeners.clear(); }

  private persistAction(message: string, isWarn: boolean): void {
    this.needsPersist = false; this.dirtyElapsed = 0; this.setFeedback(message, isWarn); void this.store.saveNow();
  }

  private setFeedback(message: string, isWarn: boolean): void {
    this.feedbackText = message;
    this.feedbackIsWarn = isWarn;
    this.feedbackTimer = 3.2;
    this.syncSnapshot();
    this.emitHud();
  }

  private syncSnapshot(): void {
    const s = this.store.data.survival;
    const snap = this.snapshot;
    snap.money = this.store.data.money;
    snap.hunger = s.hunger;
    snap.thirst = s.thirst;
    snap.stamina = s.stamina;
    snap.energy = s.energy;
    snap.carryingCrate = this.carryingCrate;
    snap.illnessSeconds = this.illnessSeconds;
    snap.dehydrated = s.thirst < 35;
    snap.tired = s.energy < 30;
    snap.speedMultiplier = this.getSpeedMultiplier();
    snap.feedbackText = this.feedbackText;
    snap.feedbackIsWarn = this.feedbackIsWarn;
  }

  private emitHud(): void {
    for (const listener of this.listeners) listener(this.snapshot);
  }
}
