import type { PlayerController } from '../player/PlayerController';
import type { SurvivalModalUI } from '../ui/SurvivalModalUI';
import { SwitchPanelUI } from '../ui/SwitchPanelUI';
import type { ActiveInteractPrompt, LivingWorldWiring } from './LivingWorldWiring';

/** Lightweight wiring helper for Piece #7.4 House Light/Fan Switches, SIT/STAND UP, and Cafeteria prompt. */
export class Piece74Wiring {
  private readonly switches: SwitchPanelUI;
  private readonly livingWorld: LivingWorldWiring;
  private readonly player: PlayerController;
  private readonly survivalModal: SurvivalModalUI;
  private readonly isBlocked: () => boolean;
  private readonly onKeyF: (e: KeyboardEvent) => void;

  constructor(
    container: HTMLElement,
    livingWorld: LivingWorldWiring,
    player: PlayerController,
    survivalModal: SurvivalModalUI,
    isBlocked: () => boolean,
  ) {
    this.livingWorld = livingWorld;
    this.player = player;
    this.survivalModal = survivalModal;
    this.isBlocked = isBlocked;

    this.switches = new SwitchPanelUI(
      container,
      (idx) => { this.livingWorld.toggleHouseLight(idx); },
      (idx) => { this.livingWorld.toggleHouseFan(idx); },
    );

    // Capture KeyF before TouchControls toggles aim when player is near a house switch panel
    this.onKeyF = (e: KeyboardEvent): void => {
      if (e.code !== 'KeyF' || e.repeat || this.isBlocked()) return;
      const sp = this.livingWorld.getSwitchPrompt(this.player.state.position);
      if (!sp) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.livingWorld.toggleHouseFan(sp.houseIndex);
    };
    window.addEventListener('keydown', this.onKeyF, { capture: true });
  }

  public applySwitchPanelLayout(placement: import('../ui/ButtonLayoutDefaults').ButtonPlacement | undefined): void {
    this.switches.applyLayout(placement);
  }

  public update(driving: boolean): void {
    if (driving || this.isBlocked()) {
      this.switches.update(null);
      return;
    }
    this.switches.update(this.livingWorld.getSwitchPrompt(this.player.state.position));
  }

  public overridePrompt(base: ActiveInteractPrompt | null): ActiveInteractPrompt | null {
    if (this.player.isSeated()) {
      return { id: 'player_stand', label: 'SEATED', actionLabel: 'STAND UP' };
    }
    return base;
  }

  public tryHandleInteractKeyE(): boolean {
    const sp = this.livingWorld.getSwitchPrompt(this.player.state.position);
    if (sp) {
      this.livingWorld.toggleHouseLight(sp.houseIndex);
      return true;
    }
    return false;
  }

  public tryInteract(): boolean {
    if (this.player.isSeated()) {
      this.player.standUp();
      return true;
    }
    const pos = this.player.state.position;
    if (this.livingWorld.getCafeteriaPrompt(pos)) {
      this.survivalModal.open('cafeteria');
      return true;
    }
    const seat = this.livingWorld.findNearestSeat(pos);
    if (seat) {
      this.player.sitOn(seat);
      return true;
    }
    return false;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyF, { capture: true });
    this.switches.dispose();
  }
}
