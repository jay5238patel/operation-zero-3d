import { FOOD_MENU, resolveFoodItem, type FoodItemDef, type FoodItemId, type LegacyCafeItemId } from '../../food/FoodMenu';
import type { CharacterMemory } from '../../memory/MemorySchema';
import { clampPct } from './SurvivalActions';

export type CafeItemId = FoodItemId | LegacyCafeItemId;
export type CafeItemDef = FoodItemDef;

/** Full 6-item Cafeteria menu (compatible with legacy 'chai' / 'snack' IDs). */
export const CAFE_ITEMS: ReadonlyArray<CafeItemDef> = FOOD_MENU;

export function applyCafePurchase(
  memory: CharacterMemory,
  itemId: CafeItemId,
  isOpen: boolean,
): { ok: boolean; message: string } {
  if (!isOpen) {
    return { ok: false, message: 'Cafeteria CLOSED · Open Mon–Sat 11:00 AM–9:00 PM.' };
  }
  const item = resolveFoodItem(itemId);
  if (!item) return { ok: false, message: 'Unknown cafeteria item.' };
  if (memory.money < item.price) {
    return { ok: false, message: `Need ₹${item.price} — earn cash at the Odd-Job Yard.` };
  }

  memory.money -= item.price;
  const s = memory.survival;
  s.hunger = clampPct(s.hunger + item.hunger);
  s.thirst = clampPct(s.thirst + item.thirst);
  s.energy = clampPct(s.energy + item.energy);
  return { ok: true, message: `Enjoyed ${item.label} (-₹${item.price}).` };
}
