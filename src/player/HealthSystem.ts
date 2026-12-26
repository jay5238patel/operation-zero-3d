import type { MemoryStore } from '../memory/MemoryStore';

export interface HealthSnapshot {
  hp: number;
  boost: number;
  isRegenerating: boolean;
  isDraining: boolean;
  isSick: boolean;
  isKo: boolean;
  lastDamageFlash: number;
}

export type HealthListener = (snapshot: Readonly<HealthSnapshot>) => void;

const DIRTY_INTERVAL_SEC = 1.5;
const HUD_EMIT_INTERVAL_SEC = 0.12;
const SICK_HP_DRAIN_PER_SEC = 1.4;
const STARVE_HP_DRAIN_PER_SEC = 2.0;
const DEHYDRATE_HP_DRAIN_PER_SEC = 3.0;
const REGEN_HP_PER_SEC = 1.8;
const REGEN_THRESHOLD = 70;

function clampHp(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(100, Math.max(0, value));
}

/** BGMI/PUBG-style Health (0-100) and Boost/Energy recovery system persisted inside MemoryStore. */
export class HealthSystem {
  private readonly store: MemoryStore;
  private readonly getIllnessSeconds?: () => number;
  private readonly listeners = new Set<HealthListener>();
  private readonly unsubscribeStore: () => void;
  private readonly snapshot: HealthSnapshot = {
    hp: 100,
    boost: 100,
    isRegenerating: false,
    isDraining: false,
    isSick: false,
    isKo: false,
    lastDamageFlash: 0,
  };

  private prevHp = 100;
  private damageFlash = 0;
  private dirtyElapsed = 0;
  private hudElapsed = 0;
  private needsPersist = false;
  private lastEmittedHp = -1;
  private lastEmittedBoost = -1;
  private lastEmittedFlags = '';

  constructor(store: MemoryStore, getIllnessSeconds?: () => number) {
    this.store = store;
    this.getIllnessSeconds = getIllnessSeconds;
    this.ensureHpField();
    this.prevHp = this.store.data.survival.hp;
    this.syncSnapshot(false, false, false);
    this.unsubscribeStore = this.store.subscribe(() => {
      this.ensureHpField();
      const currentHp = this.store.data.survival.hp;
      if (currentHp < this.prevHp - 0.5) {
        this.damageFlash = Math.min(1, this.damageFlash + 0.85);
      }
      this.prevHp = currentHp;
      const sickNow = this.getIllnessSeconds ? this.getIllnessSeconds() > 0 : this.snapshot.isSick;
      this.syncSnapshot(this.snapshot.isRegenerating, this.snapshot.isDraining || sickNow, sickNow);
      this.emit(true);
    });
  }

  public subscribe(listener: HealthListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): Readonly<HealthSnapshot> {
    this.ensureHpField();
    this.syncSnapshot(this.snapshot.isRegenerating, this.snapshot.isDraining, this.snapshot.isSick);
    return this.snapshot;
  }

  public getHp(): number {
    this.ensureHpField();
    return this.store.data.survival.hp;
  }

  public setHp(value: number, persistNow = true): void {
    this.ensureHpField();
    const s = this.store.data.survival;
    const next = clampHp(value);
    if (next < s.hp - 0.5) this.damageFlash = 1;
    s.hp = next;
    this.prevHp = next;
    this.syncSnapshot(false, next <= 0, this.snapshot.isSick);
    this.emit(true);
    if (persistNow) void this.store.saveNow();
    else this.needsPersist = true;
  }

  public applyDamage(amount: number, persistNow = false): void {
    if (amount <= 0) return;
    this.setHp(this.getHp() - amount, persistNow);
  }

  public heal(amount: number, persistNow = false): void {
    if (amount <= 0) return;
    this.setHp(this.getHp() + amount, persistNow);
  }

  public reset(): void {
    this.damageFlash = 0;
    this.needsPersist = false;
    this.dirtyElapsed = 0;
    this.setHp(100, false);
  }

  public respawn(): void {
    const s = this.store.data.survival;
    s.hp = 100;
    s.hunger = Math.max(s.hunger, 50);
    s.thirst = Math.max(s.thirst, 50);
    s.energy = Math.max(s.energy, 50);
    s.stamina = 100;
    this.prevHp = 100;
    this.damageFlash = 0;
    this.needsPersist = false;
    this.dirtyElapsed = 0;
    this.syncSnapshot(false, false, false);
    this.emit(true);
    void this.store.saveNow();
  }

  public update(deltaSeconds: number, illnessSeconds: number): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    if (dt <= 0) return;

    this.ensureHpField();
    const s = this.store.data.survival;
    const before = s.hp;
    const isSick = illnessSeconds > 0;

    let drainRate = 0;
    if (isSick) drainRate += SICK_HP_DRAIN_PER_SEC;
    if (s.hunger <= 0) drainRate += STARVE_HP_DRAIN_PER_SEC;
    if (s.thirst <= 0) drainRate += DEHYDRATE_HP_DRAIN_PER_SEC;

    let isRegenerating = false;
    let isDraining = false;

    if (drainRate > 0) {
      isDraining = true;
      s.hp = clampHp(s.hp - drainRate * dt);
    } else if (
      s.hp > 0 &&
      s.hp < 100 &&
      s.hunger > REGEN_THRESHOLD &&
      s.thirst > REGEN_THRESHOLD &&
      s.energy > REGEN_THRESHOLD
    ) {
      isRegenerating = true;
      s.hp = clampHp(s.hp + REGEN_HP_PER_SEC * dt);
    }

    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    }

    if (Math.abs(s.hp - before) > 0.0001) {
      this.needsPersist = true;
    }
    this.prevHp = s.hp;

    this.dirtyElapsed += dt;
    if (this.needsPersist && this.dirtyElapsed >= DIRTY_INTERVAL_SEC) {
      this.dirtyElapsed = 0;
      this.needsPersist = false;
      this.store.markDirty(false);
    }

    this.hudElapsed += dt;
    if (this.hudElapsed >= HUD_EMIT_INTERVAL_SEC) {
      this.hudElapsed = 0;
      this.syncSnapshot(isRegenerating, isDraining, isSick);
      this.emit(false);
    }
  }

  public dispose(): void {
    this.unsubscribeStore();
    this.listeners.clear();
  }

  private ensureHpField(): void {
    const s = this.store.data.survival;
    if (typeof s.hp !== 'number' || !Number.isFinite(s.hp)) {
      s.hp = 100;
    }
  }

  private syncSnapshot(isRegenerating: boolean, isDraining: boolean, isSick: boolean): void {
    const s = this.store.data.survival;
    const snap = this.snapshot;
    snap.hp = clampHp(s.hp);
    snap.boost = clampHp(s.energy);
    snap.isRegenerating = isRegenerating;
    snap.isDraining = isDraining;
    snap.isSick = isSick;
    snap.isKo = snap.hp <= 0;
    snap.lastDamageFlash = this.damageFlash;
  }

  private emit(force: boolean): void {
    const snap = this.snapshot;
    const hpInt = Math.round(snap.hp);
    const boostInt = Math.round(snap.boost);
    const flags = `${snap.isRegenerating ? 1 : 0}${snap.isDraining ? 1 : 0}${snap.isSick ? 1 : 0}${snap.isKo ? 1 : 0}${this.damageFlash > 0.05 ? 1 : 0}`;
    if (!force && hpInt === this.lastEmittedHp && boostInt === this.lastEmittedBoost && flags === this.lastEmittedFlags) {
      return;
    }
    this.lastEmittedHp = hpInt;
    this.lastEmittedBoost = boostInt;
    this.lastEmittedFlags = flags;
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}
