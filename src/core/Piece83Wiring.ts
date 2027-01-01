import type * as THREE from 'three';
import type { MemoryStore } from '../memory/MemoryStore';
import { PhoneSystem } from '../phone/PhoneSystem';
import type { PlayerController } from '../player/PlayerController';
import type { OrientationLayouts } from '../ui/ButtonLayoutDefaults';
import { ExtraControlsBinder } from '../ui/ExtraControlsBinder';
import { FullscreenToggle } from '../ui/FullscreenToggle';
import { PhoneUI } from '../ui/PhoneUI';
import { PlaneLandingAssist } from '../vehicles/PlaneLandingAssist';
import { HouseChargers } from '../world/HouseChargers';
import type { AviationWiring } from './AviationWiring';
import type { LivingWorldWiring } from './LivingWorldWiring';
import type { Piece74Wiring } from './Piece74Wiring';

/**
 * Modular wiring for Piece #8.3:
 * - Agent Zero Smartphone + battery training UI & Wall Charger Docks (11 houses + Office + Cafeteria)
 * - Customizable Sprint Lock padlock, Sit/Stand Up pill, Fullscreen toggle, Switch Panel, and Phone pill
 * - Glowing Runway 09/27 Approach Gates & landing guidance cues
 * - Dead-phone GPS Mini-Map dimming (0% battery)
 */
export class Piece83Wiring {
  public readonly phone: PhoneSystem;
  public readonly phoneUI: PhoneUI;
  public readonly chargers: HouseChargers;
  public readonly fullscreen: FullscreenToggle;
  public readonly extraControls: ExtraControlsBinder;
  public readonly landingAssist: PlaneLandingAssist;

  private readonly minimapEl: HTMLElement;
  private readonly piece74: Piece74Wiring;
  private readonly livingWorld: LivingWorldWiring;
  private readonly player: PlayerController;
  private readonly aviation: AviationWiring;
  private readonly isBlocked: () => boolean;
  private readonly onNotice?: (text: string, warn: boolean) => void;
  private lastDeadState: boolean | null = null;
  private activeChargerLabel = '';

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    memoryStore: MemoryStore,
    minimapContainerEl: HTMLElement,
    piece74: Piece74Wiring,
    livingWorld: LivingWorldWiring,
    player: PlayerController,
    aviation: AviationWiring,
    isBlocked: () => boolean,
    onNotice?: (text: string, warn: boolean) => void,
  ) {
    this.minimapEl = minimapContainerEl;
    this.piece74 = piece74;
    this.livingWorld = livingWorld;
    this.player = player;
    this.aviation = aviation;
    this.isBlocked = isBlocked;
    this.onNotice = onNotice;

    this.phone = new PhoneSystem(memoryStore);
    this.phoneUI = new PhoneUI(container, this.phone);
    this.chargers = new HouseChargers(scene);
    this.fullscreen = new FullscreenToggle(container, onNotice);
    this.extraControls = new ExtraControlsBinder(container, () => {
      if (this.isBlocked()) return;
      if (this.player.isSeated()) { this.player.standUp(); return; }
      const seat = this.livingWorld.findNearestSeat(this.player.state.position);
      if (seat) this.player.sitOn(seat);
    });
    this.landingAssist = new PlaneLandingAssist(scene, container);
  }

  public isOverlayOpen(): boolean {
    return this.phoneUI.isOpen();
  }

  public closeOverlay(): void {
    this.phoneUI.close();
  }

  public onMemoryLoaded(): void {
    this.phone.syncFromStore();
  }

  public applyLayout(ori: OrientationLayouts): void {
    this.extraControls.applySprintLockLayout(ori.onFoot.sprintLock);
    this.extraControls.applySitLayout(ori.onFoot.sit);
    this.phoneUI.applyLayout(ori.onFoot.phone);
    this.fullscreen.applyLayout(ori.hud.fullscreen);
    this.piece74.applySwitchPanelLayout(ori.hud.switchPanel);
  }

  public getPrompt(): { id: string; label: string; actionLabel: string } | null {
    if (!this.activeChargerLabel) return null;
    if (this.phone.isCharging) {
      return { id: 'charge_phone', label: this.activeChargerLabel, actionLabel: 'UNPLUG PHONE' };
    }
    return { id: 'charge_phone', label: this.activeChargerLabel, actionLabel: 'CHARGE PHONE' };
  }

  public tryInteractCharger(): boolean {
    if (!this.activeChargerLabel) return false;
    if (this.phone.isCharging) {
      this.phone.unplug();
      this.onNotice?.('Phone unplugged from charger', false);
    } else {
      this.phone.plugIn(this.activeChargerLabel);
      this.phoneUI.open();
      this.onNotice?.(`Charging at ${this.activeChargerLabel}`, false);
    }
    return true;
  }

  public update(dt: number, inCraft: boolean): void {
    const blocked = this.isBlocked();
    this.extraControls.setOnFootVisible(!inCraft && !blocked);
    this.phoneUI.setVisible(!blocked && !inCraft);

    const dock = inCraft ? null : this.chargers.getActiveDock(this.player.state.position);
    this.activeChargerLabel = dock?.label ?? '';
    this.phoneUI.setNearCharger(this.activeChargerLabel);
    this.phone.update(dt, Boolean(dock));

    // Toggle Mini-Map GPS dimmed indicator cleanly when phone battery hits 0%
    const dead = this.phone.isDead;
    if (dead !== this.lastDeadState) {
      this.lastDeadState = dead;
      const btn = this.minimapEl.querySelector('.oz-minimap') as HTMLElement | null;
      if (btn) {
        if (dead) btn.dataset.gpsDead = '1';
        else delete btn.dataset.gpsDead;
      }
    }

    // Independent Sit / Stand Up button visibility
    if (!inCraft && !blocked) {
      if (this.player.isSeated()) {
        this.extraControls.updateSitPrompt('STAND UP', false);
      } else {
        const seat = this.livingWorld.findNearestSeat(this.player.state.position);
        this.extraControls.updateSitPrompt(seat ? 'SIT' : null, false);
      }
    } else {
      this.extraControls.updateSitPrompt(null, true);
    }

    // Runway 09/27 landing approach gates & cue banner
    this.landingAssist.update(dt, this.aviation.plane.getSnapshot(), blocked);
  }

  public dispose(): void {
    this.landingAssist.dispose();
    this.extraControls.dispose();
    this.fullscreen.dispose();
    this.chargers.dispose();
    this.phoneUI.dispose();
  }
}
