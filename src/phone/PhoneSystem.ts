import {
  createDefaultPhoneSkill,
  createDefaultPhoneState,
  PHONE_SKILL_ID,
  type PhoneStepId,
  type SavedPhoneState,
} from '../memory/MemorySchema';
import type { MemoryStore } from '../memory/MemoryStore';

export interface PhoneSnapshot extends SavedPhoneState {
  readonly isDead: boolean;
  readonly isCharging: boolean;
  readonly chargerLabel: string;
  readonly drainPerMin: number;
  readonly tipText: string;
  readonly tipIsWarn: boolean;
}

/** Persistent smartphone & battery-care training simulation wired to MemoryStore. */
export class PhoneSystem {
  private readonly store: MemoryStore;
  private readonly listeners = new Set<(snap: Readonly<PhoneSnapshot>) => void>();
  private state: SavedPhoneState;
  private charging = false;
  private chargerLabel = '';
  private persistAccum = 0;
  private emitAccum = 0;
  private skillAccum = 0;
  private chargeSkillAccum = 0;
  private dirty = false;

  constructor(store: MemoryStore) {
    this.store = store;
    this.state = { ...createDefaultPhoneState(), ...(store.data.phoneState ?? {}) };
    this.ensureSkill();
  }

  public syncFromStore(): void {
    this.state = { ...createDefaultPhoneState(), ...(this.store.data.phoneState ?? {}) };
    this.ensureSkill();
    this.emit();
  }

  public subscribe(fn: (snap: Readonly<PhoneSnapshot>) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => { this.listeners.delete(fn); };
  }

  public get isDead(): boolean { return this.state.batteryPct <= 0.05; }
  public get isCharging(): boolean { return this.charging; }

  public getDrainPerMin(): number {
    if (this.isDead) return 0;
    const brightMult = 0.45 + (this.state.brightness / 100) * 1.15;
    let rate = this.state.screenOn ? 1.8 * brightMult : 0.16;
    if (this.state.gpsActive) rate += 0.65;
    if (this.state.watchActive) rate += 0.25;
    if (this.state.cameraActive) rate += 1.45;
    if (this.state.powerSaver) rate *= 0.55; // Saves ~45%
    return Math.round(rate * 100) / 100;
  }

  public getSnapshot(): PhoneSnapshot {
    const { tipText, tipIsWarn } = this.pickTip();
    return {
      ...this.state,
      isDead: this.isDead,
      isCharging: this.charging,
      chargerLabel: this.chargerLabel,
      drainPerMin: this.getDrainPerMin(),
      tipText,
      tipIsWarn,
    };
  }

  public setBrightness(val: number): void {
    this.state.brightness = Math.round(Math.min(100, Math.max(15, val)));
    if (this.state.brightness <= 45) this.awardSkill('power_saving', 6, false);
    this.commit();
  }

  public toggleScreen(): void {
    if (this.isDead) return;
    this.state.screenOn = !this.state.screenOn;
    this.commit();
  }

  public togglePowerSaver(): void {
    this.state.powerSaver = !this.state.powerSaver;
    if (this.state.powerSaver) this.awardSkill('power_saving', 10, true);
    this.commit();
  }

  public toggleTool(tool: 'gpsActive' | 'watchActive' | 'cameraActive'): void {
    if (this.isDead && !this.charging) return;
    this.state[tool] = !this.state[tool];
    this.commit();
  }

  public setChargingPace(pace: 'fast' | 'real'): void {
    this.state.chargingPace = pace;
    this.commit();
  }

  public plugIn(label: string): void {
    this.charging = true;
    this.chargerLabel = label;
    this.commit();
  }

  public unplug(): void {
    if (!this.charging) return;
    const pct = this.state.batteryPct;
    this.charging = false;
    this.chargerLabel = '';
    if (pct >= 80 && pct <= 100) {
      this.awardSkill('safe_charging', 22, true);
    }
    this.commit(true);
  }

  public update(deltaSeconds: number, stillNearCharger: boolean): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
    if (dt <= 0) return;

    if (this.charging && !stillNearCharger) this.unplug();

    const prev = this.state.batteryPct;
    if (this.charging) {
      const chargePerSec = this.state.chargingPace === 'fast' ? 6.5 : 0.45;
      this.state.batteryPct = Math.min(100, this.state.batteryPct + chargePerSec * dt);
      if (this.state.batteryPct >= 80) {
        this.chargeSkillAccum += dt;
        if (this.chargeSkillAccum >= 1.0) {
          this.awardSkill('safe_charging', this.chargeSkillAccum * 1.6, false, this.chargeSkillAccum);
          this.chargeSkillAccum = 0;
        }
      }
    } else if (!this.isDead) {
      const drainPerSec = this.getDrainPerMin() / 60;
      this.state.batteryPct = Math.max(0, this.state.batteryPct - drainPerSec * dt);
      if (this.state.batteryPct <= 0.05) {
        this.state.batteryPct = 0;
        this.state.screenOn = false;
        this.state.cameraActive = false;
        this.dirty = true;
      }
      if (this.state.batteryPct >= 20) {
        this.skillAccum += dt;
        if (this.skillAccum >= 10) {
          this.skillAccum = 0;
          this.awardSkill('battery_health', 4, false);
        }
      }
    }

    if (Math.abs(this.state.batteryPct - prev) > 0.0001) this.dirty = true;

    this.persistAccum += dt;
    if (this.dirty && this.persistAccum >= 1.5) {
      this.dirty = false;
      this.persistAccum = 0;
      this.store.data.phoneState = { ...this.state };
      this.store.markDirty(false);
    }

    this.emitAccum += dt;
    if (this.emitAccum >= 0.25) {
      this.emitAccum = 0;
      this.emit();
    }
  }

  private pickTip(): { tipText: string; tipIsWarn: boolean } {
    const pct = Math.round(this.state.batteryPct);
    if (this.isDead) return { tipText: 'Phone OFF (0%) · Plug into a Wall Charger in any house, Office, or Cafe.', tipIsWarn: true };
    if (this.charging && pct >= 85) return { tipText: 'Unplug at 80–100% to protect long-term battery health.', tipIsWarn: false };
    if (this.charging) return { tipText: `Charging at ${this.chargerLabel} (${this.state.chargingPace === 'fast' ? 'Fast' : 'Real'} pace).`, tipIsWarn: false };
    if (pct < 20) return { tipText: 'Low Battery (<20%) · Enable Power Saver & find a Wall Charger!', tipIsWarn: true };
    if (!this.state.powerSaver && this.state.brightness > 75) return { tipText: 'Tip: Lower brightness or enable Power Saver (saves ~45%).', tipIsWarn: false };
    return { tipText: 'Healthy battery · Unplug between 80–100% and avoid 0% drain.', tipIsWarn: false };
  }

  private ensureSkill(): void {
    if (!this.store.data.skills[PHONE_SKILL_ID]) {
      this.store.data.skills[PHONE_SKILL_ID] = createDefaultPhoneSkill();
    }
  }

  private awardSkill(stepId: PhoneStepId, deltaMastery: number, addRep: boolean, practiceSecDelta = 1): void {
    this.ensureSkill();
    const skill = this.store.data.skills[PHONE_SKILL_ID];
    if (!skill) return;
    const step = skill.subSteps[stepId];
    if (!step) return;
    step.mastery = Math.min(100, Math.round((step.mastery + deltaMastery) * 10) / 10);
    step.completed = step.mastery >= 100;
    if (addRep) step.reps += 1;
    step.practiceSeconds = Math.round((step.practiceSeconds + practiceSecDelta) * 10) / 10;
    const steps = Object.values(skill.subSteps);
    skill.mastery = Math.round(steps.reduce((acc, s) => acc + s.mastery, 0) / Math.max(1, steps.length));
    this.store.markDirty(false);
  }

  private commit(flushNow = false): void {
    this.store.data.phoneState = { ...this.state };
    this.store.markDirty(false);
    if (flushNow) void this.store.flush(false);
    this.emit();
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) fn(snap);
  }
}
