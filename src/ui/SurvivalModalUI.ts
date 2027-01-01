import type { StationId } from '../training/survival/SurvivalStations';
import type { SurvivalSystem } from '../training/survival/SurvivalSystem';
import { el } from './LogbookBackupTab';
import { buildCafeteriaView, buildRationStallView, buildShelterCotView } from './SurvivalStationViews';
import { buildWaterCampView, WATER_STEPS, type WaterMode } from './SurvivalWaterView';

const STOP_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'wheel'];

/** Mobile dark-theme modal for Water Camp, Ration Stall, Market Cafeteria, and Safe Shelter Cot interactions. */
export class SurvivalModalUI {
  private readonly system: SurvivalSystem;
  private readonly getCafeteriaOpen: () => boolean;
  private cafeOrderHandler?: (itemId: string, isOpen: boolean) => { ok: boolean; message: string };
  private readonly overlay: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subEl: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly body: HTMLDivElement;
  private readonly cleanups: Array<() => void> = [];

  private openStation: StationId | null = null;
  private waterMode: WaterMode = 'guided';
  private waterStepIndex = 0;
  private feedback = '';
  private feedbackIsError = false;

  constructor(container: HTMLElement, system: SurvivalSystem, getCafeteriaOpen: () => boolean = () => true) {
    this.system = system;
    this.getCafeteriaOpen = getCafeteriaOpen;

    this.overlay = el('div', 'oz-surv-overlay');
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');

    const modal = el('div', 'oz-surv-modal');
    const header = el('div', 'oz-surv-modal__header');
    const titleWrap = el('div', '');
    this.titleEl = el('div', 'oz-surv-modal__title', 'Survival Station');
    this.subEl = el('div', 'oz-surv-modal__sub', 'Field Survival Training');
    titleWrap.append(this.titleEl, this.subEl);

    this.closeBtn = el('button', 'oz-logbook__close', '×');
    this.closeBtn.type = 'button';
    this.closeBtn.setAttribute('aria-label', 'Close survival dialog');
    header.append(titleWrap, this.closeBtn);

    this.body = el('div', 'oz-surv-modal__body');
    modal.append(header, this.body);
    this.overlay.appendChild(modal);
    container.appendChild(this.overlay);

    this.bindEvents();
  }

  public isOpen(): boolean {
    return this.openStation !== null;
  }

  public setCafeOrderHandler(fn: (itemId: string, isOpen: boolean) => { ok: boolean; message: string }): void {
    this.cafeOrderHandler = fn;
  }

  public open(stationId: StationId): void {
    if (stationId === 'oddjob_pickup' || stationId === 'oddjob_drop') return;
    this.openStation = stationId;
    this.feedback = '';
    this.feedbackIsError = false;

    if (stationId === 'water_camp') {
      this.waterStepIndex = 0;
      const mastery = this.system.getStepMastery('water_purification');
      this.waterMode = mastery >= 50 && mastery < 100 ? 'exam' : 'guided';
    }

    this.overlay.classList.add('oz-surv-overlay--open');
    window.dispatchEvent(new Event('blur'));
    this.render();
    this.closeBtn.focus({ preventScroll: true });
  }

  public close(): void {
    if (this.openStation === null) return;
    this.openStation = null;
    this.feedback = '';
    this.feedbackIsError = false;
    this.overlay.classList.remove('oz-surv-overlay--open');
    window.dispatchEvent(new Event('blur'));
  }

  public dispose(): void {
    for (let i = 0; i < this.cleanups.length; i += 1) this.cleanups[i]();
    this.cleanups.length = 0;
    this.overlay.remove();
  }

  private render(): void {
    this.body.replaceChildren();
    if (this.openStation === 'water_camp') {
      this.titleEl.textContent = 'Water Purification Camp';
      this.subEl.textContent = 'Safe drinking water protocol';
      this.overlay.setAttribute('aria-label', 'Water Purification Camp');
      buildWaterCampView(
        this.body,
        this.system,
        { mode: this.waterMode, stepIndex: this.waterStepIndex, feedback: this.feedback, feedbackIsError: this.feedbackIsError },
        {
          onSelectMode: (mode) => {
            this.waterMode = mode;
            this.waterStepIndex = 0;
            this.feedback = '';
            this.feedbackIsError = false;
            this.render();
          },
          onPressStep: (stepIdx) => this.handleWaterStep(stepIdx),
          onDrinkUntreated: () => {
            const res = this.system.drinkUntreatedWater();
            this.feedback = res.message;
            this.feedbackIsError = true;
            this.render();
          },
        },
      );
    } else if (this.openStation === 'ration_stall') {
      this.titleEl.textContent = 'Street Ration Stall';
      this.subEl.textContent = 'Low-cost calorie & hydration rationing';
      this.overlay.setAttribute('aria-label', 'Street Ration Stall');
      buildRationStallView(this.body, this.system, this.feedback, this.feedbackIsError, (itemId) => {
        const res = this.system.buyRation(itemId);
        this.feedback = res.message;
        this.feedbackIsError = !res.ok;
        this.render();
      });
    } else if (this.openStation === 'cafeteria') {
      const open = this.getCafeteriaOpen();
      this.titleEl.textContent = 'Market Cafeteria';
      this.subEl.textContent = 'Cook-to-order · Mon–Sat 11:00 AM–9:00 PM';
      this.overlay.setAttribute('aria-label', 'Market Cafeteria');
      buildCafeteriaView(this.body, this.system, open, this.feedback, this.feedbackIsError, (itemId) => {
        const res = this.cafeOrderHandler
          ? this.cafeOrderHandler(itemId, this.getCafeteriaOpen())
          : this.system.buyCafeItem(itemId, this.getCafeteriaOpen());
        this.feedback = res.message;
        this.feedbackIsError = !res.ok;
        if (this.cafeOrderHandler && res.ok) { this.close(); return; }
        this.render();
      });
    } else if (this.openStation === 'shelter_cot') {
      this.titleEl.textContent = 'Public Shelter Cot';
      this.subEl.textContent = 'Safe rest & recovery';
      this.overlay.setAttribute('aria-label', 'Public Shelter Cot');
      buildShelterCotView(this.body, this.system, this.feedback, this.feedbackIsError, () => {
        const res = this.system.restAtShelter();
        this.feedback = res.message;
        this.feedbackIsError = !res.ok;
        this.render();
      });
    }
  }

  private handleWaterStep(stepIdx: number): void {
    if (stepIdx !== this.waterStepIndex) {
      this.waterStepIndex = 0;
      this.feedback = 'Wrong order! Start again: Collect -> Cloth Filter -> Boil -> Cool.';
      this.feedbackIsError = true;
      this.render();
      return;
    }

    this.waterStepIndex += 1;
    if (this.waterStepIndex < WATER_STEPS.length) {
      this.feedback = `Step ${this.waterStepIndex} complete.`;
      this.feedbackIsError = false;
      this.render();
      return;
    }

    const res = this.system.completeWaterPurification(this.waterMode);
    this.waterStepIndex = 0;
    this.feedback = res.message;
    this.feedbackIsError = false;
    if (this.waterMode === 'guided' && this.system.getStepMastery('water_purification') < 100) {
      this.waterMode = 'exam';
    }
    this.render();
  }

  private bindEvents(): void {
    const stop = (e: Event): void => e.stopPropagation();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      this.listen(this.overlay, STOP_EVENTS[i], stop);
    }
    this.listen(this.overlay, 'keydown', stop);
    this.listen(this.overlay, 'keyup', stop);
    this.listen(this.closeBtn, 'click', () => this.close());
    this.listen(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.listenCapture(window, 'keydown', (e) => {
      if (this.openStation === null) return;
      const ke = e as KeyboardEvent;
      if (ke.key === 'Escape') { ke.preventDefault(); ke.stopPropagation(); this.close(); return; }
      if (!this.overlay.contains(ke.target as Node | null)) ke.stopPropagation();
    });
    this.listenCapture(window, 'keyup', (e) => {
      if (this.openStation !== null && !this.overlay.contains(e.target as Node | null)) e.stopPropagation();
    });
  }

  private listen(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { passive: true });
    this.cleanups.push(() => t.removeEventListener(type, fn));
  }

  private listenCapture(t: EventTarget, type: string, fn: EventListener): void {
    t.addEventListener(type, fn, { capture: true });
    this.cleanups.push(() => t.removeEventListener(type, fn, { capture: true }));
  }
}
