import type { PlayerState } from './PlayerController';

export type PunchHand = 'right' | 'left';
export type WeaponMode = 'unarmed' | 'gadget'; // Future-ready for Piece #9 tranquilizer / fire swap

export interface CombatPunchSnapshot {
  readonly progress: number; // 0 = idle, 0..1 = jab arc
  readonly hand: PunchHand;
  readonly cooldownRatio: number; // 0 = ready, 1 = just punched
  readonly noisePulse: number; // 0..0.62 brief combat noise pulse
  readonly weaponMode: WeaponMode;
}

const JAB_DURATION_SEC = 0.28;
const PUNCH_COOLDOWN_SEC = 0.42;
const NOISE_PULSE_SEC = 0.45;
export const PUNCH_STAMINA_COST = 4;
export const PUNCH_REACH_M = 2.2;
const PUNCH_FRONT_DOT = 0.32;

/** Manages unarmed right/left jab combat timing, cooldown, noise pulse, and melee hit check (future-ready for Piece #9). */
export class CombatAction {
  public weaponMode: WeaponMode = 'unarmed';
  private jabTimer = 0;
  private cooldownTimer = 0;
  private noiseTimer = 0;
  private nextHand: PunchHand = 'right';
  private activeHand: PunchHand = 'right';

  public get canPunch(): boolean {
    return this.cooldownTimer <= 0;
  }

  public tryTriggerPunch(
    playerState: PlayerState,
    carryingCrate: boolean,
    stamina: number,
    onDrainStamina: (amount: number) => void,
    onHitNpcCheck: (px: number, py: number, pz: number, fwdX: number, fwdZ: number, reach: number, minDot: number) => boolean,
    onFeedback: (text: string, warn: boolean) => void,
  ): boolean {
    if (this.cooldownTimer > 0) return false;
    if (playerState.stance === 'sit' || playerState.stance === 'prone' || carryingCrate) return false;
    if (stamina < PUNCH_STAMINA_COST) {
      onFeedback('Low stamina! Rest before punching', true);
      return false;
    }

    onDrainStamina(PUNCH_STAMINA_COST);
    this.activeHand = this.nextHand;
    this.nextHand = this.nextHand === 'right' ? 'left' : 'right';
    this.jabTimer = JAB_DURATION_SEC;
    this.cooldownTimer = PUNCH_COOLDOWN_SEC;
    this.noiseTimer = NOISE_PULSE_SEC;

    // Player forward in world space is (-sin(yaw), -cos(yaw))
    const fwdX = -Math.sin(playerState.yaw);
    const fwdZ = -Math.cos(playerState.yaw);
    const hit = onHitNpcCheck(
      playerState.position.x,
      playerState.position.y,
      playerState.position.z,
      fwdX,
      fwdZ,
      PUNCH_REACH_M,
      PUNCH_FRONT_DOT,
    );
    if (hit) {
      onFeedback('Hold on! Back off!', true);
    }
    return true;
  }

  public update(dt: number): CombatPunchSnapshot {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    if (this.jabTimer > 0) this.jabTimer = Math.max(0, this.jabTimer - safeDt);
    if (this.cooldownTimer > 0) this.cooldownTimer = Math.max(0, this.cooldownTimer - safeDt);
    if (this.noiseTimer > 0) this.noiseTimer = Math.max(0, this.noiseTimer - safeDt);

    const progress = this.jabTimer > 0 ? 1 - this.jabTimer / JAB_DURATION_SEC : 0;
    const cooldownRatio = this.cooldownTimer > 0 ? this.cooldownTimer / PUNCH_COOLDOWN_SEC : 0;
    const noisePulse = this.noiseTimer > 0 ? 0.58 * (this.noiseTimer / NOISE_PULSE_SEC) : 0;
    return {
      progress,
      hand: this.activeHand,
      cooldownRatio,
      noisePulse,
      weaponMode: this.weaponMode,
    };
  }

  public reset(): void {
    this.jabTimer = 0;
    this.cooldownTimer = 0;
    this.noiseTimer = 0;
  }
}
