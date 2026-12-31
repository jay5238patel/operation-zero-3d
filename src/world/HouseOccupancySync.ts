import type { NPCManager } from '../npcs/NPCManager';
import type { HouseAppliances } from './HouseAppliances';
import { HOUSE_SLOTS } from './ResidentialLayout';

/**
 * Syncs each residential house's Light & Ceiling Fan automatically with its owner NPC's presence:
 * - Owner leaves house (work / market / cafe / park) -> Light OFF & Fan OFF (exterior window dark)
 * - Owner returns home -> Light ON & Fan ON (exterior window glows warmly at night)
 * Only fires on away <-> home transitions, so manual player toggles inside a house are preserved
 * until the owner leaves or returns (or a Spy Watch time jump changes presence).
 */
export class HouseOccupancySync {
  private readonly lastOwnerHome: Array<boolean | null>;

  constructor() {
    this.lastOwnerHome = new Array<boolean | null>(HOUSE_SLOTS.length).fill(null);
  }

  public sync(
    appliances: HouseAppliances,
    npcs: NPCManager,
    nightGlow: number,
    forceInstant = false,
  ): void {
    for (let h = 0; h < HOUSE_SLOTS.length; h += 1) {
      const ownerHome = npcs.isOwnerAtHome(h, forceInstant);
      if (forceInstant || this.lastOwnerHome[h] !== ownerHome) {
        this.lastOwnerHome[h] = ownerHome;
        appliances.setHousePower(h, ownerHome, ownerHome, nightGlow, forceInstant);
      }
    }
  }
}
