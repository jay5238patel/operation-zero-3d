import {
  HOME_WAYPOINTS,
  MARKET_WAYPOINTS,
  OFFICE_COURTYARD_WAYPOINTS,
  OFFICE_WAYPOINTS,
  PARK_WAYPOINTS,
  type TownZoneId,
  type ZonePoint,
} from '../world/TownZones';
import type { NPCDef } from './NPCRoster';

export interface NPCRoutineTarget {
  zoneId: TownZoneId;
  zoneLabel: string;
  label: string;
  x: number;
  z: number;
  isSleeping: boolean;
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

  if (dayOfWeek === 0) {
    return solveSunday(def, timeFloat, out);
  }
  if (dayOfWeek === 6) {
    return solveSaturday(def, timeFloat, out);
  }
  return solveWeekday(def, timeFloat, out);
}

function solveWeekday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 7) {
    return writeTarget(out, 'houses', pickHome(def), 'Sleeping at Home', true);
  }
  if (t < 9) {
    const wp = pickWork(def, true);
    const lbl = def.workplace === 'office' ? 'Commuting to Office' : def.workplace === 'market' ? 'Commuting to Market' : 'Heading to Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (t < 17) {
    const wp = pickWork(def, false);
    const lbl =
      def.workplace === 'office'
        ? 'Mon–Fri 8h Shift · Office'
        : def.workplace === 'market'
          ? 'Mon–Fri 8h Shift · Market'
          : 'Mon–Fri 8h Shift · Park';
    return writeTarget(out, wp.zone, wp.pt, lbl, false);
  }
  if (t < 20) {
    if (def.eveningPref === 'market') {
      return writeTarget(out, 'market', pickMarket(def), 'Evening Market', false);
    }
    return writeTarget(out, 'park', pickPark(def), 'Evening Park Walk', false);
  }
  return writeTarget(out, 'houses', pickHome(def), 'Relaxing at Home', false);
}

function solveSaturday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  if (t >= 22 || t < 7) {
    return writeTarget(out, 'houses', pickHome(def), 'Sleeping at Home', true);
  }
  if (t < 9) {
    const wp = pickWork(def, true);
    return writeTarget(out, wp.zone, wp.pt, 'Saturday Commute', false);
  }
  if (t < 13) {
    const wp = pickWork(def, false);
    return writeTarget(out, wp.zone, wp.pt, 'Sat Half-Day Shift', false);
  }
  if (t < 19) {
    if (def.workplace === 'office' || def.eveningPref === 'park') {
      return writeTarget(out, 'park', pickPark(def), 'Weekend Park', false);
    }
    return writeTarget(out, 'market', pickMarket(def), 'Weekend Market', false);
  }
  return writeTarget(out, 'houses', pickHome(def), 'Saturday Evening Home', false);
}

function solveSunday(def: NPCDef, t: number, out: NPCRoutineTarget): NPCRoutineTarget {
  // Sunday is a full holiday: Office is strictly closed
  if (t >= 22 || t < 8) {
    return writeTarget(out, 'houses', pickHome(def), 'Sleeping at Home', true);
  }
  if (t < 10.5) {
    return writeTarget(out, 'houses', pickHome(def), 'Sunday Morning Home', false);
  }
  if (t < 16.5) {
    const mod = def.homeIndex % 3;
    if (def.workplace === 'office') {
      return writeTarget(
        out,
        mod === 1 ? 'market' : 'park',
        mod === 1 ? pickMarket(def) : pickPark(def),
        mod === 1 ? 'Sunday Holiday · Market' : 'Sunday Holiday · Park',
        false,
      );
    }
    if (def.workplace === 'market' && def.marketSlot % 2 === 0) {
      return writeTarget(out, 'park', pickPark(def), 'Sunday Holiday · Park', false);
    }
    if (def.workplace === 'park') {
      return writeTarget(out, 'market', pickMarket(def), 'Sunday Holiday · Market', false);
    }
    return writeTarget(out, 'houses', pickHome(def), 'Sunday Holiday · Home', false);
  }
  if (t < 19) {
    return writeTarget(out, 'market', pickMarket(def), 'Sunday Market Stroll', false);
  }
  return writeTarget(out, 'houses', pickHome(def), 'Sunday Evening Home', false);
}

function writeTarget(
  out: NPCRoutineTarget,
  zoneId: TownZoneId,
  pt: ZonePoint,
  label: string,
  isSleeping: boolean,
): NPCRoutineTarget {
  out.zoneId = zoneId;
  out.zoneLabel = ZONE_LABELS[zoneId];
  out.label = label;
  out.x = pt.x;
  out.z = pt.z;
  out.isSleeping = isSleeping;
  return out;
}

function pickHome(def: NPCDef): ZonePoint {
  const base = HOME_WAYPOINTS[def.homeIndex % HOME_WAYPOINTS.length];
  const jitter = (def.workSlot % 3) - 1;
  return { x: base.x + 1.2 + (def.workSlot % 2) * 0.9, z: base.z + jitter * 1.15 };
}

function pickWork(def: NPCDef, waitingOutside: boolean): { zone: TownZoneId; pt: ZonePoint } {
  if (def.workplace === 'office') {
    const list = waitingOutside ? OFFICE_COURTYARD_WAYPOINTS : OFFICE_WAYPOINTS;
    return { zone: 'office', pt: list[def.workSlot % list.length] };
  }
  if (def.workplace === 'market') {
    return { zone: 'market', pt: MARKET_WAYPOINTS[def.workSlot % MARKET_WAYPOINTS.length] };
  }
  return { zone: 'park', pt: PARK_WAYPOINTS[def.workSlot % PARK_WAYPOINTS.length] };
}

function pickMarket(def: NPCDef): ZonePoint {
  return MARKET_WAYPOINTS[def.marketSlot % MARKET_WAYPOINTS.length];
}

function pickPark(def: NPCDef): ZonePoint {
  return PARK_WAYPOINTS[def.parkSlot % PARK_WAYPOINTS.length];
}
