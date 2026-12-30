import './flight-hud.css';
import type { PlaneControlInput, PlaneSnapshot } from '../vehicles/PlanePhysics';
import type { ProfileLayout } from './ButtonLayoutDefaults';
import { applyPlacementToElement } from './ButtonLayoutStore';
import { createControlIcon } from './ControlIcons';
import { attachStickGuideLabels, createThrottleQuickControls, type ThrottleControlsRefs } from './ThrottleButtonsHelper';

export interface FlightControlsCallbacks {
  onCycleFlaps: () => void;
  onToggleGear: () => void;
  onToggleLights: () => void;
  onOpenCockpit: () => void;
  onExit: () => void;
  isBlocked?: () => boolean;
}

/** Live aeroplane HUD wired to ButtonLayoutStore `aeroplane` profile + quick throttle/brake + rotate cue. */
export class FlightControlsUI {
  private readonly root = document.createElement('div');
  private readonly stick = document.createElement('div');
  private readonly stickKnob = document.createElement('div');
  private readonly throttleEl = document.createElement('div');
  private readonly throttleFill = document.createElement('div');
  private readonly throttleVal = document.createElement('span');
  private readonly quickCtrls: ThrottleControlsRefs;
  private readonly yawLBtn: HTMLButtonElement;
  private readonly yawRBtn: HTMLButtonElement;
  private readonly flapsBtn: HTMLButtonElement;
  private readonly flapsLbl: HTMLSpanElement;
  private readonly gearBtn: HTMLButtonElement;
  private readonly gearLbl: HTMLSpanElement;
  private readonly lightsBtn: HTMLButtonElement;
  private readonly exitBtn: HTMLButtonElement;
  private readonly cockpitPill = document.createElement('button');
  private readonly warnBanner = document.createElement('div');
  private readonly chips: Record<'kts' | 'alt' | 'vs' | 'flaps' | 'gear' | 'eng', HTMLSpanElement>;

  private readonly keys = new Set<string>();
  private readonly cleanups: Array<() => void> = [];
  private stickX = 0; // roll [-1..1]
  private stickY = 0; // pitch [-1..1], positive = pull back (nose up)
  private throttleOverride: number | null = null;
  private throttleStepDelta = 0;
  private yawLHeld = false;
  private yawRHeld = false;
  private brakeHeld = false;
  private visible = false;
  private lastHudKey = '';
  private readonly cb: FlightControlsCallbacks;

  constructor(container: HTMLElement, cb: FlightControlsCallbacks) {
    this.cb = cb;
    this.root.className = 'oz-flight-hud';

    this.stick.className = 'oz-flt-stick';
    attachStickGuideLabels(this.stick);
    this.stickKnob.className = 'oz-flt-stick__knob';
    this.stick.appendChild(this.stickKnob);

    this.throttleEl.className = 'oz-flt-throttle';
    this.throttleFill.className = 'oz-flt-throttle__fill';
    const tLbl = document.createElement('span'); tLbl.className = 'oz-flt-throttle__lbl'; tLbl.textContent = 'THR';
    this.throttleVal.className = 'oz-flt-throttle__val'; this.throttleVal.textContent = '0%';
    this.throttleEl.append(this.throttleFill, tLbl, this.throttleVal);
    this.quickCtrls = createThrottleQuickControls(
      (v) => { this.throttleOverride = v; this.throttleStepDelta = 0; },
      (d) => { this.throttleStepDelta += d; },
      (held) => { this.brakeHeld = held; },
    );

    this.yawLBtn = this.makeBtn('yawLeft', 'YAW L', 'Yaw Left');
    this.yawRBtn = this.makeBtn('yawRight', 'YAW R', 'Yaw Right');
    const fObj = this.makeBtnWithLbl('flaps', '0°', 'Cycle Flaps'); this.flapsBtn = fObj.btn; this.flapsLbl = fObj.lbl;
    const gObj = this.makeBtnWithLbl('gearDown', 'DN', 'Toggle Gear'); this.gearBtn = gObj.btn; this.gearLbl = gObj.lbl;
    this.lightsBtn = this.makeBtn('headlight', 'LIGHT', 'Aircraft Lights');
    this.exitBtn = this.makeBtn('exit', 'EXIT', 'Exit Aircraft');
    this.exitBtn.classList.add('oz-flt-btn--exit');

    const strip = document.createElement('div'); strip.className = 'oz-flt-strip';
    this.chips = {
      kts: this.addChip(strip, 'KTS', '0'), alt: this.addChip(strip, 'FT', '0'),
      vs: this.addChip(strip, '°', '0'), flaps: this.addChip(strip, 'FLP', '0°'),
      gear: this.addChip(strip, 'GR', 'DN'), eng: this.addChip(strip, 'ENG', 'OFF'),
    };
    this.cockpitPill.type = 'button'; this.cockpitPill.className = 'oz-flt-cockpit-pill'; this.cockpitPill.textContent = 'COCKPIT';
    strip.appendChild(this.cockpitPill);

    this.warnBanner.className = 'oz-flt-warn'; this.warnBanner.setAttribute('role', 'alert');
    this.root.append(
      this.stick, this.throttleEl, this.quickCtrls.cluster, this.yawLBtn, this.yawRBtn,
      this.flapsBtn, this.gearBtn, this.lightsBtn, this.exitBtn, strip, this.warnBanner,
    );
    container.appendChild(this.root);
    this.bindEvents();
  }

  public applyLayout(layout: Readonly<ProfileLayout>): void {
    applyPlacementToElement(this.stick, layout.flightStick);
    applyPlacementToElement(this.throttleEl, layout.throttle);
    applyPlacementToElement(this.yawLBtn, layout.yawLeft);
    applyPlacementToElement(this.yawRBtn, layout.yawRight);
    applyPlacementToElement(this.flapsBtn, layout.flaps);
    applyPlacementToElement(this.gearBtn, layout.gear);
    applyPlacementToElement(this.lightsBtn, layout.lights ?? { x: 11, y: 41, scale: 1, opacity: 0.9 });
    applyPlacementToElement(this.exitBtn, layout.exit);
  }

  public setVisible(show: boolean): void {
    this.visible = show; this.lastHudKey = '';
    this.root.classList.toggle('oz-flight-hud--visible', show);
    if (!show) { this.resetInput(); this.warnBanner.classList.remove('oz-flt-warn--visible', 'oz-flt-warn--rotate'); }
  }

  public consumeThrottleOverride(): number | null {
    const v = this.throttleOverride; this.throttleOverride = null; return v;
  }

  public consumeThrottleStep(): number {
    const d = this.throttleStepDelta; this.throttleStepDelta = 0; return d;
  }

  public consumeInput(): PlaneControlInput {
    const kPitch = (this.keys.has('KeyS') ? 1 : 0) - (this.keys.has('KeyW') ? 1 : 0);
    const kRoll = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const kYaw = (this.keys.has('KeyE') ? 1 : 0) - (this.keys.has('KeyQ') ? 1 : 0);
    const thrDelta = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
    return {
      pitch: Math.abs(this.stickY) > 0.04 ? this.stickY : kPitch,
      roll: Math.abs(this.stickX) > 0.04 ? this.stickX : kRoll,
      yaw: this.yawRHeld ? 1 : this.yawLHeld ? -1 : kYaw,
      throttleDelta: thrDelta,
      brake: this.brakeHeld || this.keys.has('Space'),
    };
  }

  public update(s: Readonly<PlaneSnapshot>, canExit: boolean): void {
    if (!this.visible) return;
    const thrPct = Math.round(s.throttle * 100);
    const rotateKts = s.flapsDeg >= 30 ? 36 : s.flapsDeg >= 15 ? 40 : 48;
    const readyRotate = !s.airborne && s.ignitionRunning && !s.parkingBrake && s.knots >= rotateKts - 2;
    const warnText = s.stallWarning ? 'STALL WARNING · PITCH DOWN'
      : s.boundaryWarning ? 'AIRSPACE BOUNDARY · TURN BACK'
        : readyRotate ? 'ROTATE! PULL STICK DOWN' : '';
    const isRotateCue = !s.stallWarning && !s.boundaryWarning && readyRotate;
    const key = `${s.knots}|${s.altitudeFt}|${s.pitchDeg}|${s.flapsDeg}|${s.gearDown}|${s.ignitionRunning}|${thrPct}|${s.lightsOn}|${canExit}|${warnText}|${s.airborne}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.chips.kts.textContent = String(s.knots);
    this.chips.alt.textContent = String(s.altitudeFt);
    this.chips.vs.textContent = `${s.pitchDeg >= 0 ? '+' : ''}${s.pitchDeg}`;
    this.chips.flaps.textContent = `${s.flapsDeg}°`; this.flapsLbl.textContent = `${s.flapsDeg}°`;
    this.flapsBtn.classList.toggle('oz-flt-btn--amber', s.flapsDeg > 0);
    this.chips.gear.textContent = s.gearDown ? 'DN' : 'UP';
    this.chips.gear.className = s.gearDown ? 'oz-flt-chip--ok' : 'oz-flt-chip--warn';
    this.gearLbl.textContent = s.gearDown ? 'DN' : 'UP';
    this.gearBtn.classList.toggle('oz-flt-btn--active', s.gearDown);
    this.chips.eng.textContent = s.ignitionRunning ? `${Math.round(s.rpm)}` : 'OFF';
    this.chips.eng.className = s.ignitionRunning ? 'oz-flt-chip--ok' : 'oz-flt-chip--off';
    this.lightsBtn.classList.toggle('oz-flt-btn--lights-on', s.lightsOn);
    this.throttleFill.style.height = `${thrPct}%`; this.throttleVal.textContent = `${thrPct}%`;
    this.exitBtn.classList.toggle('oz-flt-btn--hidden', !canExit);
    this.cockpitPill.style.display = s.airborne ? 'none' : 'inline-flex';
    this.warnBanner.textContent = warnText;
    this.warnBanner.classList.toggle('oz-flt-warn--visible', warnText !== '');
    this.warnBanner.classList.toggle('oz-flt-warn--rotate', isRotateCue);
  }

  public dispose(): void {
    this.quickCtrls.dispose();
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0; this.root.remove();
  }

  private bindEvents(): void {
    const bindDrag = (el: HTMLElement, onMove: (e: PointerEvent) => void, onEnd?: () => void): void => {
      let ptrId: number | null = null;
      this.listen(el, 'pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); ptrId = e.pointerId;
        try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        onMove(e);
      });
      this.listen(el, 'pointermove', (e) => { if (e.pointerId === ptrId) { e.preventDefault(); e.stopPropagation(); onMove(e); } });
      const end = (e: PointerEvent) => { if (e.pointerId === ptrId) { ptrId = null; onEnd?.(); } };
      this.listen(el, 'pointerup', end); this.listen(el, 'pointercancel', end); this.listen(el, 'lostpointercapture', end);
    };
    bindDrag(this.stick, (e) => {
      const r = this.stick.getBoundingClientRect();
      const maxR = Math.max(18, r.width * 0.36);
      const dx = Math.max(-maxR, Math.min(maxR, e.clientX - (r.left + r.width * 0.5)));
      const dy = Math.max(-maxR, Math.min(maxR, e.clientY - (r.top + r.height * 0.5)));
      this.stickX = dx / maxR; this.stickY = dy / maxR;
      this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    }, () => { this.stickX = 0; this.stickY = 0; this.stickKnob.style.transform = ''; });
    bindDrag(this.throttleEl, (e) => {
      const r = this.throttleEl.getBoundingClientRect();
      this.throttleOverride = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / Math.max(1, r.height)));
    });
    const hold = (b: HTMLButtonElement, fn: (on: boolean) => void) => {
      this.listen(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(true); b.classList.add('oz-flt-btn--active'); });
      const off = () => { fn(false); b.classList.remove('oz-flt-btn--active'); };
      this.listen(b, 'pointerup', off); this.listen(b, 'pointercancel', off); this.listen(b, 'pointerleave', off);
    };
    hold(this.yawLBtn, (on) => { this.yawLHeld = on; }); hold(this.yawRBtn, (on) => { this.yawRHeld = on; });
    this.tap(this.flapsBtn, () => this.cb.onCycleFlaps()); this.tap(this.gearBtn, () => this.cb.onToggleGear());
    this.tap(this.lightsBtn, () => this.cb.onToggleLights()); this.tap(this.cockpitPill, () => this.cb.onOpenCockpit());
    this.tap(this.exitBtn, () => this.cb.onExit());

    this.listen(window, 'keydown', (e) => {
      if (!this.visible) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (this.cb.isBlocked?.()) { this.keys.clear(); return; }
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyG') this.cb.onToggleGear();
      else if (e.code === 'KeyV') this.cb.onCycleFlaps();
      else if (e.code === 'KeyL') this.cb.onToggleLights();
      else if (e.code === 'KeyC') this.cb.onOpenCockpit();
    });
    this.listen(window, 'keyup', (e) => { this.keys.delete(e.code); });
    this.listen(window, 'blur', () => this.resetInput());
  }

  private resetInput(): void {
    this.keys.clear(); this.brakeHeld = false;
    this.stickX = 0; this.stickY = 0; this.stickKnob.style.transform = '';
    this.yawLHeld = false; this.yawRHeld = false; this.throttleStepDelta = 0;
    this.quickCtrls.brakeBtn.classList.remove('oz-flt-btn--active');
  }

  private addChip(parent: HTMLElement, key: string, val: string): HTMLSpanElement {
    const w = document.createElement('span'); w.className = 'oz-flt-chip';
    const k = document.createElement('span'); k.className = 'oz-flt-chip__k'; k.textContent = key;
    const v = document.createElement('span'); v.textContent = val;
    w.append(k, v); parent.appendChild(w); return v;
  }
  private makeBtn(icon: string, lbl: string, aria: string): HTMLButtonElement { return this.makeBtnWithLbl(icon, lbl, aria).btn; }
  private makeBtnWithLbl(icon: string, lbl: string, aria: string) {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'oz-flt-btn';
    btn.style.width = '48px'; btn.style.height = '48px'; btn.setAttribute('aria-label', aria);
    const l = document.createElement('span'); l.className = 'oz-flt-btn__lbl'; l.textContent = lbl;
    btn.append(createControlIcon(icon), l); return { btn, lbl: l };
  }
  private tap(b: HTMLButtonElement, fn: () => void): void { this.listen(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); }
  private listen<K extends keyof HTMLElementEventMap>(t: HTMLElement, type: K, fn: (ev: HTMLElementEventMap[K]) => void): void;
  private listen<K extends keyof WindowEventMap>(t: Window, type: K, fn: (ev: WindowEventMap[K]) => void): void;
  private listen(t: EventTarget, type: string, fn: EventListener): void { t.addEventListener(type, fn, { passive: false }); this.cleanups.push(() => t.removeEventListener(type, fn)); }
}
