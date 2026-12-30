import { CombatAction } from '../player/CombatAction';
import type { PlayerState } from '../player/PlayerController';
import type { PlayerModel } from '../player/PlayerModel';
import type { SurvivalSystem } from '../training/survival/SurvivalSystem';
import type { ButtonPlacement } from '../ui/ButtonLayoutDefaults';
import { PunchButtonUI } from '../ui/PunchButtonUI';
import type { LivingWorldWiring } from './LivingWorldWiring';

/** Wires CombatAction + PunchButtonUI cleanly out of main.ts (keeping main.ts under 250 lines). */
export class CombatWiring {
  public readonly combat = new CombatAction();
  public readonly button: PunchButtonUI;
  private readonly playerModel: PlayerModel;
  private readonly survival: SurvivalSystem;
  private readonly livingWorld: LivingWorldWiring;
  private readonly getPlayerState: () => PlayerState;
  private readonly isInCraft: () => boolean;
  private readonly isBlocked: () => boolean;

  constructor(
    container: HTMLElement,
    playerModel: PlayerModel,
    survival: SurvivalSystem,
    livingWorld: LivingWorldWiring,
    getPlayerState: () => PlayerState,
    isInCraft: () => boolean,
    isBlocked: () => boolean,
  ) {
    this.playerModel = playerModel;
    this.survival = survival;
    this.livingWorld = livingWorld;
    this.getPlayerState = getPlayerState;
    this.isInCraft = isInCraft;
    this.isBlocked = isBlocked;

    this.button = new PunchButtonUI(container, () => this.triggerPunch(), () => this.isInCraft() || this.isBlocked());
  }

  public applyLayout(placement: ButtonPlacement | undefined): void {
    this.button.applyLayout(placement);
  }

  public setVisible(visible: boolean): void {
    this.button.setVisible(visible);
  }

  public triggerPunch(): boolean {
    if (this.isInCraft() || this.isBlocked()) return false;
    const pState = this.getPlayerState();
    return this.combat.tryTriggerPunch(
      pState,
      this.survival.isCarryingCrate(),
      this.survival.getSnapshot().stamina,
      (amount) => this.survival.drainStamina(amount),
      (px, py, pz, fwdX, fwdZ, reach, minDot) =>
        this.livingWorld.npcs.tryMeleeHit(px, py, pz, fwdX, fwdZ, reach, minDot),
      (msg, warn) => this.survival.showTransientFeedback(msg, warn),
    );
  }

  public update(dt: number, inCraft: boolean): void {
    this.button.setVisible(!inCraft);
    const snap = this.combat.update(dt);
    this.button.updateCooldown(snap.cooldownRatio);
    this.playerModel.setPunchState(snap.progress, snap.hand);

    // Elevate noise indicator cleanly during active punch pulse without altering stance
    if (!inCraft && snap.noisePulse > 0) {
      const m = this.getPlayerState() as { noiseLevel: number; noiseLabel: PlayerState['noiseLabel'] };
      if (snap.noisePulse > m.noiseLevel) {
        m.noiseLevel = snap.noisePulse;
        m.noiseLabel = snap.noisePulse >= 0.42 ? 'Medium' : 'Low';
      }
    }
  }

  public reset(): void {
    this.combat.reset();
    this.playerModel.setPunchState(0, 'right');
  }

  public dispose(): void {
    this.button.dispose();
  }
}
