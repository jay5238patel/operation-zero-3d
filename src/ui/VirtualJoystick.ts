import { createControlIcon } from './ControlIcons';

/** Self-contained multi-touch left-thumb virtual joystick with BGMI-style Auto-Sprint Lock tab directly above it. */
export class VirtualJoystick {
  public readonly element: HTMLDivElement;
  public x = 0;
  public y = 0;
  public autoSprintLocked = false;

  private readonly knob: HTMLDivElement;
  private readonly lockTab: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private maxRadius = 40;
  private elementScale = 1;
  private readyToLock = false;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'oz-joystick';
    this.element.setAttribute('aria-label', 'Movement Joystick');

    this.lockTab = document.createElement('button');
    this.lockTab.type = 'button';
    this.lockTab.className = 'oz-sprint-lock';
    this.lockTab.setAttribute('aria-label', 'Auto-Sprint Lock');
    this.lockTab.title = 'Slide up to lock sprint (tap to cancel)';
    this.lockTab.appendChild(createControlIcon('sprintLock', 'oz-sprint-lock__icon'));
    this.element.appendChild(this.lockTab);

    this.knob = document.createElement('div');
    this.knob.className = 'oz-joystick__knob';
    this.element.appendChild(this.knob);
    parent.appendChild(this.element);

    this.listen(this.lockTab, 'pointerdown', this.onLockTap);
    this.listen(this.element, 'pointerdown', this.onDown);
    this.listen(this.element, 'pointermove', this.onMove);
    this.listen(this.element, 'pointerup', this.onEnd);
    this.listen(this.element, 'pointercancel', this.onEnd);
    this.listen(this.element, 'lostpointercapture', this.onEnd);
  }

  public get active(): boolean {
    return this.pointerId !== null;
  }

  public cancelAutoSprint(): void {
    if (!this.autoSprintLocked && !this.readyToLock) return;
    this.autoSprintLocked = false;
    this.readyToLock = false;
    this.syncLockClasses();
    if (this.pointerId === null) {
      this.x = 0;
      this.y = 0;
      this.knob.style.transform = 'translate3d(0, 0, 0)';
    }
  }

  public reset(): void {
    this.pointerId = null;
    this.readyToLock = false;
    this.element.classList.remove('oz-joystick--active');
    if (this.autoSprintLocked) {
      this.x = 0;
      this.y = 1;
      const offsetY = -this.maxRadius * 0.92 / (this.elementScale || 1);
      this.knob.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    } else {
      this.x = 0;
      this.y = 0;
      this.knob.style.transform = 'translate3d(0, 0, 0)';
    }
    this.syncLockClasses();
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.element.remove();
  }

  private readonly onLockTap = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (this.autoSprintLocked) {
      this.cancelAutoSprint();
    } else {
      this.autoSprintLocked = true;
      this.x = 0;
      this.y = 1;
      this.elementScale = this.element.offsetWidth > 0 ? this.element.getBoundingClientRect().width / this.element.offsetWidth : 1;
      this.maxRadius = this.element.getBoundingClientRect().width * 0.34 || 36;
      const offsetY = (-this.maxRadius * 0.92) / (this.elementScale || 1);
      this.knob.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
      this.syncLockClasses();
    }
  };

  private readonly onDown = (e: PointerEvent): void => {
    if (this.pointerId !== null || e.target === this.lockTab || this.lockTab.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopPropagation();
    this.pointerId = e.pointerId;
    try {
      this.element.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    const rect = this.element.getBoundingClientRect();
    this.elementScale = this.element.offsetWidth > 0 ? rect.width / this.element.offsetWidth : 1;
    this.originX = rect.left + rect.width * 0.5;
    this.originY = rect.top + rect.height * 0.5;
    this.maxRadius = rect.width * 0.34;
    this.element.classList.add('oz-joystick--active');
    this.updateKnob(e.clientX, e.clientY);
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    e.preventDefault();
    this.updateKnob(e.clientX, e.clientY);
  };

  private readonly onEnd = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    if (this.readyToLock) {
      this.autoSprintLocked = true;
    }
    this.reset();
  };

  private updateKnob(clientX: number, clientY: number): void {
    const rawDx = clientX - this.originX;
    const rawDy = clientY - this.originY;
    const dist = Math.hypot(rawDx, rawDy);

    // BGMI-style Auto-Sprint Lock zone: slide straight up past the outer ring
    const upwardLockZone = rawDy <= -this.maxRadius * 1.12 && Math.abs(rawDx) <= this.maxRadius * 0.72;
    this.readyToLock = upwardLockZone;
    if (upwardLockZone) {
      this.autoSprintLocked = true;
    } else if (this.autoSprintLocked && rawDy > -this.maxRadius * 0.45) {
      this.autoSprintLocked = false;
    }
    this.syncLockClasses();

    let dx = rawDx;
    let dy = rawDy;
    if (dist > this.maxRadius) {
      dx *= this.maxRadius / dist;
      dy *= this.maxRadius / dist;
    }
    this.x = dx / this.maxRadius;
    this.y = -dy / this.maxRadius;
    const s = this.elementScale || 1;
    this.knob.style.transform = `translate3d(${(dx / s).toFixed(1)}px, ${(dy / s).toFixed(1)}px, 0)`;
  }

  private syncLockClasses(): void {
    this.lockTab.classList.toggle('oz-sprint-lock--ready', this.readyToLock && !this.autoSprintLocked);
    this.lockTab.classList.toggle('oz-sprint-lock--locked', this.autoSprintLocked);
    this.lockTab.setAttribute('aria-pressed', String(this.autoSprintLocked));
    this.element.classList.toggle('oz-joystick--locked', this.autoSprintLocked);
  }

  private listen(target: EventTarget, type: string, handler: (e: PointerEvent) => void): void {
    const fn = handler as EventListener;
    target.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => target.removeEventListener(type, fn));
  }
}
