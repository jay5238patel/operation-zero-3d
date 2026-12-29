import './touch-controls.css';
import type { PlayerInput, PlayerState } from '../player/PlayerController';
import type { ProfileLayout } from './ButtonLayoutDefaults';
import { applyPlacementToElement } from './ButtonLayoutStore';
import { createControlIcon } from './ControlIcons';
import { PlayerHUD } from './PlayerHUD';
import { VirtualJoystick } from './VirtualJoystick';

export interface FrameControlInput extends PlayerInput {
  lookDeltaX: number;
  lookDeltaY: number;
}

/** Coordinates camera drag look, virtual joystick, SVG action buttons, status HUD, and keyboard fallback. */
export class TouchControls {
  private readonly root: HTMLDivElement;
  private readonly lookZone: HTMLDivElement;
  private readonly actions: HTMLDivElement;
  private readonly hud: PlayerHUD;
  private readonly joystick: VirtualJoystick;

  private readonly sprintBtn: HTMLButtonElement;
  private readonly aimBtn: HTMLButtonElement;
  private readonly crouchBtn: HTMLButtonElement;
  private readonly proneBtn: HTMLButtonElement;
  private readonly jumpBtn: HTMLButtonElement;

  private readonly inputBuffer: FrameControlInput = {
    moveX: 0, moveY: 0, sprint: false, aiming: false,
    jumpPressed: false, crouchPressed: false, pronePressed: false,
    lookDeltaX: 0, lookDeltaY: 0,
  };

  private readonly keys = new Set<string>();
  private readonly cleanups: Array<() => void> = [];

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookDx = 0;
  private lookDy = 0;

  private sprintToggled = false;
  private aimToggled = false;
  private rightMouseAim = false;
  private jumpQueued = false;
  private crouchQueued = false;
  private proneQueued = false;

  private lastStance = '';
  private lastAimActive = false;
  private lastSprintActive = false;

  constructor(container: HTMLElement = document.body) {
    this.root = document.createElement('div');
    this.root.className = 'oz-controls';

    this.lookZone = document.createElement('div');
    this.lookZone.className = 'oz-look-zone';
    this.root.appendChild(this.lookZone);

    this.hud = new PlayerHUD(this.root);
    this.joystick = new VirtualJoystick(this.root);

    this.actions = document.createElement('div');
    this.actions.className = 'oz-actions';
    this.aimBtn = this.makeBtn('aim', 'Aim', 'oz-btn oz-btn--aim');
    this.sprintBtn = this.makeBtn('sprint', 'Sprint', 'oz-btn oz-btn--sprint');
    this.jumpBtn = this.makeBtn('jump', 'Jump', 'oz-btn oz-btn--jump');
    this.proneBtn = this.makeBtn('prone', 'Prone', 'oz-btn oz-btn--prone');
    this.crouchBtn = this.makeBtn('crouch', 'Crouch', 'oz-btn oz-btn--crouch');
    this.actions.append(this.aimBtn, this.sprintBtn, this.jumpBtn, this.proneBtn, this.crouchBtn);

    this.root.appendChild(this.actions);
    container.appendChild(this.root);
    this.bindEvents();
  }

  public applyLayout(layout: Readonly<ProfileLayout>): void {
    this.actions.classList.add('oz-actions--placed');
    applyPlacementToElement(this.joystick.element, layout.joystick);
    applyPlacementToElement(this.aimBtn, layout.aim);
    applyPlacementToElement(this.sprintBtn, layout.sprint);
    applyPlacementToElement(this.jumpBtn, layout.jump);
    applyPlacementToElement(this.proneBtn, layout.prone);
    applyPlacementToElement(this.crouchBtn, layout.crouch);
  }

  public getStatusElement(): HTMLElement { return this.hud.getStatusElement(); }

  public setOnFootVisible(visible: boolean): void {
    const disp = visible ? '' : 'none';
    this.joystick.element.style.display = disp;
    this.actions.style.display = disp;
    if (!visible) { this.sprintToggled = false; this.joystick.cancelAutoSprint(); this.joystick.reset(); }
  }

  public consumeInput(): FrameControlInput {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;

    const locked = this.joystick.autoSprintLocked;
    this.inputBuffer.moveX = this.joystick.active ? this.joystick.x : kbX !== 0 ? kbX : 0;
    this.inputBuffer.moveY = this.joystick.active ? this.joystick.y : kbY !== 0 ? kbY : locked ? 1 : 0;
    this.inputBuffer.sprint = locked || this.sprintToggled || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.inputBuffer.aiming = this.aimToggled || this.rightMouseAim;
    this.inputBuffer.jumpPressed = this.jumpQueued;
    this.inputBuffer.crouchPressed = this.crouchQueued;
    this.inputBuffer.pronePressed = this.proneQueued;
    this.inputBuffer.lookDeltaX = this.lookDx;
    this.inputBuffer.lookDeltaY = this.lookDy;

    this.jumpQueued = false;
    this.crouchQueued = false;
    this.proneQueued = false;
    this.lookDx = 0;
    this.lookDy = 0;
    return this.inputBuffer;
  }

  public get isLookDragging(): boolean { return this.lookPointerId !== null; }

  public updateHUD(state: PlayerState, vehicleKind?: 'car' | 'bike' | 'plane_ground' | 'plane_air' | null): void {
    this.hud.update(state, vehicleKind);

    if (state.stance !== this.lastStance) {
      this.lastStance = state.stance;
      this.crouchBtn.classList.toggle('oz-btn--active', state.stance === 'crouch');
      this.proneBtn.classList.toggle('oz-btn--active', state.stance === 'prone');
    }
    if (state.aiming !== this.lastAimActive) {
      this.lastAimActive = state.aiming;
      this.aimBtn.classList.toggle('oz-btn--active', state.aiming);
    }
    const sprintActive = state.sprinting && state.moving;
    if (sprintActive !== this.lastSprintActive) {
      this.lastSprintActive = sprintActive;
      this.sprintBtn.classList.toggle('oz-btn--active', sprintActive);
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.keys.clear();
    this.joystick.dispose();
    this.hud.dispose();
    this.root.remove();
  }

  private bindEvents(): void {
    this.listen(this.root, 'contextmenu', (e) => e.preventDefault());

    // Camera drag zone (independent pointerId + desktop right-click aim)
    this.listen(this.lookZone, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button === 2) this.rightMouseAim = true;
      if (this.lookPointerId !== null) return;
      e.preventDefault();
      this.lookPointerId = e.pointerId;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
      try {
        this.lookZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events without active pointer capture
      }
    });
    this.listen(this.lookZone, 'pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      e.preventDefault();
      this.lookDx += e.clientX - this.lookLastX;
      this.lookDy += e.clientY - this.lookLastY;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
    });
    const endLook = (e: PointerEvent): void => {
      if (e.pointerType === 'mouse' && e.button === 2) this.rightMouseAim = false;
      if (e.pointerId === this.lookPointerId) this.lookPointerId = null;
    };
    this.listen(this.lookZone, 'pointerup', endLook);
    this.listen(this.lookZone, 'pointercancel', endLook);
    this.listen(this.lookZone, 'lostpointercapture', endLook);

    this.bindBtn(this.aimBtn, () => { this.aimToggled = !this.aimToggled; });
    this.bindBtn(this.sprintBtn, () => {
      if (this.joystick.autoSprintLocked) { this.joystick.cancelAutoSprint(); this.sprintToggled = false; }
      else { this.sprintToggled = !this.sprintToggled; }
    });
    this.bindBtn(this.jumpBtn, () => { this.jumpQueued = true; });
    this.bindBtn(this.crouchBtn, () => { this.joystick.cancelAutoSprint(); this.sprintToggled = false; this.crouchQueued = true; });
    this.bindBtn(this.proneBtn, () => { this.joystick.cancelAutoSprint(); this.sprintToggled = false; this.proneQueued = true; });

    this.listen(window, 'keydown', (e) => {
      if (e.repeat && /^(Space|Key[CZXQF])$/.test(e.code)) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpQueued = true;
      else if (e.code === 'KeyS' || e.code === 'ArrowDown') this.joystick.cancelAutoSprint();
      else if (e.code === 'KeyC') { this.joystick.cancelAutoSprint(); this.sprintToggled = false; this.crouchQueued = true; }
      else if (e.code === 'KeyZ' || e.code === 'KeyX') { this.joystick.cancelAutoSprint(); this.sprintToggled = false; this.proneQueued = true; }
      else if (e.code === 'KeyQ' || e.code === 'KeyF') this.aimToggled = !this.aimToggled;
    });
    this.listen(window, 'keyup', (e) => { this.keys.delete(e.code); });

    const resetAll = (): void => {
      this.keys.clear();
      this.rightMouseAim = false;
      this.lookPointerId = null;
      this.sprintToggled = false;
      this.joystick.cancelAutoSprint();
      this.joystick.reset();
    };
    this.listen(window, 'blur', resetAll);
    this.listen(document, 'visibilitychange', () => { if (document.hidden) resetAll(); });
  }

  private bindBtn(button: HTMLButtonElement, onPress: () => void): void {
    this.listen(button, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onPress(); });
  }

  private listen<K extends keyof HTMLElementEventMap>(t: HTMLElement, type: K, fn: (ev: HTMLElementEventMap[K]) => void): void;
  private listen<K extends keyof WindowEventMap>(t: Window, type: K, fn: (ev: WindowEventMap[K]) => void): void;
  private listen<K extends keyof DocumentEventMap>(t: Document, type: K, fn: (ev: DocumentEventMap[K]) => void): void;
  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }

  private makeBtn(iconId: string, ariaLabel: string, className: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.setAttribute('aria-label', ariaLabel);
    b.title = ariaLabel;
    b.appendChild(createControlIcon(iconId));
    return b;
  }
}
