import './vehicle-controls.css';
import type { Gear, VehicleControlInput, VehicleSnapshot } from '../vehicles/VehicleTypes';
import { PROFILE_CONTROL_DEFS, type ProfileLayout } from './ButtonLayoutDefaults';
import { applyPlacementToElement } from './ButtonLayoutStore';
import { createControlIcon } from './ControlIcons';
import { el } from './LogbookBackupTab';

export interface VehicleControlsCallbacks {
  onToggleEngine: () => void;
  onSetGear: (gear: Gear) => void;
  onToggleHandbrake: () => void;
  onHorn: () => void;
  onExit: () => void;
}

const GEARS: readonly Gear[] = ['P', 'R', 'N', 'D'];

/** Live driving touch buttons wired to ButtonLayoutStore `car` profile + bottom-center Vehicle Dashboard. */
export class VehicleControlsUI {
  private readonly root: HTMLDivElement;
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly gearBtns = new Map<Gear, HTMLButtonElement>();
  private readonly speedNum: HTMLSpanElement;
  private readonly engineBtn: HTMLButtonElement;
  private readonly handbrakeBtn: HTMLButtonElement;
  private readonly hornBtn: HTMLButtonElement;
  private readonly callbacks: VehicleControlsCallbacks;
  private readonly cleanups: Array<() => void> = [];

  private readonly heldControls = new Set<string>();
  private readonly keys = new Set<string>();
  private readonly inputBuffer: VehicleControlInput = { steer: 0, gas: false, brake: false };
  private visible = false;
  private lastSpeed = -1;
  private lastEngineOn = false;
  private lastGear: Gear = 'P';
  private lastHandbrake = true;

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

    // Bottom-center Vehicle Dashboard directly above HP bar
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
      const gb = el('button', g === 'P' ? 'oz-veh-gear oz-veh-gear--active' : 'oz-veh-gear', g);
      gb.type = 'button';
      gb.setAttribute('data-gear', g);
      gb.setAttribute('aria-label', `Gear ${g}`);
      this.listen(gb, 'pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.callbacks.onSetGear(g);
      });
      this.gearBtns.set(g, gb);
      gearsWrap.appendChild(gb);
    }

    dash.append(speedWrap, this.engineBtn, gearsWrap);
    this.listen(dash, 'pointerdown', (e) => e.stopPropagation());
    this.root.appendChild(dash);
    container.appendChild(this.root);

    this.bindControls();
  }

  public applyLayout(layout: Readonly<ProfileLayout>): void {
    for (const [id, btn] of this.buttons) {
      applyPlacementToElement(btn, layout[id]);
    }
  }

  public setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.root.classList.toggle('oz-veh-hud--visible', visible);
    if (visible) {
      // Force full visual sync on next update() so entering car/bike always reflects true state
      this.lastSpeed = -1;
      this.lastEngineOn = !this.lastEngineOn;
      this.lastGear = '' as Gear;
      this.lastHandbrake = !this.lastHandbrake;
    } else {
      this.clearHeld();
    }
  }

  public consumeInput(): VehicleControlInput {
    let steer = 0;
    const left = this.heldControls.has('steerLeft') || this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.heldControls.has('steerRight') || this.keys.has('KeyD') || this.keys.has('ArrowRight');
    if (left) steer -= 1;
    if (right) steer += 1;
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
    if (snap.engineOn !== this.lastEngineOn) {
      this.lastEngineOn = snap.engineOn;
      this.engineBtn.textContent = snap.engineOn ? 'ENG ON' : 'ENG OFF';
      this.engineBtn.classList.toggle('oz-veh-eng--on', snap.engineOn);
    }
    if (snap.gear !== this.lastGear) {
      this.lastGear = snap.gear;
      for (const [g, btn] of this.gearBtns) btn.classList.toggle('oz-veh-gear--active', g === snap.gear);
    }
    if (snap.handbrake !== this.lastHandbrake) {
      this.lastHandbrake = snap.handbrake;
      this.handbrakeBtn.classList.toggle('oz-veh-btn--hb-on', snap.handbrake);
    }
    this.hornBtn.classList.toggle('oz-veh-btn--horn-pulse', snap.hornPulse > 0.1);
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.clearHeld();
    this.root.remove();
  }

  private bindControls(): void {
    const holdIds = ['steerLeft', 'steerRight', 'gas', 'brake'];
    for (let i = 0; i < holdIds.length; i += 1) {
      const id = holdIds[i];
      const btn = this.buttons.get(id)!;
      const isBrake = id === 'brake';
      const activeCls = isBrake ? 'oz-veh-btn--brake-active' : 'oz-veh-btn--active';
      const down = (e: Event): void => {
        const pe = e as PointerEvent;
        pe.preventDefault(); pe.stopPropagation();
        this.heldControls.add(id);
        btn.classList.add(activeCls);
        try { btn.setPointerCapture(pe.pointerId); } catch { /* ignore */ }
      };
      const up = (e: Event): void => {
        e.stopPropagation();
        this.heldControls.delete(id);
        btn.classList.remove(activeCls);
      };
      this.listen(btn, 'pointerdown', down);
      this.listen(btn, 'pointerup', up);
      this.listen(btn, 'pointercancel', up);
      this.listen(btn, 'lostpointercapture', up);
    }

    const bindTap = (btn: HTMLButtonElement, fn: () => void): void => {
      this.listen(btn, 'pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        fn();
      });
    };
    bindTap(this.engineBtn, () => this.callbacks.onToggleEngine());
    bindTap(this.handbrakeBtn, () => this.callbacks.onToggleHandbrake());
    bindTap(this.hornBtn, () => this.callbacks.onHorn());
    bindTap(this.buttons.get('exit')!, () => this.callbacks.onExit());

    this.listen(window, 'keydown', (e) => {
      if (!this.visible) return;
      const ke = e as KeyboardEvent;
      if (ke.code.startsWith('Arrow') || ke.code === 'Space') ke.preventDefault();
      this.keys.add(ke.code);
      if (ke.repeat) return;
      if (ke.code === 'KeyI') this.callbacks.onToggleEngine();
      else if (ke.code === 'Space') this.callbacks.onToggleHandbrake();
      else if (ke.code === 'KeyH') this.callbacks.onHorn();
      else if (ke.code === 'Digit1') this.callbacks.onSetGear('P');
      else if (ke.code === 'Digit2') this.callbacks.onSetGear('R');
      else if (ke.code === 'Digit3') this.callbacks.onSetGear('N');
      else if (ke.code === 'Digit4') this.callbacks.onSetGear('D');
    });
    this.listen(window, 'keyup', (e) => { this.keys.delete((e as KeyboardEvent).code); });
    this.listen(window, 'blur', () => this.clearHeld());
  }

  private clearHeld(): void {
    this.heldControls.clear();
    this.keys.clear();
    for (const btn of this.buttons.values()) {
      btn.classList.remove('oz-veh-btn--active', 'oz-veh-btn--brake-active');
    }
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
