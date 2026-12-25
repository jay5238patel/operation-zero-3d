import { getSkillStepStatus } from '../memory/MemorySchema';
import type { SurvivalSystem } from '../training/survival/SurvivalSystem';
import { el, makeBar } from './LogbookBackupTab';

export type WaterMode = 'guided' | 'exam';

export interface WaterStepDef {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
}

export const WATER_STEPS: ReadonlyArray<WaterStepDef> = [
  { id: 'collect', label: '1. Collect', hint: 'Gather murky water into a clean container.' },
  { id: 'filter', label: '2. Cloth Filter', hint: 'Strain dirt & debris through clean folded cloth.' },
  { id: 'boil', label: '3. Boil', hint: 'Bring to a rolling boil to kill pathogens.' },
  { id: 'cool', label: '4. Cool', hint: 'Cover and cool safely before drinking.' },
];

export interface WaterViewState {
  mode: WaterMode;
  stepIndex: number;
  feedback: string;
  feedbackIsError: boolean;
}

export interface WaterViewCallbacks {
  onSelectMode: (mode: WaterMode) => void;
  onPressStep: (index: number) => void;
  onDrinkUntreated: () => void;
}

/** Renders the Water Purification Camp modal content (Guided Practice + Unassisted Exam). */
export function buildWaterCampView(
  container: HTMLElement,
  system: SurvivalSystem,
  state: WaterViewState,
  cb: WaterViewCallbacks,
): void {
  const mastery = system.getStepMastery('water_purification');
  const status = getSkillStepStatus(mastery);
  const guidedDone = system.isWaterGuidedDone();

  const progressCard = el('div', 'oz-lb-card');
  const head = el('div', 'oz-lb-row');
  const badgeLabel = status === 'done' ? 'DONE' : status === 'in_progress' ? 'IN PROGRESS' : 'NOT STARTED';
  const badgeCls =
    status === 'done'
      ? 'oz-lb-badge oz-lb-badge--done'
      : status === 'in_progress'
        ? 'oz-lb-badge oz-lb-badge--progress'
        : 'oz-lb-badge';
  head.append(el('span', 'oz-lb-label', `Mastery · ${mastery}%`), el('span', badgeCls, badgeLabel));
  progressCard.append(head, makeBar(mastery, status === 'in_progress' ? 'oz-lb-bar__fill--amber' : ''));
  container.appendChild(progressCard);

  const modeRow = el('div', 'oz-surv-mode-row');
  const guidedBtn = el('button', state.mode === 'guided' ? 'oz-lb-btn oz-lb-btn--primary' : 'oz-lb-btn', 'Guided Mode');
  guidedBtn.type = 'button';
  guidedBtn.addEventListener('click', () => cb.onSelectMode('guided'));

  const examLabel = guidedDone ? 'Unassisted Exam' : 'Exam (Finish Guided)';
  const examBtn = el(
    'button',
    state.mode === 'exam' ? 'oz-lb-btn oz-lb-btn--primary oz-surv-btn' : 'oz-lb-btn oz-surv-btn',
    examLabel,
  );
  examBtn.type = 'button';
  examBtn.disabled = !guidedDone;
  examBtn.addEventListener('click', () => cb.onSelectMode('exam'));
  modeRow.append(guidedBtn, examBtn);
  container.appendChild(modeRow);

  if (state.feedback) {
    const cls = state.feedbackIsError ? 'oz-lb-status oz-lb-status--error' : 'oz-lb-status';
    container.appendChild(el('div', cls, state.feedback));
  }

  const seqCard = el('div', 'oz-lb-card');
  const instruction =
    state.mode === 'guided'
      ? `Next step: ${WATER_STEPS[state.stepIndex]?.hint ?? 'All steps done!'}`
      : 'Unassisted Exam: Tap the 4 purification steps in the correct real-life order (no hints).';
  seqCard.appendChild(el('div', 'oz-lb-note-text', instruction));

  const grid = el('div', 'oz-surv-steps');
  const order = state.mode === 'exam' ? [2, 0, 3, 1] : [0, 1, 2, 3];
  for (let i = 0; i < order.length; i += 1) {
    const stepIdx = order[i];
    const step = WATER_STEPS[stepIdx];
    const label = state.mode === 'exam' ? step.label.slice(3) : step.label;
    const isCompleted = stepIdx < state.stepIndex;
    const isHint = state.mode === 'guided' && stepIdx === state.stepIndex;

    let cls = 'oz-surv-step-btn';
    if (isCompleted) cls += ' oz-surv-step-btn--done';
    else if (isHint) cls += ' oz-surv-step-btn--hint';

    const btn = el('button', cls, isCompleted ? `✓ ${label}` : label);
    btn.type = 'button';
    btn.setAttribute('data-water-step', step.id);
    btn.addEventListener('click', () => cb.onPressStep(stepIdx));
    grid.appendChild(btn);
  }
  seqCard.appendChild(grid);
  container.appendChild(seqCard);

  const riskCard = el('div', 'oz-lb-card');
  riskCard.append(
    el('div', 'oz-lb-section-title', 'Unsafe Shortcut'),
    el('div', 'oz-lb-meta', 'Drinking untreated water risks illness: faster thirst & stamina drain for 25s.'),
  );
  const rawBtn = el('button', 'oz-lb-btn oz-lb-btn--danger', 'Drink Untreated Water');
  rawBtn.type = 'button';
  rawBtn.addEventListener('click', cb.onDrinkUntreated);
  riskCard.appendChild(rawBtn);
  container.appendChild(riskCard);
}
