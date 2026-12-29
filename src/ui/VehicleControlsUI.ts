import './vehicle-controls.css';
import type { DriveTier, Gear, VehicleControlInput, VehicleSnapshot } from '../vehicles/VehicleTypes';
import { PROFILE_CONTROL_DEFS, type ProfileLayout } from './ButtonLayoutDefaults';
import { applyPlacementToElement } from './ButtonLayoutStore';
import { createControlIcon } from './ControlIcons';
import { el } from './LogbookBackupTab';

export interface VehicleControlsCallbacks {
  onToggleEngine: () => void;
  onToggleLights: () => void;
  onSetGear: (gear: Gear) => void;
  onShiftTier: (delta: number) => void;
  onToggleHandbrake: () => void;
  onHorn: () => void;
  onExit: () => void;
}

const GEARS: readonly Gear[] = ['P', 'R', 'N', 'D'];

/** Live driving touch buttons wired to ButtonLayoutStore `car` profile + D1-D5 Vehicle Dashboard. */
export class VehicleControlsUI {
  private readonly root: HTMLDivElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly gearBtns = new Map<Gear, HTMLButtonElement>();
  private readonly speedNum: HTMLSpanElement;
  private readonly engineBtn: HTMLButtonElement;
  private readonly handbrakeBtn: HTMLButtonElement;
  private readonly hornBtn: HTMLButtonElement;
  private readonly lightsBtn: HTMLButtonElement;
  private readonly exitBtn: HTMLButtonElement;
  private readonly tierDownBtn: HTMLButtonElement;
  private readonly tierUpBtn: HTMLButtonElement;
  private readonly callbacks: VehicleControlsCallbacks;
  private readonly cleanups: Array<() => void> = [];

  private readonly heldControls = new Set<string>();
  private readonly keys = new Set<string>();
  private readonly inputBuffer: VehicleControlInput = { steer: 0, gas: false, brake: false };
  private visible = false;
  private canExit = true;
  private lastSpeed = -1;
  private lastEngineOn: boolean | null = null;
  private lastGear: Gear = 'P';
  private lastTier: DriveTier = 1;
  private lastHandbrake: boolean | null = null;
  private lastLightsOn: boolean | null = null;
  private lastCanExit: boolean | null = null;

  constructor(container: HTMLElement, callbacks: VehicleControlsCallbacks) {
    this.callbacks = callbacks;
    this.root = el('div', 'oz-veh-hud');
    this.root.setAttribute('aria-label', 'Vehicle Driving Controls');

    const defs = PROFILE_CONTROL_DEFS.car;
    for (let i = 0; i < defs.length; i += 1) {
      const def = defs[i];
      const cls = def.shape === 'paddle'
        ? 'oz-veh-btn oz-veh-btn--paddle'
        : def.id === 'exit'
          ? 'oz-veh-btn oz-veh-btn--circle oz-veh-btn--exit'
          : 'oz-veh-btn oz-veh-btn--circle';
      const btn = el('button', cls);
      btn.type = 'button';
      btn.style.width = `${def.w}px`;
      btn.style.height = `${def.h}px`;
      btn.setAttribute('aria-label', def.label);
      btn.setAttribute('data-veh-ctrl', def.id);
      btn.append(createControlIcon(def.icon), el('span', 'oz-veh-btn__lbl', def.label));
      this.buttons.set(def.id, btn);
      this.root.appendChild(btn);
    }

    this.handbrakeBtn = this.buttons.get('handbrake')!;
    this.handbrakeBtn.classList.add('oz-veh-btn--hb-on');
    this.hornBtn = this.buttons.get('horn')!;
    this.lightsBtn = this.buttons.get('lights')!;
    this.exitBtn = this.buttons.get('exit')!;

    // Bottom-center Vehicle Dashboard directly above HP bar: [speed] [ENG] [P R N D1] [- +]
    const dash = el('div', 'oz-veh-dash');
    const speedWrap = el('div', 'oz-veh-speed');
    this.speedNum = el('span', 'oz-veh-speed__num', '0');
    speedWrap.append(this.speedNum, el('span', 'oz-veh-speed__unit', 'km/h'));

    this.engineBtn = el('button', 'oz-veh-eng', 'ENG OFF');
    this.engineBtn.type = 'button';
    this.engineBtn.setAttribute('aria-label', 'Toggle engine ignition');

    const gearsWrap = el('div', 'oz-veh-gears');
    for (let i = 0; i < GEARS.length; i += 1) {
      const g = GEARS[i];
      const cls = g === 'P' ? 'oz-veh-gear oz-veh-gear--active' : g === 'D' ? 'oz-veh-gear oz-veh-gear--drive' : 'oz-veh-gear';
      const gb = el('button', cls, g === 'D' ? 'D1' : g);
      gb.type = 'button';
      gb.setAttribute('data-gear', g);
      gb.setAttribute('aria-label', g === 'D' ? 'Drive gear and cycle D1 to D5' : `Gear ${g}`);
      this.listen(gb, 'pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.callbacks.onSetGear(g);
      });
      this.gearBtns.set(g, gb);
      gearsWrap.appendChild(gb);
    }

    const tierWrap = el('div', 'oz-veh-tiers');
    this.tierDownBtn = el('button', 'oz-veh-tier-btn', '−');
    this.tierDownBtn.type = 'button';
    this.tierDownBtn.setAttribute('data-tier-step', '-1');
    this.tierDownBtn.setAttribute('aria-label', 'Lower drive speed limit');
    this.tierUpBtn = el('button', 'oz-veh-tier-btn', '+');
    this.tierUpBtn.type = 'button';
    this.tierUpBtn.setAttribute('data-tier-step', '1');
    this.tierUpBtn.setAttribute('aria-label', 'Raise drive speed limit');
    tierWrap.append(this.tierDownBtn, this.tierUpBtn);

    dash.append(speedWrap, this.engineBtn, gearsWrap, tierWrap);
    this.listen(dash, 'pointerdown', (e) => e.stopPropagation());
    this.root.appendChild(dash);
    container.appendChild(this.root);
    this.bindControls();
  }

  public applyLayout(layout: Readonly<ProfileLayout>): void {
    for (const [id, btn] of this.buttons) applyPlacementToElement(btn, layout[id]);
  }

  public setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.root.classList.toggle('oz-veh-hud--visible', visible);
    if (visible) {
      this.lastSpeed = -1; this.lastEngineOn = null;
      this.lastGear = '' as Gear; this.lastTier = 0 as DriveTier;
      this.lastHandbrake = null; this.lastLightsOn = null;
      this.lastCanExit = null;
    } else {
      this.clearHeld();
    }
  }

  public consumeInput(): VehicleControlInput {
    let steer = 0;
    if (this.heldControls.has('steerLeft') || this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.heldControls.has('steerRight') || this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    this.inputBuffer.steer = steer;
    this.inputBuffer.gas = this.heldControls.has('gas') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
    this.inputBuffer.brake = this.heldControls.has('brake') || this.keys.has('KeyS') || this.keys.has('ArrowDown');
    return this.inputBuffer;
  }

  public update(snap: Readonly<VehicleSnapshot>): void {
    if (!this.visible) return;
    if (snap.speedKmh !== this.lastSpeed) {
      this.lastSpeed = snap.speedKmh;
      this.speedNum.textContent = String(snap.speedKmh);
    }
    const nextCanExit = snap.speedKmh === 0 && Math.abs(snap.speedMs) * 3.6 < 0.5;
    if (nextCanExit !== this.lastCanExit) {
      this.lastCanExit = nextCanExit;
      this.canExit = nextCanExit;
      this.exitBtn.classList.toggle('oz-veh-btn--exit-hidden', !nextCanExit);
      this.exitBtn.setAttribute('aria-hidden', String(!nextCanExit));
    }
    if (snap.engineOn !== this.lastEngineOn) {
      this.lastEngineOn = snap.engineOn;
      this.engineBtn.textContent = snap.engineOn ? 'ENG ON' : 'ENG OFF';
      this.engineBtn.classList.toggle('oz-veh-eng--on', snap.engineOn);
    }
    if (snap.gear !== this.lastGear || snap.driveTier !== this.lastTier) {
      this.lastGear = snap.gear;
      this.lastTier = snap.driveTier;
      for (const [g, btn] of this.gearBtns) btn.classList.toggle('oz-veh-gear--active', g === snap.gear);
      const dBtn = this.gearBtns.get('D');
      if (dBtn) dBtn.textContent = `D${snap.driveTier}`;
      const inDrive = snap.gear === 'D';
      this.tierDownBtn.disabled = !inDrive || snap.driveTier <= 1;
      this.tierUpBtn.disabled = !inDrive || snap.driveTier >= 5;
    }
    if (snap.handbrake !== this.lastHandbrake) {
      this.lastHandbrake = snap.handbrake;
      this.handbrakeBtn.classList.toggle('oz-veh-btn--hb-on', snap.handbrake);
    }
    if (snap.lightsOn !== this.lastLightsOn) {
      this.lastLightsOn = snap.lightsOn;
      this.lightsBtn.classList.toggle('oz-veh-btn--lights-on', snap.lightsOn);
    }
    this.hornBtn.classList.toggle('oz-veh-btn--horn-pulse', snap.hornPulse > 0.1);
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0; this.clearHeld(); this.root.remove();
  }

  private bindControls(): void {
    for (const id of ['steerLeft', 'steerRight', 'gas', 'brake'] as const) {
      const btn = this.buttons.get(id)!;
      const activeCls = id === 'brake' ? 'oz-veh-btn--brake-active' : 'oz-veh-btn--active';
      const down = (e: Event): void => {
        const pe = e as PointerEvent; pe.preventDefault(); pe.stopPropagation();
        this.heldControls.add(id); btn.classList.add(activeCls);
        try { btn.setPointerCapture(pe.pointerId); } catch { /* ignore */ }
      };
      const up = (e: Event): void => {
        e.stopPropagation(); this.heldControls.delete(id); btn.classList.remove(activeCls);
      };
      for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(btn, evt, up);
      this.listen(btn, 'pointerdown', down);
    }
    const tap = (btn: HTMLButtonElement, fn: () => void): void => {
      this.listen(btn, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    };
    tap(this.engineBtn, () => this.callbacks.onToggleEngine());
    tap(this.handbrakeBtn, () => this.callbacks.onToggleHandbrake());
    tap(this.hornBtn, () => this.callbacks.onHorn());
    tap(this.lightsBtn, () => this.callbacks.onToggleLights());
    tap(this.tierDownBtn, () => this.callbacks.onShiftTier(-1));
    tap(this.tierUpBtn, () => this.callbacks.onShiftTier(1));
    tap(this.exitBtn, () => { if (this.canExit) this.callbacks.onExit(); });

    const keyActions: Record<string, () => void> = {
      KeyI: () => this.callbacks.onToggleEngine(), KeyL: () => this.callbacks.onToggleLights(),
      Space: () => this.callbacks.onToggleHandbrake(), KeyH: () => this.callbacks.onHorn(),
      Digit1: () => this.callbacks.onSetGear('P'), Digit2: () => this.callbacks.onSetGear('R'),
      Digit3: () => this.callbacks.onSetGear('N'), Digit4: () => this.callbacks.onSetGear('D'),
      Minus: () => this.callbacks.onShiftTier(-1), BracketLeft: () => this.callbacks.onShiftTier(-1),
      Equal: () => this.callbacks.onShiftTier(1), BracketRight: () => this.callbacks.onShiftTier(1),
    };
    this.listen(window, 'keydown', (e) => {
      if (!this.visible) return;
      const ke = e as KeyboardEvent;
      if (ke.code.startsWith('Arrow') || ke.code === 'Space') ke.preventDefault();
      this.keys.add(ke.code);
      if (!ke.repeat) keyActions[ke.code]?.();
    });
    this.listen(window, 'keyup', (e) => { this.keys.delete((e as KeyboardEvent).code); });
    this.listen(window, 'blur', () => this.clearHeld());
  }

  private clearHeld(): void {
    this.heldControls.clear(); this.keys.clear();
    for (const btn of this.buttons.values()) btn.classList.remove('oz-veh-btn--active', 'oz-veh-btn--brake-active');
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
