import { createDefaultHudLayout, HUD_CONTROL_DEFS } from './HudLayoutDefaults';

export type ControlProfileId = 'onFoot' | 'hud' | 'car' | 'aeroplane';
export type LayoutOrientation = 'portrait' | 'landscape';

export type OnFootControlId = 'joystick' | 'sprintLock' | 'aim' | 'punch' | 'sprint' | 'jump' | 'crouch' | 'prone' | 'use' | 'sit' | 'phone' | 'eatDrink';
export type CarControlId = 'steerLeft' | 'steerRight' | 'gas' | 'brake' | 'handbrake' | 'horn' | 'lights' | 'exit';
export type AeroplaneControlId = 'flightStick' | 'throttle' | 'yawLeft' | 'yawRight' | 'flaps' | 'gear' | 'lights' | 'exit';

export interface ButtonPlacement {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

export type ProfileLayout = Record<string, ButtonPlacement>;

export interface OrientationLayouts {
  onFoot: ProfileLayout;
  hud: ProfileLayout;
  car: ProfileLayout;
  aeroplane: ProfileLayout;
}

export interface ButtonLayouts {
  portrait: OrientationLayouts;
  landscape: OrientationLayouts;
}

export interface ControlDef {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly shape: 'circle' | 'joystick' | 'pill' | 'paddle';
  readonly w: number;
  readonly h: number;
}

export const SCALE_MIN = 0.7;
export const SCALE_MAX = 1.4;
export const OPACITY_MIN = 0.35;
export const OPACITY_MAX = 1.0;

export const PROFILE_IDS: readonly ControlProfileId[] = ['onFoot', 'hud', 'car', 'aeroplane'];

export const PROFILE_LABELS: Record<ControlProfileId, string> = {
  onFoot: 'On-Foot', hud: 'HUD', car: 'Car', aeroplane: 'Aeroplane',
};

export const PROFILE_CONTROL_DEFS: Record<ControlProfileId, ReadonlyArray<ControlDef>> = {
  onFoot: [
    { id: 'joystick', label: 'Move', icon: 'joystick', shape: 'joystick', w: 112, h: 112 },
    { id: 'sprintLock', label: 'Lock', icon: 'sprintLock', shape: 'circle', w: 32, h: 32 },
    { id: 'aim', label: 'Aim', icon: 'aim', shape: 'circle', w: 50, h: 50 },
    { id: 'punch', label: 'Punch', icon: 'punch', shape: 'circle', w: 50, h: 50 },
    { id: 'sprint', label: 'Sprint', icon: 'sprint', shape: 'circle', w: 50, h: 50 },
    { id: 'jump', label: 'Jump', icon: 'jump', shape: 'circle', w: 50, h: 50 },
    { id: 'crouch', label: 'Crouch', icon: 'crouch', shape: 'circle', w: 50, h: 50 },
    { id: 'prone', label: 'Prone', icon: 'prone', shape: 'circle', w: 50, h: 50 },
    { id: 'use', label: 'Use', icon: 'use', shape: 'pill', w: 126, h: 34 },
    { id: 'sit', label: 'Sit', icon: 'sit', shape: 'pill', w: 82, h: 30 },
    { id: 'phone', label: 'Phone', icon: 'phone', shape: 'pill', w: 78, h: 28 },
    { id: 'eatDrink', label: 'Eat/Drink', icon: 'eatDrink', shape: 'pill', w: 108, h: 32 },
  ],
  hud: HUD_CONTROL_DEFS,
  car: [
    { id: 'steerLeft', label: 'Left', icon: 'steerLeft', shape: 'circle', w: 58, h: 58 },
    { id: 'steerRight', label: 'Right', icon: 'steerRight', shape: 'circle', w: 58, h: 58 },
    { id: 'gas', label: 'Gas', icon: 'gas', shape: 'paddle', w: 56, h: 86 },
    { id: 'brake', label: 'Brake', icon: 'brake', shape: 'paddle', w: 56, h: 66 },
    { id: 'handbrake', label: 'Drift', icon: 'handbrake', shape: 'circle', w: 52, h: 52 },
    { id: 'horn', label: 'Horn', icon: 'horn', shape: 'circle', w: 46, h: 46 },
    { id: 'lights', label: 'Lights', icon: 'headlight', shape: 'circle', w: 46, h: 46 },
    { id: 'exit', label: 'Exit', icon: 'exit', shape: 'circle', w: 46, h: 46 },
  ],
  aeroplane: [
    { id: 'flightStick', label: 'Pitch/Roll', icon: 'flightStick', shape: 'joystick', w: 112, h: 112 },
    { id: 'throttle', label: 'Throttle', icon: 'throttle', shape: 'paddle', w: 54, h: 98 },
    { id: 'yawLeft', label: 'Yaw L', icon: 'yawLeft', shape: 'circle', w: 48, h: 48 },
    { id: 'yawRight', label: 'Yaw R', icon: 'yawRight', shape: 'circle', w: 48, h: 48 },
    { id: 'flaps', label: 'Flaps', icon: 'flaps', shape: 'circle', w: 48, h: 48 },
    { id: 'gear', label: 'Gear', icon: 'gearDown', shape: 'circle', w: 48, h: 48 },
    { id: 'lights', label: 'Lights', icon: 'headlight', shape: 'circle', w: 46, h: 46 },
    { id: 'exit', label: 'Exit', icon: 'exit', shape: 'circle', w: 46, h: 46 },
  ],
};

function p(x: number, y: number, scale = 1, opacity = 1): ButtonPlacement {
  return { x, y, scale, opacity };
}

export function createDefaultOrientationLayouts(orientation: LayoutOrientation): OrientationLayouts {
  if (orientation === 'portrait') {
    return {
      onFoot: {
        joystick: p(18, 76, 1, 0.94), sprintLock: p(33, 68.5, 1, 0.92),
        use: p(56, 60.5, 1, 0.96), sit: p(56, 53, 1, 0.94), phone: p(13, 44, 1, 0.94), eatDrink: p(22, 53, 1, 0.96),
        aim: p(61, 74, 1, 0.94), punch: p(60, 83, 1, 0.96),
        sprint: p(76, 74, 1, 0.94), jump: p(91, 74, 1, 0.96),
        prone: p(76, 82, 1, 0.94), crouch: p(91, 82, 1, 0.96),
      },
      hud: createDefaultHudLayout('portrait'),
      car: {
        steerLeft: p(15, 79, 1, 0.9),
        steerRight: p(35, 79, 1, 0.9),
        brake: p(68, 80, 1, 0.9),
        gas: p(86, 78, 1, 0.92),
        handbrake: p(86, 66, 1, 0.9),
        horn: p(68, 69, 1, 0.85),
        lights: p(15, 69, 1, 0.9),
        exit: p(86, 56, 1, 0.9),
      },
      aeroplane: {
        flightStick: p(20, 77, 1, 0.92), throttle: p(86, 76, 1, 0.92),
        yawLeft: p(52, 80, 1, 0.9), yawRight: p(66, 80, 1, 0.9),
        flaps: p(59, 69, 1, 0.9), gear: p(86, 62, 1, 0.9),
        lights: p(15, 61, 1, 0.9), exit: p(59, 59, 1, 0.9),
      },
    };
  }

  return {
    onFoot: {
      joystick: p(10.5, 74, 1, 0.94), sprintLock: p(17.5, 61.5, 1, 0.92),
      use: p(67.5, 52, 1, 0.96), sit: p(67.5, 42, 1, 0.94), phone: p(6.5, 49, 1, 0.94), eatDrink: p(45, 52, 1, 0.96),
      aim: p(76.5, 66, 1, 0.94), punch: p(76.5, 83, 1, 0.96),
      sprint: p(84.5, 66, 1, 0.94), jump: p(92.5, 66, 1, 0.96),
      prone: p(84.5, 83, 1, 0.94), crouch: p(92.5, 83, 1, 0.96),
    },
    hud: createDefaultHudLayout('landscape'),
    car: {
      steerLeft: p(9, 77, 1, 0.9),
      steerRight: p(20, 77, 1, 0.9),
      brake: p(80, 79, 1, 0.9),
      gas: p(92, 76, 1, 0.92),
      handbrake: p(92, 50, 1, 0.9),
      horn: p(80, 56, 1, 0.85),
      lights: p(9, 56, 1, 0.9),
      exit: p(70.5, 56, 1, 0.9),
    },
    aeroplane: {
      flightStick: p(11, 72, 1, 0.92), throttle: p(92, 66, 1, 0.92),
      yawLeft: p(74, 79, 1, 0.9), yawRight: p(83, 79, 1, 0.9),
      flaps: p(74, 59, 1, 0.9), gear: p(83, 59, 1, 0.9),
      lights: p(9, 44, 1, 0.9), exit: p(92, 41, 1, 0.9),
    },
  };
}

export function createDefaultButtonLayouts(): ButtonLayouts {
  return {
    portrait: createDefaultOrientationLayouts('portrait'),
    landscape: createDefaultOrientationLayouts('landscape'),
  };
}

export function detectLayoutOrientation(): LayoutOrientation {
  if (window.innerHeight !== window.innerWidth) {
    return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
  }
  const type = window.screen?.orientation?.type;
  return type?.startsWith('portrait') ? 'portrait' : 'landscape';
}

export function clampPlacement(input: ButtonPlacement): ButtonPlacement {
  return {
    x: round1(clamp(input.x, 4, 96)),
    y: round1(clamp(input.y, 4, 96)),
    scale: round2(clamp(input.scale, SCALE_MIN, SCALE_MAX)),
    opacity: round2(clamp(input.opacity, OPACITY_MIN, OPACITY_MAX)),
  };
}

export function cloneProfileLayout(source: Readonly<ProfileLayout>): ProfileLayout {
  const out: ProfileLayout = {};
  const keys = Object.keys(source);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    out[k] = { ...source[k] };
  }
  return out;
}

export function sanitizeButtonLayouts(raw: unknown): ButtonLayouts {
  const base = createDefaultButtonLayouts();
  if (!isRecord(raw)) return base;

  const orientations: readonly LayoutOrientation[] = ['portrait', 'landscape'];
  for (let oi = 0; oi < orientations.length; oi += 1) {
    const ori = orientations[oi];
    const rawOri = raw[ori];
    if (!isRecord(rawOri)) continue;

    for (let pi = 0; pi < PROFILE_IDS.length; pi += 1) {
      const profileId = PROFILE_IDS[pi];
      const rawProfile = rawOri[profileId];
      if (!isRecord(rawProfile)) continue;

      const defs = PROFILE_CONTROL_DEFS[profileId];
      for (let di = 0; di < defs.length; di += 1) {
        const id = defs[di].id;
        const item = rawProfile[id];
        if (!isRecord(item)) continue;
        const def = base[ori][profileId][id];
        base[ori][profileId][id] = clampPlacement({
          x: num(item.x, def.x),
          y: num(item.y, def.y),
          scale: num(item.scale, def.scale),
          opacity: num(item.opacity, def.opacity),
        });
      }
    }
    if (base[ori].onFoot.use) base[ori].hud.use = { ...base[ori].onFoot.use };
  }
  return base;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
function round2(v: number): number { return Math.round(v * 100) / 100; }
