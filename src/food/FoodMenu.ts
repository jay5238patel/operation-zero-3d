export type FoodItemId =
  | 'masala_chai'
  | 'filter_coffee'
  | 'samosa_plate'
  | 'veg_sandwich'
  | 'dal_roti_thali'
  | 'cold_juice';

export type LegacyCafeItemId = 'chai' | 'snack';

export interface FoodItemDef {
  readonly id: FoodItemId;
  readonly label: string;
  readonly shortLabel: string;
  readonly price: number;
  readonly kind: 'drink' | 'food';
  readonly container: 'kulhad' | 'cup' | 'juice' | 'samosa' | 'sandwich' | 'thali';
  readonly hunger: number;
  readonly thirst: number;
  readonly energy: number;
  readonly cookSeconds: number;
  readonly description: string;
}

export const FOOD_MENU: ReadonlyArray<FoodItemDef> = [
  {
    id: 'masala_chai', label: 'Masala Chai', shortLabel: 'Chai',
    price: 15, kind: 'drink', container: 'kulhad',
    hunger: 4, thirst: 25, energy: 30, cookSeconds: 3.2,
    description: '+30 Energy · +25 Thirst · spiced milk tea',
  },
  {
    id: 'filter_coffee', label: 'Filter Coffee', shortLabel: 'Coffee',
    price: 20, kind: 'drink', container: 'cup',
    hunger: 4, thirst: 20, energy: 40, cookSeconds: 3.4,
    description: '+40 Energy · +20 Thirst · frothy South Indian brew',
  },
  {
    id: 'samosa_plate', label: 'Samosa Plate', shortLabel: 'Samosa',
    price: 25, kind: 'food', container: 'samosa',
    hunger: 42, thirst: 0, energy: 12, cookSeconds: 3.8,
    description: '+42 Hunger · +12 Energy · 2 crisp samosas & chutney',
  },
  {
    id: 'veg_sandwich', label: 'Veg Sandwich', shortLabel: 'Sandwich',
    price: 35, kind: 'food', container: 'sandwich',
    hunger: 55, thirst: 5, energy: 15, cookSeconds: 4.0,
    description: '+55 Hunger · +15 Energy · toasted herb club',
  },
  {
    id: 'dal_roti_thali', label: 'Dal-Roti Thali', shortLabel: 'Thali',
    price: 45, kind: 'food', container: 'thali',
    hunger: 80, thirst: 12, energy: 22, cookSeconds: 4.6,
    description: '+80 Hunger · +22 Energy · +12 Thirst · hot full meal',
  },
  {
    id: 'cold_juice', label: 'Cold Juice', shortLabel: 'Juice',
    price: 20, kind: 'drink', container: 'juice',
    hunger: 6, thirst: 42, energy: 18, cookSeconds: 3.0,
    description: '+42 Thirst · +18 Energy · chilled fresh lime-mango',
  },
];

export function resolveFoodItem(id: FoodItemId | LegacyCafeItemId | string): FoodItemDef | undefined {
  const mapped: string = id === 'chai' ? 'masala_chai' : id === 'snack' ? 'samosa_plate' : id;
  return FOOD_MENU.find((entry) => entry.id === mapped);
}
