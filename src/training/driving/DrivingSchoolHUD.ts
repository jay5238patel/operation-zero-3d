import './driving-school.css';
import { DRIVING_STEP_DEFS, getSkillStepStatus, type DrivingStepId } from '../../memory/MemorySchema';
import { el, makeBar } from '../../ui/LogbookBackupTab';
import type { ActiveLessonState, DrivingMode, DrivingSchool } from './DrivingSchool';

const LESSON_DESC: Record<DrivingStepId, string> = {
  startup_procedure: 'Enter vehicle -> Buckle/Check -> Engine ON -> Release Handbrake -> Shift D.',
  road_control: 'Drive 4 road checkpoints without heavy hits and stop in the Brake Zone.',
  reverse_parking: 'Shift R -> Reverse into Amber Bay -> Shift P -> Handbrake -> Engine OFF.',
};

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Driving School launcher modal + slim live objective banner during active lessons. */
export class DrivingSchoolHUD {
  private readonly school: DrivingSchool;
  private readonly overlay: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly banner: HTMLDivElement;
  private readonly bannerTag: HTMLSpanElement;
  private readonly bannerText: HTMLSpanElement;
  private readonly checkBtn: HTMLButtonElement;
  private readonly abortBtn: HTMLButtonElement;
  private readonly cleanups: Array<() => void> = [];

  private openState = false;
  private selectedMode: DrivingMode = 'guided';
  private lastBannerKey = '';

  constructor(container: HTMLElement, school: DrivingSchool) {
    this.school = school;

    this.overlay = el('div', 'oz-ds-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-label', 'Driving School');

    const modal = el('div', 'oz-ds-modal');
    const header = el('div', 'oz-map-modal__header');
    const titleWrap = el('div', '');
    titleWrap.append(
      el('div', 'oz-logbook__title', 'Driving School'),
      el('div', 'oz-logbook__subtitle', 'Guided Practice & Unassisted Exam'),
    );
    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close Driving School');
    header.append(titleWrap, this.closeBtn);

    this.body = el('div', 'oz-ds-body');
    modal.append(header, this.body);
    this.overlay.appendChild(modal);

    // Slim non-blocking live objective banner
    this.banner = el('div', 'oz-ds-banner');
    this.banner.setAttribute('role', 'status');
    this.bannerTag = el('span', 'oz-ds-banner__tag', '');
    this.bannerText = el('span', '', '');
    this.checkBtn = el('button', 'oz-ds-banner__btn', 'BUCKLE');
    this.checkBtn.type = 'button';
    this.checkBtn.style.display = 'none';
    this.abortBtn = el('button', 'oz-ds-banner__btn oz-ds-banner__abort', 'END');
    this.abortBtn.type = 'button';
    this.banner.append(this.bannerTag, this.bannerText, this.checkBtn, this.abortBtn);

    container.append(this.overlay, this.banner);

    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.overlay, STOP_EVENTS[i], stop);
      this.listen(this.checkBtn, STOP_EVENTS[i], stop);
      this.listen(this.abortBtn, STOP_EVENTS[i], stop);
    }
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listen(this.checkBtn, 'click', () => this.school.confirmSafetyCheck());
    this.listen(this.abortBtn, 'click', () => this.school.abortLesson('Lesson ended.'));
    this.listen(window, 'keydown', (e) => {
      if (this.openState && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); this.close(); }
    });
  }

  public isOpen(): boolean {
    return this.openState;
  }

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

  public updateBanner(state: ActiveLessonState | null): void {
    if (!state) {
      if (this.lastBannerKey !== '') {
        this.lastBannerKey = '';
        this.banner.classList.remove('oz-ds-banner--visible');
      }
      return;
    }
    const key = `${state.lessonId}|${state.mode}|${state.stepIndex}|${state.collisions}|${state.needsCheckButton ? state.checkLabel : ''}`;
    if (key === this.lastBannerKey) return;
    this.lastBannerKey = key;
    this.banner.classList.add('oz-ds-banner--visible');
    const hits = state.collisions > 0 ? ` · ${state.collisions}/${state.maxCollisions} HIT` : '';
    this.bannerTag.textContent = `${state.mode === 'exam' ? 'EXAM' : 'GUIDE'}${hits}`;
    this.bannerText.textContent = state.instruction;
    this.checkBtn.textContent = state.checkLabel;
    this.checkBtn.style.display = state.needsCheckButton ? 'inline-block' : 'none';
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
    head.append(el('span', 'oz-lb-label', 'Vehicle Driving Mastery'), el('span', 'oz-lb-value', `${mastery.overall}%`));
    summary.append(head, makeBar(mastery.overall, ''));
    this.body.appendChild(summary);

    const modeRow = el('div', 'oz-ds-mode-row');
    const guidedBtn = el('button', `oz-watch-btn ${this.selectedMode === 'guided' ? 'oz-watch-btn--active' : ''}`, 'Guided (60% Max)');
    guidedBtn.type = 'button';
    const examBtn = el('button', `oz-watch-btn ${this.selectedMode === 'exam' ? 'oz-watch-btn--active' : ''}`, 'Exam (100% DONE)');
    examBtn.type = 'button';
    guidedBtn.addEventListener('click', () => { this.selectedMode = 'guided'; this.render(); });
    examBtn.addEventListener('click', () => { this.selectedMode = 'exam'; this.render(); });
    modeRow.append(guidedBtn, examBtn);
    this.body.appendChild(modeRow);

    for (let i = 0; i < DRIVING_STEP_DEFS.length; i += 1) {
      const def = DRIVING_STEP_DEFS[i];
      const info = mastery.steps[def.id];
      const status = getSkillStepStatus(info.mastery);
      const badgeCls = status === 'done' ? 'oz-lb-badge oz-lb-badge--done' : status === 'in_progress' ? 'oz-lb-badge oz-lb-badge--progress' : 'oz-lb-badge';
      const badgeLabel = status === 'done' ? 'DONE' : status === 'in_progress' ? `${info.mastery}%` : 'NEW';

      const card = el('div', 'oz-ds-lesson');
      const cardHead = el('div', 'oz-ds-lesson__head');
      cardHead.append(el('span', '', `Lesson ${i + 1}: ${def.label}`), el('span', badgeCls, badgeLabel));
      const desc = el('div', 'oz-ds-lesson__desc', LESSON_DESC[def.id]);
      const foot = el('div', 'oz-ds-lesson__foot');
      const meta = el('span', 'oz-lb-meta', `Reps: ${info.reps}`);
      const startBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', this.selectedMode === 'exam' ? 'Start Exam' : 'Start Guided');
      startBtn.type = 'button';
      startBtn.addEventListener('click', () => {
        this.school.startLesson(def.id, this.selectedMode);
        this.close();
      });
      foot.append(meta, startBtn);
      card.append(cardHead, desc, foot);
      this.body.appendChild(card);
    }
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }
}
