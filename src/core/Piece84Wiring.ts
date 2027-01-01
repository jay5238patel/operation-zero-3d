import type * as THREE from 'three';
import { EatButtonUI } from '../food/EatButtonUI';
import { FoodSystem } from '../food/FoodSystem';
import type { MemoryStore } from '../memory/MemoryStore';
import type { PlayerModel } from '../player/PlayerModel';
import type { OrientationLayouts } from '../ui/ButtonLayoutDefaults';
import type { SurvivalModalUI } from '../ui/SurvivalModalUI';
import type { ExpandedTown } from '../world/ExpandedTown';
import { InteriorCulling } from '../world/InteriorCulling';
import { CAFETERIA_STOVE_SPOT } from '../world/MarketCafeteria';
import type { TownDistrict } from '../world/TownDistrict';
import type { ActiveInteractPrompt, LivingWorldWiring } from './LivingWorldWiring';

/**
 * Modular wiring for Piece #8.4:
 * - Cook-to-order FoodSystem (glowing burner + steam puffs + Kabir turning to stove + handheld Player & NPC food)
 * - Customizable EAT / DRINK button usable anywhere (walking, sitting, inside homes/office/mall)
 * - Enterable City Mall, Corner Shop & Apartment Lobby door prompts + interactions
 * - Lazy distance-based InteriorCulling (>35m & door closed hides interior props for mobile FPS)
 */
export class Piece84Wiring {
  public readonly food: FoodSystem;
  public readonly eatBtn: EatButtonUI;
  public readonly culling = new InteriorCulling(35);

  private readonly townDistrict: TownDistrict;
  private readonly expandedTown: ExpandedTown;
  private readonly livingWorld: LivingWorldWiring;
  private readonly playerModel: PlayerModel;
  private readonly isBlocked: () => boolean;

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    memoryStore: MemoryStore,
    townDistrict: TownDistrict,
    expandedTown: ExpandedTown,
    livingWorld: LivingWorldWiring,
    playerModel: PlayerModel,
    survivalModal: SurvivalModalUI,
    isBlocked: () => boolean,
    onNotice: (text: string, warn: boolean) => void,
  ) {
    this.townDistrict = townDistrict;
    this.expandedTown = expandedTown;
    this.livingWorld = livingWorld;
    this.playerModel = playerModel;
    this.isBlocked = isBlocked;

    this.food = new FoodSystem(scene, memoryStore, CAFETERIA_STOVE_SPOT.x, CAFETERIA_STOVE_SPOT.z, onNotice);
    this.food.bindPlayerHand(playerModel.getRightHandMount());
    this.food.setNpcServedHandler((npcId, item) => livingWorld.npcs.serveFoodToNpc(npcId, item));
    livingWorld.npcs.setCafeOrderHook((npcId, item) => this.food.enqueueNpcOrder(npcId, item));
    survivalModal.setCafeOrderHandler((itemId, isOpen) => this.food.orderForPlayer(itemId, isOpen));

    this.eatBtn = new EatButtonUI(container, () => { this.food.eatHeldItem(); }, isBlocked);

    // Register ALL 12 houses + City Mall + Corner Shop + Apartment Lobby for lazy >35m interior culling
    for (let i = 0; i < townDistrict.enterables.cullEntries.length; i += 1) {
      this.culling.register(townDistrict.enterables.cullEntries[i]);
    }
    for (let i = 0; i < expandedTown.outerEnterables.cullEntries.length; i += 1) {
      this.culling.register(expandedTown.outerEnterables.cullEntries[i]);
    }
  }

  public applyLayout(ori: OrientationLayouts): void {
    this.eatBtn.applyLayout(ori.onFoot.eatDrink);
  }

  public getOuterDoorPrompt(pos: THREE.Vector3, inCraft = false): ActiveInteractPrompt | null {
    if (inCraft) return null;
    return this.expandedTown.outerEnterables.getActivePrompt(pos);
  }

  public tryInteractOuterDoor(pos: THREE.Vector3, inCraft = false): boolean {
    if (inCraft) return false;
    return this.expandedTown.outerEnterables.tryInteract(pos);
  }

  public getInteriorBounds(pos: THREE.Vector3) {
    return this.townDistrict.enterables.getInteriorBounds(pos)
      ?? this.expandedTown.outerEnterables.getInteriorBounds(pos);
  }

  public update(dt: number, playerPos: THREE.Vector3, inCraft: boolean): void {
    this.food.update(dt, this.livingWorld.isCafeteriaOpen());
    this.livingWorld.npcs.setKabirCooking(this.food.isCooking());
    const held = this.food.getHeldItem();
    this.playerModel.setHoldingFood(held !== null);
    this.playerModel.setEatingState(this.food.getEatAnimProgress());

    const showEat = held !== null && !inCraft && !this.isBlocked();
    this.eatBtn.update(held ? `${held.kind === 'drink' ? 'DRINK' : 'EAT'} · ${held.shortLabel.toUpperCase()}` : null, showEat);

    this.expandedTown.outerEnterables.update(dt);
    this.culling.update(playerPos);
  }

  public reset(): void {
    this.food.reset();
    this.playerModel.setHoldingFood(false);
    this.playerModel.setEatingState(0);
  }

  public dispose(): void {
    this.culling.dispose();
    this.eatBtn.dispose();
    this.food.dispose();
  }
}
