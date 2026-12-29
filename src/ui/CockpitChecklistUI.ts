import '../training/driving/driving-school.css';
import './flight-hud.css';
import { CHECKLIST_STEPS, type PlaneController } from '../vehicles/PlaneController';
import { el } from './LogbookBackupTab';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Interactive 7-step Pre-Flight Cockpit Checklist modal supporting Guided highlights and Unassisted Exam mode. */
export class CockpitChecklistUI {
  private readonly plane: PlaneController;
  private readonly overlay: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly feedbackEl: HTMLDivElement;
  private readonly cleanups: Array<() => void> = [];
  private openState = false;
  private guided = true;

  constructor(container: HTMLElement, plane: PlaneController) {
    this.plane = plane;
    this.overlay = el('div', 'oz-ds-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Pre-Flight Cockpit Checklist');

    const modal = el('div', 'oz-ds-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    titleWrap.append(
      el('div', 'oz-logbook__title', 'Cockpit Pre-Flight'),
      el('div', 'oz-logbook__subtitle', 'Execute 7-Step Engine Startup Sequence'),
    );
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close cockpit checklist');
    header.append(titleWrap, this.closeBtn);

    this.body = el('div', 'oz-ds-body');
    this.feedbackEl = el('div', 'oz-ck-feedback', '');
    modal.append(header, this.body);
    this.overlay.appendChild(modal);
    container.appendChild(this.overlay);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) this.listen(this.overlay, STOP_EVENTS[i], stop);
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
  }

  public isOpen(): boolean { return this.openState; }

  public open(guided = true): void {
    this.guided = guided;
    this.openState = true;
    this.feedbackEl.className = 'oz-ck-feedback';
    this.feedbackEl.textContent = guided ? 'Follow highlighted step order.' : 'Exam mode: execute steps in exact order (no hints).';
    this.overlay.classList.add('oz-ds-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.render();
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay.classList.remove('oz-ds-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private render(): void {
    this.body.replaceChildren();
    const nextId = this.guided ? this.plane.getNextChecklistStep() : null;

    for (let i = 0; i < CHECKLIST_STEPS.length; i += 1) {
      const step = CHECKLIST_STEPS[i];
      const done = this.plane.isStepDone(step.id);
      const isNext = this.guided && step.id === nextId;
      const cls = `oz-ck-step${done ? ' oz-ck-step--done' : isNext ? ' oz-ck-step--next' : ''}`;
      const btn = el('button', cls);
      btn.type = 'button';
      const label = el('span', '', this.guided ? `${i + 1}. ${step.label}` : step.label);
      const badge = el('span', 'oz-lb-badge' + (done ? ' oz-lb-badge--done' : ''), done ? 'OK' : isNext ? 'NEXT' : 'OFF');
      btn.append(label, badge);
      btn.addEventListener('click', () => {
        if (done) return;
        const res = this.plane.triggerChecklistStep(step.id);
        this.feedbackEl.className = res.ok ? 'oz-ck-feedback' : 'oz-ck-feedback oz-ck-feedback--err';
        this.feedbackEl.textContent = res.message;
        this.render();
        if (res.ok && this.plane.isChecklistComplete) {
          window.setTimeout(() => { if (this.openState && this.plane.isChecklistComplete) this.close(); }, 650);
        }
      });
      this.body.appendChild(btn);
    }

    this.body.appendChild(this.feedbackEl);
    const doneBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', this.plane.isChecklistComplete ? 'Ready · Close Cockpit' : 'Hide Panel');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => this.close());
    this.body.appendChild(doneBtn);
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
