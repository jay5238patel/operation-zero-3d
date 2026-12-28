import { getBenchSeatForNpc } from '../world/ParkBenchSlots';
import {
  getHouseBedSpot,
  getHouseRelaxSpot,
  MARKET_WAYPOINTS,
  OFFICE_COURTYARD_WAYPOINTS,
  OFFICE_WAYPOINTS,
  type TownZoneId,
  type ZonePoint,
} from '../world/TownZones';
import { NPC_ROSTER, type NPCDef } from './NPCRoster';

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
{
  const perHouse = new Map<number, number>();
  for (let i = 0; i < NPC_ROSTER.length; i += 1) {
    const d = NPC_ROSTER[i];
    const slot = perHouse.get(d.homeIndex) ?? 0;
    RESIDENT_SLOTS.set(d.id, slot);
    perHouse.set(d.homeIndex, slot + 1);
  }
}

const ZONE_LABELS: Record<TownZoneId, string> = {
  houses: 'Residential Houses',
  office: 'Office Complex',
  market: 'Market Square',
  park: 'Public Park',
};

/**
 * Pure weekly schedule solver for Operation Zero 3D civilians.
 * - Mon–Fri: Sleep 22:00–07:00, Commute 07:00–09:00, 8h Job 09:00–17:00, Evening 17:00–20:00, Home 20:00–22:00
 * - Saturday: Sleep 22:00–07:00, Commute 07:00–09:00, Half-Day 09:00–13:00, Park/Market 13:00–19:00, Home 19:00–22:00
 * - Sunday: Full Holiday — Office CLOSED; NPCs sleep, relax at Home, Park, or Market.
 */
export function resolveNpcSchedule(
  def: NPCDef,
  dayOfWeek: number,
  hour: number,
  minute: number,
  out: NPCRoutineTarget,
): NPCRoutineTarget {
  const timeFloat = hour + minute / 60;
  if (dayOfWeek === 0) return solveSunday(def, timeFloat, out);
  if (dayOfWeek === 6) return solveSaturday(def, timeFloat, out);
  return solveWeekday(def, timeFloat, out);
}

function solveWeekday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 7) return writeSleep(out, def);
  if (t < 9) {
    const wp = pickWork(def, true);
    const lbl = def.workplace === 'office' ? 'Commuting to Office' : def.workplace === 'market' ? 'Commuting to Market' : 'Heading to Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (t < 17) {
    const wp = pickWork(def, false);
    const lbl =
      def.workplace === 'office' ? 'Mon–Fri 8h Shift · Office'
        : def.workplace === 'market' ? 'Mon–Fri 8h Shift · Market' : 'Mon–Fri 8h Shift · Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (t < 20) {
    if (def.eveningPref === 'market') return writeTarget(out, 'market', pickMarket(def), 'Evening Market', false);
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
  if (t < 13) {
    const wp = pickWork(def, false);
    return writeTarget(out, wp.zone, wp.pt, 'Sat Half-Day Shift', false);
  }
  if (t < 19) {
    if (def.workplace === 'office' || def.eveningPref === 'park') return writeTarget(out, 'park', pickPark(def), 'Weekend Park', false);
    return writeTarget(out, 'market', pickMarket(def), 'Weekend Market', false);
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

function writeSleep(out: NPCRoutineTarget, def: NPCDef): NPCRoutineTarget {
  const bed = getHouseBedSpot(def.homeIndex, RESIDENT_SLOTS.get(def.id) ?? 0);
  out.zoneId = 'houses';
  out.zoneLabel = `House #${def.homeIndex + 1} (Inside)`;
  out.label = 'Sleeping at Home';
  out.x = bed.x;
  out.z = bed.z;
  out.y = bed.y;
  out.facingYaw = bed.yaw;
  out.isSleeping = true;
  out.isSeated = false;
  return out;
}

function writeHomeRelax(out: NPCRoutineTarget, def: NPCDef, label: string): NPCRoutineTarget {
  const pt = getHouseRelaxSpot(def.homeIndex, RESIDENT_SLOTS.get(def.id) ?? 0);
  out.zoneId = 'houses';
  out.zoneLabel = `House #${def.homeIndex + 1} (Inside)`;
  out.label = label;
  out.x = pt.x;
  out.z = pt.z;
  out.y = undefined;
  out.facingYaw = undefined;
  out.isSleeping = false;
  out.isSeated = false;
  return out;
}

function writeTarget(
  out: NPCRoutineTarget,
  zoneId: TownZoneId,
  pt: ZonePoint & { facingYaw?: number; isSeated?: boolean },
  label: string,
  isSleeping: boolean,
): NPCRoutineTarget {
  out.zoneId = zoneId;
  out.zoneLabel = ZONE_LABELS[zoneId];
  out.label = label;
  out.x = pt.x;
  out.z = pt.z;
  out.y = undefined;
  out.facingYaw = pt.facingYaw;
  out.isSleeping = isSleeping;
  out.isSeated = Boolean(pt.isSeated);
  return out;
}

function pickWork(def: NPCDef, waitingOutside: boolean): { zone: TownZoneId; pt: ZonePoint & { facingYaw?: number; isSeated?: boolean } } {
  if (def.workplace === 'office') {
    const list = waitingOutside ? OFFICE_COURTYARD_WAYPOINTS : OFFICE_WAYPOINTS;
    return { zone: 'office', pt: list[def.workSlot % list.length] };
  }
  if (def.workplace === 'market') return { zone: 'market', pt: MARKET_WAYPOINTS[def.workSlot % MARKET_WAYPOINTS.length] };
  return { zone: 'park', pt: pickPark(def) };
}

function pickMarket(def: NPCDef): ZonePoint { return MARKET_WAYPOINTS[def.marketSlot % MARKET_WAYPOINTS.length]; }
function pickPark(def: NPCDef): ZonePoint & { facingYaw: number; isSeated: boolean } {
  const seat = getBenchSeatForNpc(def.id, def.parkSlot);
  return { x: seat.x, z: seat.z, facingYaw: seat.facingYaw, isSeated: true };
}
