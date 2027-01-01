import type * as THREE from 'three';
import type { MemoryStore } from '../memory/MemoryStore';
import { clampPct } from '../training/survival/SurvivalActions';
import { CookSteamEffect } from './CookSteamEffect';
import { resolveFoodItem, type FoodItemDef, type FoodItemId, type LegacyCafeItemId } from './FoodMenu';
import { buildHandheldFoodMesh, disposeHandheldGroup } from './HandheldFoodMesh';

export interface ActiveCookOrder {
  readonly buyer: 'player' | string;
  readonly item: FoodItemDef;
  remainingSec: number;
}

/**
 * Tracks the player's handheld served dish/drink, cook-to-order animation state behind the Cafeteria counter,
 * and eating/drinking anywhere (restoring Hunger/Thirst/Energy and persisting cleanly to MemoryStore).
 */
export class FoodSystem {
  public readonly stove: CookSteamEffect;
  private readonly store: MemoryStore;
  private readonly onNotice: (text: string, warn: boolean) => void;
  private playerHandMount: THREE.Group | null = null;
  private heldItem: FoodItemDef | null = null;
  private heldMesh: THREE.Group | null = null;
  private eatAnimTimer = 0;
  private activeOrder: ActiveCookOrder | null = null;
  private readonly queue: ActiveCookOrder[] = [];
  private onNpcServed?: (npcId: string, item: FoodItemDef) => void;

  constructor(
    scene: THREE.Scene,
    store: MemoryStore,
    stoveX: number,
    stoveZ: number,
    onNotice: (text: string, warn: boolean) => void,
  ) {
    this.store = store;
    this.onNotice = onNotice;
    this.stove = new CookSteamEffect(stoveX, 0.91, stoveZ);
    scene.add(this.stove.group);
  }

  public bindPlayerHand(mount: THREE.Group): void {
    this.playerHandMount = mount;
    this.rebuildHeldMesh();
  }

  public setNpcServedHandler(fn: (npcId: string, item: FoodItemDef) => void): void {
    this.onNpcServed = fn;
  }

  public getHeldItem(): FoodItemDef | null { return this.heldItem; }
  public isCooking(): boolean { return this.activeOrder !== null; }
  public getActiveOrder(): ActiveCookOrder | null { return this.activeOrder; }
  public getEatAnimProgress(): number {
    return this.eatAnimTimer > 0 ? 1 - this.eatAnimTimer / 0.85 : 0;
  }

  public isPlayerOrderPending(): boolean {
    if (this.activeOrder?.buyer === 'player') return true;
    return this.queue.some((q) => q.buyer === 'player');
  }

  /** Player orders cook-to-order food from Kabir; deducts ₹ right away, serves fresh after 3–5s cook animation. */
  public orderForPlayer(
    itemId: FoodItemId | LegacyCafeItemId | string,
    isOpen: boolean,
  ): { ok: boolean; message: string } {
    if (!isOpen) return { ok: false, message: 'Cafeteria CLOSED · Open Mon–Sat 11:00 AM–9:00 PM.' };
    const item = resolveFoodItem(itemId);
    if (!item) return { ok: false, message: 'Unknown cafeteria item.' };
    if (this.isPlayerOrderPending()) {
      return { ok: false, message: 'Kabir is already preparing your order!' };
    }
    if (this.heldItem) {
      return { ok: false, message: `Finish your ${this.heldItem.shortLabel} first (tap EAT / DRINK).` };
    }
    if (this.store.data.money < item.price) {
      return { ok: false, message: `Need ₹${item.price} — earn cash at the Odd-Job Yard.` };
    }
    this.store.data.money -= item.price;
    this.store.markDirty(true);
    void this.store.saveNow();

    const order: ActiveCookOrder = { buyer: 'player', item, remainingSec: item.cookSeconds };
    if (!this.activeOrder) this.activeOrder = order;
    else this.queue.unshift(order); // prioritize player order right after current dish
    const msg = `Kabir is cooking ${item.label} (-₹${item.price})… fresh in ${item.cookSeconds.toFixed(1)}s!`;
    this.onNotice(msg, false);
    return { ok: true, message: msg };
  }

  /** Queues a lightweight cook-to-order animation for an NPC visiting the Cafeteria. */
  public enqueueNpcOrder(npcId: string, item: FoodItemDef): void {
    if (this.activeOrder?.buyer === npcId || this.queue.some((q) => q.buyer === npcId)) return;
    if (this.queue.length >= 4) return;
    const order: ActiveCookOrder = { buyer: npcId, item, remainingSec: Math.min(3.5, item.cookSeconds) };
    if (!this.activeOrder) this.activeOrder = order;
    else this.queue.push(order);
  }

  public eatHeldItem(): boolean {
    if (!this.heldItem) return false;
    const item = this.heldItem;
    const s = this.store.data.survival;
    s.hunger = clampPct(s.hunger + item.hunger);
    s.thirst = clampPct(s.thirst + item.thirst);
    s.energy = clampPct(s.energy + item.energy);
    this.heldItem = null;
    this.clearHeldMesh();
    this.eatAnimTimer = 0.85;
    this.store.markDirty(true);
    void this.store.saveNow();
    const verb = item.kind === 'drink' ? 'Drank' : 'Ate';
    this.onNotice(`${verb} fresh ${item.label}!`, false);
    return true;
  }

  public update(dt: number, cafeOpen: boolean): void {
    if (this.eatAnimTimer > 0) this.eatAnimTimer = Math.max(0, this.eatAnimTimer - dt);

    if (!cafeOpen && this.activeOrder && this.activeOrder.buyer !== 'player') {
      this.activeOrder = null;
      this.queue.length = 0;
    }

    if (this.activeOrder) {
      this.activeOrder.remainingSec -= dt;
      if (this.activeOrder.remainingSec <= 0) {
        const done = this.activeOrder;
        this.activeOrder = this.queue.shift() ?? null;
        if (done.buyer === 'player') {
          this.heldItem = done.item;
          this.rebuildHeldMesh();
          this.onNotice(`Fresh ${done.item.label} ready! Tap EAT / DRINK anytime.`, false);
        } else {
          this.onNpcServed?.(done.buyer, done.item);
        }
      }
    }

    this.stove.setCooking(this.activeOrder !== null);
    this.stove.update(dt);
  }

  public reset(): void {
    this.heldItem = null;
    this.activeOrder = null;
    this.queue.length = 0;
    this.eatAnimTimer = 0;
    this.clearHeldMesh();
  }

  public dispose(): void {
    this.clearHeldMesh();
    this.stove.dispose();
  }

  private rebuildHeldMesh(): void {
    this.clearHeldMesh();
    if (!this.heldItem || !this.playerHandMount) return;
    this.heldMesh = buildHandheldFoodMesh(this.heldItem.container);
    this.heldMesh.position.set(0, -0.02, -0.06);
    this.heldMesh.rotation.x = this.heldItem.kind === 'drink' ? 0.15 : 0.25;
    this.playerHandMount.add(this.heldMesh);
  }

  private clearHeldMesh(): void {
    if (this.heldMesh) {
      disposeHandheldGroup(this.heldMesh);
      this.heldMesh = null;
    }
  }
}
