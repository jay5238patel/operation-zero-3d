import { CAFETERIA_VENDOR_SPOT } from '../world/MarketCafeteria';
import { CAFE_CHAIRS } from '../food/CafeteriaSeating';
import { getParkSpotForNpc } from '../world/ParkBenchSlots';
import {
  getHouseBedSpot,
  getHouseRelaxSpot,
  MARKET_VENDOR_WAYPOINTS,
  MARKET_WAYPOINTS,
  OFFICE_COURTYARD_WAYPOINTS,
  OFFICE_WAYPOINTS,
  type TownZoneId,
  type ZonePoint,
} from '../world/TownZones';
import { NPC_ROSTER, type NPCDef } from './NPCRoster';
import { resolveRameshParkTarget } from './ParkCaretaker';

export interface NPCRoutineTarget {
  zoneId: TownZoneId;
  zoneLabel: string;
  label: string;
  x: number;
  z: number;
  y?: number;
  facingYaw?: number;
  isSleeping: boolean;
  isSeated?: boolean;
}

const RESIDENT_SLOTS = new Map<string, number>();
const MARKET_INDEX_BY_ID = new Map<string, number>();
{
  const perHouse = new Map<number, number>();
  for (let i = 0; i < NPC_ROSTER.length; i += 1) {
    const d = NPC_ROSTER[i];
    const slot = perHouse.get(d.homeIndex) ?? 0;
    RESIDENT_SLOTS.set(d.id, slot);
    perHouse.set(d.homeIndex, slot + 1);
    MARKET_INDEX_BY_ID.set(d.id, i);
  }
}

const ZONE_LABELS: Record<TownZoneId, string> = {
  houses: 'Residential Houses',
  office: 'Office Complex',
  market: 'Market Square',
  park: 'Public Park',
};

/**
 * Pure weekly schedule solver for Operation Zero 3D civilians (Piece #8.4).
 * - Cafeteria (Kabir): Mon–Sat 11:00–21:00 (11 AM – 9 PM), Sunday holiday.
 * - Market Vendors: Mon–Sat active behind stalls until 21:00 (9 PM) with evening Market browsing.
 * - Office Staff: Mon–Fri 09:00–17:00 with 13:00–14:00 Lunch Break at Cafeteria/Park; Sat 09:00–13:00.
 * - Park Caretaker (Ramesh): Mon–Sat 06:00–14:00, watering park plants every 2h (06, 08, 10, 12).
 */
export function resolveNpcSchedule(
  def: NPCDef,
  dayOfWeek: number,
  hour: number,
  minute: number,
  out: NPCRoutineTarget,
): NPCRoutineTarget {
  const timeFloat = hour + minute / 60;
  if (def.workplace === 'cafeteria') return solveCafeteria(def, dayOfWeek, timeFloat, out);
  if (def.id === 'npc_ramesh') return solveCaretaker(def, dayOfWeek, timeFloat, out);
  if (dayOfWeek === 0) return solveSunday(def, timeFloat, out);
  if (dayOfWeek === 6) return solveSaturday(def, timeFloat, out);
  return solveWeekday(def, timeFloat, out);
}

function solveCaretaker(def: NPCDef, dow: number, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 21.5 || t < (dow === 0 ? 8 : 5.5)) return writeSleep(out, def);
  if (dow === 0) {
    if (t < 11) return writeHomeRelax(out, def, 'Sunday Holiday · Home');
    if (t < 17) return writeTarget(out, 'market', pickMarket(def), 'Sunday Holiday · Market', false);
    return writeHomeRelax(out, def, 'Sunday Evening Home');
  }
  if (t >= 6 && t < 14) return resolveRameshParkTarget(t, out);
  if (t >= 17 && t < 20.5) return writeTarget(out, 'market', pickCafeOrMarket(def, 8), 'Evening Market & Cafe', false);
  return writeHomeRelax(out, def, 'Resting at Home');
}

function solveCafeteria(def: NPCDef, dow: number, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22.5 || t < (dow === 0 ? 8 : 7)) return writeSleep(out, def);
  if (dow === 0) {
    if (t < 11) return writeHomeRelax(out, def, 'Sunday Holiday · Home');
    if (t < 17) return writeTarget(out, 'park', pickPark(def), 'Sunday Holiday · Park', false);
    return writeHomeRelax(out, def, 'Sunday Evening Home');
  }
  if (t < 10.25) return writeHomeRelax(out, def, 'Morning at Home');
  if (t < 11) return writeTarget(out, 'market', CAFETERIA_VENDOR_SPOT, 'Heading to Cafeteria', false);
  if (t < 21) return writeTarget(out, 'market', CAFETERIA_VENDOR_SPOT, 'Cafeteria Shift (11AM–9PM)', false);
  return writeHomeRelax(out, def, 'Home After Cafe Shift');
}

function solveOfficeLunchBreak(def: NPCDef, out: NPCRoutineTarget): NPCRoutineTarget {
  if (def.workSlot <= 2) {
    const c = CAFE_CHAIRS[def.workSlot % 3];
    return writeTarget(out, 'market', { x: c.x, z: c.z, y: c.floorY, facingYaw: c.npcFacingYaw, isSeated: true }, 'Lunch Break · Cafeteria', false);
  }
  return writeTarget(out, 'park', pickPark(def), 'Lunch Break · Park', false);
}

function solveWeekday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 7) return writeSleep(out, def);
  if (t < 9) {
    const wp = pickWork(def, true);
    const lbl = def.workplace === 'office' ? 'Commuting to Office' : def.workplace === 'market' ? 'Commuting to Market' : 'Heading to Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (def.workplace === 'office' && t >= 13 && t < 14) return solveOfficeLunchBreak(def, out);
  if (t < 17) {
    const wp = pickWork(def, false);
    const lbl =
      def.workplace === 'office' ? 'Mon–Fri Shift · Office'
        : def.workplace === 'market' ? 'Market Seller (till 9PM)' : 'Mon–Fri Shift · Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (def.workplace === 'market' && t < 21) {
    return writeTarget(out, 'market', MARKET_VENDOR_WAYPOINTS[def.workSlot % MARKET_VENDOR_WAYPOINTS.length], 'Evening Market Seller', false);
  }
  if (t < 21) {
    if (def.eveningPref === 'market') return writeTarget(out, 'market', pickCafeOrMarket(def, def.homeIndex + 3), 'Evening Market & Cafe', false);
    return writeTarget(out, 'park', pickPark(def), 'Evening Park Walk', false);
  }
  return writeHomeRelax(out, def, 'Relaxing at Home');
}

function solveSaturday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 7) return writeSleep(out, def);
  if (t < 9) {
    const wp = pickWork(def, true);
    return writeTarget(out, wp.zone, wp.pt, 'Saturday Commute', false);
  }
  if (def.workplace === 'market' && t < 21) {
    return writeTarget(out, 'market', MARKET_VENDOR_WAYPOINTS[def.workSlot % MARKET_VENDOR_WAYPOINTS.length], 'Sat Market Seller (till 9PM)', false);
  }
  if (t < 13) {
    const wp = pickWork(def, false);
    return writeTarget(out, wp.zone, wp.pt, 'Sat Half-Day Shift', false);
  }
  if (t < 21) {
    if (def.eveningPref === 'market') return writeTarget(out, 'market', pickCafeOrMarket(def, def.homeIndex + 5), 'Weekend Market & Cafe', false);
    return writeTarget(out, 'park', pickPark(def), 'Weekend Park', false);
  }
  return writeHomeRelax(out, def, 'Saturday Evening Home');
}

function solveSunday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 8) return writeSleep(out, def);
  if (t < 10.5) return writeHomeRelax(out, def, 'Sunday Morning Home');
  if (t < 16.5) {
    const mod = def.homeIndex % 3;
    if (def.workplace === 'office') {
      return writeTarget(
        out, mod === 1 ? 'market' : 'park', mod === 1 ? pickMarket(def) : pickPark(def),
        mod === 1 ? 'Sunday Holiday · Market' : 'Sunday Holiday · Park', false,
      );
    }
    if (def.workplace === 'market' && def.marketSlot % 2 === 0) return writeTarget(out, 'park', pickPark(def), 'Sunday Holiday · Park', false);
    if (def.workplace === 'park') return writeTarget(out, 'market', pickMarket(def), 'Sunday Holiday · Market', false);
    return writeHomeRelax(out, def, 'Sunday Holiday · Home');
  }
  if (t < 19) return writeTarget(out, 'market', pickMarket(def), 'Sunday Market Stroll', false);
  return writeHomeRelax(out, def, 'Sunday Evening Home');
}

function pickCafeOrMarket(def: NPCDef, seatOffset: number): ZonePoint & { y?: number; facingYaw?: number; isSeated?: boolean } {
  if (def.id === 'npc_arjun' || def.id === 'npc_vikram' || def.id === 'npc_ravi') {
    const c = CAFE_CHAIRS[(seatOffset) % CAFE_CHAIRS.length];
    return { x: c.x, z: c.z, y: c.floorY, facingYaw: c.npcFacingYaw, isSeated: true };
  }
  return pickMarket(def);
}

function writeSleep(out: NPCRoutineTarget, def: NPCDef): NPCRoutineTarget {
  const bed = getHouseBedSpot(def.homeIndex, RESIDENT_SLOTS.get(def.id) ?? 0);
  out.zoneId = 'houses';
  out.zoneLabel = `House #${def.homeIndex + 1} (Inside)`;
  out.label = 'Sleeping at Home';
  out.x = bed.x; out.z = bed.z; out.y = bed.y; out.facingYaw = bed.yaw;
  out.isSleeping = true; out.isSeated = false;
  return out;
}

function writeHomeRelax(out: NPCRoutineTarget, def: NPCDef, label: string): NPCRoutineTarget {
  const pt = getHouseRelaxSpot(def.homeIndex, RESIDENT_SLOTS.get(def.id) ?? 0);
  out.zoneId = 'houses';
  out.zoneLabel = `House #${def.homeIndex + 1} (Inside)`;
  out.label = label;
  out.x = pt.x; out.z = pt.z; out.y = undefined; out.facingYaw = undefined;
  out.isSleeping = false; out.isSeated = false;
  return out;
}

function writeTarget(
  out: NPCRoutineTarget,
  zoneId: TownZoneId,
  pt: ZonePoint & { y?: number; facingYaw?: number; isSeated?: boolean },
  label: string,
  isSleeping: boolean,
): NPCRoutineTarget {
  out.zoneId = zoneId;
  out.zoneLabel = ZONE_LABELS[zoneId];
  out.label = label;
  out.x = pt.x; out.z = pt.z; out.y = pt.y;
  out.facingYaw = pt.facingYaw;
  out.isSleeping = isSleeping;
  out.isSeated = Boolean(pt.isSeated);
  return out;
}

function pickWork(def: NPCDef, waitingOutside: boolean): { zone: TownZoneId; pt: ZonePoint & { y?: number; facingYaw?: number; isSeated?: boolean } } {
  if (def.workplace === 'office') {
    const list = waitingOutside ? OFFICE_COURTYARD_WAYPOINTS : OFFICE_WAYPOINTS;
    return { zone: 'office', pt: list[def.workSlot % list.length] };
  }
  if (def.workplace === 'market') {
    return { zone: 'market', pt: MARKET_VENDOR_WAYPOINTS[def.workSlot % MARKET_VENDOR_WAYPOINTS.length] };
  }
  return { zone: 'park', pt: pickPark(def) };
}

function pickMarket(def: NPCDef): ZonePoint & { facingYaw?: number } {
  const idx = MARKET_INDEX_BY_ID.get(def.id) ?? def.marketSlot;
  return MARKET_WAYPOINTS[idx % MARKET_WAYPOINTS.length];
}
function pickPark(def: NPCDef): ZonePoint & { facingYaw: number; isSeated: boolean } {
  return getParkSpotForNpc(def.id, def.parkSlot);
}
