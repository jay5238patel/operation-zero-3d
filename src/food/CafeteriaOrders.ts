import type * as THREE from 'three';
import { FOOD_MENU, type FoodItemDef } from './FoodMenu';
import { buildHandheldFoodMesh, disposeHandheldGroup } from './HandheldFoodMesh';

export interface NpcHeldFoodEntry {
  readonly item: FoodItemDef;
  readonly mesh: THREE.Group;
  remainingSec: number;
  eatPhase: number;
}

/** Coordinates NPC handheld food meshes and evening/lunch cafeteria order cooldowns (zero leak, clean disposal). */
export class CafeteriaOrders {
  private readonly held = new Map<string, NpcHeldFoodEntry>();
  private readonly cooldowns = new Map<string, number>();

  public hasFood(npcId: string): boolean {
    return this.held.has(npcId);
  }

  public getEntry(npcId: string): NpcHeldFoodEntry | undefined {
    return this.held.get(npcId);
  }

  public canRequestOrder(npcId: string): boolean {
    if (this.held.has(npcId)) return false;
    return (this.cooldowns.get(npcId) ?? 0) <= 0;
  }

  public pickItemForNpc(seed: number): FoodItemDef {
    return FOOD_MENU[((seed % FOOD_MENU.length) + FOOD_MENU.length) % FOOD_MENU.length];
  }

  public giveFood(npcId: string, handMount: THREE.Group, item: FoodItemDef, durationSec = 42): void {
    this.removeFood(npcId);
    const mesh = buildHandheldFoodMesh(item.container);
    mesh.position.set(0, 0.02, 0.08);
    handMount.add(mesh);
    this.held.set(npcId, { item, mesh, remainingSec: durationSec, eatPhase: Math.random() * Math.PI * 2 });
    this.cooldowns.set(npcId, 80);
  }

  public removeFood(npcId: string): void {
    const prev = this.held.get(npcId);
    if (!prev) return;
    disposeHandheldGroup(prev.mesh);
    this.held.delete(npcId);
  }

  public clearAll(): void {
    for (const entry of this.held.values()) disposeHandheldGroup(entry.mesh);
    this.held.clear();
    this.cooldowns.clear();
  }

  public update(dt: number): void {
    for (const [id, cd] of this.cooldowns) {
      const next = cd - dt;
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }
    for (const [id, entry] of this.held) {
      entry.remainingSec -= dt;
      entry.eatPhase += dt * 2.1;
      if (entry.remainingSec <= 0) {
        disposeHandheldGroup(entry.mesh);
        this.held.delete(id);
      }
    }
  }

  public dispose(): void {
    this.clearAll();
  }
}
