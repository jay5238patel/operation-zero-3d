export interface ThrottleControlsRefs {
  readonly cluster: HTMLDivElement;
  readonly brakeBtn: HTMLButtonElement;
  readonly dispose: () => void;
}

/** Adds directional guide arrows inside the pitch/roll stick circle so mobile pilots see pull/push/bank clearly. */
export function attachStickGuideLabels(stick: HTMLElement): void {
  const specs: ReadonlyArray<[string, string]> = [
    ['oz-flt-guide--up', '▲ NOSE DN'],
    ['oz-flt-guide--dn', '▼ PULL UP'],
    ['oz-flt-guide--lt', '◀ BANK'],
    ['oz-flt-guide--rt', 'BANK ▶'],
  ];
  for (let i = 0; i < specs.length; i += 1) {
    const s = document.createElement('span');
    s.className = `oz-flt-guide ${specs[i][0]}`;
    s.textContent = specs[i][1];
    s.setAttribute('aria-hidden', 'true');
    stick.appendChild(s);
  }
}

/** Builds one-tap throttle quick buttons (MAX, +25%, -25%, 0%) and holdable wheel BRAKE button. */
export function createThrottleQuickControls(
  onSetThrottle: (value: number) => void,
  onStepThrottle: (delta: number) => void,
  onBrakeHold: (held: boolean) => void,
): ThrottleControlsRefs {
  const cluster = document.createElement('div');
  cluster.className = 'oz-flt-thr-btns';
  const cleanups: Array<() => void> = [];

  const listen = (el: HTMLElement, type: string, fn: EventListener): void => {
    el.addEventListener(type, fn, { passive: false });
    cleanups.push(() => el.removeEventListener(type, fn));
  };

  const makeQuick = (label: string, cls: string, aria: string, onTap: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `oz-flt-qbtn ${cls}`;
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    listen(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onTap(); });
    return b;
  };

  const maxBtn = makeQuick('MAX', 'oz-flt-qbtn--max', 'Set throttle to 100%', () => onSetThrottle(1));
  const upBtn = makeQuick('+25%', '', 'Increase throttle by 25%', () => onStepThrottle(0.25));
  const dnBtn = makeQuick('−25%', '', 'Decrease throttle by 25%', () => onStepThrottle(-0.25));
  const zeroBtn = makeQuick('0%', 'oz-flt-qbtn--zero', 'Set throttle to 0%', () => onSetThrottle(0));

  const brakeBtn = document.createElement('button');
  brakeBtn.type = 'button';
  brakeBtn.className = 'oz-flt-qbtn oz-flt-qbtn--brake';
  brakeBtn.textContent = 'BRAKE';
  brakeBtn.setAttribute('aria-label', 'Hold wheel brake');
  listen(brakeBtn, 'pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onBrakeHold(true);
    brakeBtn.classList.add('oz-flt-btn--active');
  });
  const endBrake = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    onBrakeHold(false);
    brakeBtn.classList.remove('oz-flt-btn--active');
  };
  listen(brakeBtn, 'pointerup', endBrake);
  listen(brakeBtn, 'pointercancel', endBrake);
  listen(brakeBtn, 'pointerleave', endBrake);

  cluster.append(maxBtn, upBtn, dnBtn, zeroBtn, brakeBtn);
  return {
    cluster,
    brakeBtn,
    dispose: () => {
      for (let i = 0; i < cleanups.length; i += 1) cleanups[i]();
      cleanups.length = 0;
      cluster.remove();
    },
  };
}
