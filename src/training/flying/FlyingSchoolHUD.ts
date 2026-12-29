import '../driving/driving-school.css';
import { AVIATION_STEP_DEFS, getSkillStepStatus, type AviationStepId } from '../../memory/MemorySchema';
import { el, makeBar } from '../../ui/LogbookBackupTab';
import type { ActiveFlightLesson, FlyingMode, FlyingSchool } from './FlyingSchool';

const LESSON_DESC: Record<AviationStepId, string> = {
  preflight_startup: 'Execute all 7 cockpit startup switches in exact order (Battery -> Brake).',
  takeoff_waypoints: 'Rotate on Runway 09, retract gear past 50 ft, and fly through 4 sky rings.',
  approach_landing: 'Deploy Gear DN, Flaps 30°, gentle touchdown on runway, stop & shut down.',
};

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Flying School launcher modal + slim live objective banner reusing Driving School HUD styles. */
export class FlyingSchoolHUD {
  private readonly school: FlyingSchool;
  private readonly ensureBoarded: () => void;
  private readonly overlay: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly banner: HTMLDivElement;
  private readonly bannerTag: HTMLSpanElement;
  private readonly bannerText: HTMLSpanElement;
  private readonly abortBtn: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];
  private openState = false;
  private selectedMode: FlyingMode = 'guided';
  private lastKey = '';

  constructor(container: HTMLElement, school: FlyingSchool, ensureBoarded: () => void) {
    this.school = school;
    this.ensureBoarded = ensureBoarded;

    this.overlay = el('div', 'oz-ds-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Flying School');

    const modal = el('div', 'oz-ds-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    titleWrap.append(
      el('div', 'oz-logbook__title', 'Flying School'),
      el('div', 'oz-logbook__subtitle', 'Guided Practice & Unassisted Exam'),
    );
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close Flying School');
    header.append(titleWrap, this.closeBtn);

    this.body = el('div', 'oz-ds-body');
    modal.append(header, this.body);
    this.overlay.appendChild(modal);

    this.banner = el('div', 'oz-ds-banner');
    this.banner.setAttribute('role', 'status');
    this.bannerTag = el('span', 'oz-ds-banner__tag', '');
    this.bannerText = el('span', '', '');
    this.abortBtn = el('button', 'oz-ds-banner__btn oz-ds-banner__abort', 'END');
    this.abortBtn.type = 'button';
    this.banner.append(this.bannerTag, this.bannerText, this.abortBtn);
    container.append(this.overlay, this.banner);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.overlay, STOP_EVENTS[i], stop);
      this.listen(this.abortBtn, STOP_EVENTS[i], stop);
    }
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(this.abortBtn, 'click', () => this.school.abortLesson('Flight lesson ended.'));
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
  }

  public isOpen(): boolean { return this.openState; }

  public open(): void {
    this.openState = true;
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

  public updateBanner(state: ActiveFlightLesson | null): void {
    if (!state) {
      if (this.lastKey !== '') { this.lastKey = ''; this.banner.classList.remove('oz-ds-banner--visible'); }
      return;
    }
    const key = `${state.lessonId}|${state.mode}|${state.stepIndex}|${state.instruction}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.banner.classList.add('oz-ds-banner--visible');
    this.bannerTag.textContent = state.mode === 'exam' ? 'FLY EXAM' : 'FLY GUIDE';
    this.bannerText.textContent = state.instruction;
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
    this.banner.remove();
  }

  private render(): void {
    this.body.replaceChildren();
    const mastery = this.school.getSkillMastery();
    const summary = el('div', 'oz-lb-card');
    const head = el('div', 'oz-lb-row');
    head.append(el('span', 'oz-lb-label', 'Aviation & Flight Mastery'), el('span', 'oz-lb-value', `${mastery.overall}%`));
    summary.append(head, makeBar(mastery.overall, ''));
    this.body.appendChild(summary);

    const modeRow = el('div', 'oz-ds-mode-row');
    const gBtn = el('button', `oz-watch-btn ${this.selectedMode === 'guided' ? 'oz-watch-btn--active' : ''}`, 'Guided (50% Max)');
    gBtn.type = 'button';
    const eBtn = el('button', `oz-watch-btn ${this.selectedMode === 'exam' ? 'oz-watch-btn--active' : ''}`, 'Exam (100% DONE)');
    eBtn.type = 'button';
    gBtn.addEventListener('click', () => { this.selectedMode = 'guided'; this.render(); });
    eBtn.addEventListener('click', () => { this.selectedMode = 'exam'; this.render(); });
    modeRow.append(gBtn, eBtn);
    this.body.appendChild(modeRow);

    for (let i = 0; i < AVIATION_STEP_DEFS.length; i += 1) {
      const def = AVIATION_STEP_DEFS[i];
      const info = mastery.steps[def.id];
      const status = getSkillStepStatus(info.mastery);
      const badgeCls = status === 'done' ? 'oz-lb-badge oz-lb-badge--done' : status === 'in_progress' ? 'oz-lb-badge oz-lb-badge--progress' : 'oz-lb-badge';
      const badgeLabel = status === 'done' ? 'DONE' : status === 'in_progress' ? `${info.mastery}%` : 'NEW';
      const card = el('div', 'oz-ds-lesson');
      const cardHead = el('div', 'oz-ds-lesson__head');
      cardHead.append(el('span', '', `Lesson ${i + 1}: ${def.label}`), el('span', badgeCls, badgeLabel));
      const foot = el('div', 'oz-ds-lesson__foot');
      const startBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', this.selectedMode === 'exam' ? 'Start Exam' : 'Start Guided');
      startBtn.type = 'button';
      startBtn.addEventListener('click', () => { this.close(); this.school.startLesson(def.id, this.selectedMode, this.ensureBoarded); });
      foot.append(el('span', 'oz-lb-meta', `Reps: ${info.reps}`), startBtn);
      card.append(cardHead, el('div', 'oz-ds-lesson__desc', LESSON_DESC[def.id]), foot);
      this.body.appendChild(card);
    }
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
