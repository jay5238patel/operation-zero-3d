/** Self-contained multi-touch left-thumb virtual joystick with independent pointerId tracking. */
export class VirtualJoystick {
  public readonly element: HTMLDivElement;
  public x = 0;
  public y = 0;

  private readonly knob: HTMLDivElement;
  private readonly cleanups: Array<() => void> = [];
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private maxRadius = 40;
  private elementScale = 1;

  constructor(parent: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'oz-joystick';
    this.element.setAttribute('aria-label', 'Movement Joystick');

    this.knob = document.createElement('div');
    this.knob.className = 'oz-joystick__knob';
    this.element.appendChild(this.knob);
    parent.appendChild(this.element);

    this.listen('pointerdown', this.onDown);
    this.listen('pointermove', this.onMove);
    this.listen('pointerup', this.onEnd);
    this.listen('pointercancel', this.onEnd);
    this.listen('lostpointercapture', this.onEnd);
  }

  public get active(): boolean {
    return this.pointerId !== null;
  }

  public reset(): void {
    this.pointerId = null;
    this.x = 0;
    this.y = 0;
    this.element.classList.remove('oz-joystick--active');
    this.knob.style.transform = 'translate3d(0, 0, 0)';
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.element.remove();
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (this.pointerId !== null) return;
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
    if (e.pointerId === this.pointerId) this.reset();
  };

  private updateKnob(clientX: number, clientY: number): void {
    let dx = clientX - this.originX;
    let dy = clientY - this.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > this.maxRadius) {
      dx *= this.maxRadius / dist;
      dy *= this.maxRadius / dist;
    }
    this.x = dx / this.maxRadius;
    this.y = -dy / this.maxRadius;
    const s = this.elementScale || 1;
    this.knob.style.transform = `translate3d(${(dx / s).toFixed(1)}px, ${(dy / s).toFixed(1)}px, 0)`;
  }

  private listen(type: keyof HTMLElementEventMap, handler: (e: PointerEvent) => void): void {
    const fn = handler as EventListener;
    this.element.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => this.element.removeEventListener(type, fn));
  }
}
