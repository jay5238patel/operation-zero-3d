import type { CharacterMemory } from '../../memory/MemorySchema';
import { clampPct } from './SurvivalActions';

export type CafeItemId = 'chai' | 'snack';

export interface CafeItemDef {
  readonly id: CafeItemId;
  readonly label: string;
  readonly price: number;
  readonly description: string;
}

export const CAFE_ITEMS: ReadonlyArray<CafeItemDef> = [
  { id: 'chai', label: 'Chai', price: 15, description: '+30 Energy · +25 Thirst · hot spiced tea' },
  { id: 'snack', label: 'Cafe Snack', price: 30, description: '+45 Hunger · +10 Energy · fresh samosa & bun' },
];

export function applyCafePurchase(
  memory: CharacterMemory,
  itemId: CafeItemId,
  isOpen: boolean,
): { ok: boolean; message: string } {
  if (!isOpen) {
    return { ok: false, message: 'Cafeteria CLOSED · Open Mon–Sat 11:00 AM–7:00 PM.' };
  }
  const item = CAFE_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, message: 'Unknown cafeteria item.' };
  if (memory.money < item.price) {
    return { ok: false, message: `Need ₹${item.price} — earn cash at the Odd-Job Yard.` };
  }

  memory.money -= item.price;
  const s = memory.survival;
  if (itemId === 'chai') {
    s.energy = clampPct(s.energy + 30);
    s.thirst = clampPct(s.thirst + 25);
  } else {
    s.hunger = clampPct(s.hunger + 45);
    s.energy = clampPct(s.energy + 10);
  }
  return { ok: true, message: `Enjoyed ${item.label} (-₹${item.price}).` };
}
