import { getSkillStepStatus } from '../memory/MemorySchema';
import { CAFE_ITEMS, RATION_ITEMS, type CafeItemId, type RationItemId, type SurvivalSystem } from '../training/survival/SurvivalSystem';
import { el, makeBar } from './LogbookBackupTab';

function statusText(status: ReturnType<typeof getSkillStepStatus>): string {
  return status === 'done' ? 'DONE' : status === 'in_progress' ? 'IN PROGRESS' : 'NOT STARTED';
}

export function buildRationStallView(
  container: HTMLElement,
  system: SurvivalSystem,
  feedback: string,
  feedbackIsError: boolean,
  onBuy: (itemId: RationItemId) => void,
): void {
  const funds = system.getFunds();
  const mastery = system.getStepMastery('ration_management');
  const status = getSkillStepStatus(mastery);

  const summary = el('div', 'oz-lb-card');
  const row = el('div', 'oz-lb-row');
  row.append(
    el('span', 'oz-lb-label', 'Available Funds'),
    el('span', 'oz-lb-value oz-lb-value--money', `₹${funds.toLocaleString('en-IN')}`),
  );
  summary.append(
    row,
    el('div', 'oz-lb-meta', `Ration Mastery: ${mastery}% (${statusText(status)})`),
    makeBar(mastery, status === 'in_progress' ? 'oz-lb-bar__fill--amber' : ''),
  );
  container.appendChild(summary);

  if (feedback) {
    container.appendChild(el('div', feedbackIsError ? 'oz-lb-status oz-lb-status--error' : 'oz-lb-status', feedback));
  }

  for (let i = 0; i < RATION_ITEMS.length; i += 1) {
    const item = RATION_ITEMS[i];
    const canAfford = funds >= item.price;
    const card = el('div', 'oz-lb-card');
    const top = el('div', 'oz-lb-row');
    top.append(el('strong', '', item.label), el('span', 'oz-lb-value oz-lb-value--money', `₹${item.price}`));
    card.append(top, el('div', 'oz-lb-meta', item.description));

    const btn = el(
      'button',
      'oz-lb-btn oz-lb-btn--primary oz-surv-btn',
      canAfford ? `Buy ${item.label}` : `Insufficient Funds (Need ₹${item.price})`,
    );
    btn.type = 'button';
    btn.disabled = !canAfford;
    btn.setAttribute('data-ration-item', item.id);
    btn.addEventListener('click', () => onBuy(item.id));
    card.appendChild(btn);
    container.appendChild(card);
  }
}

export function buildCafeteriaView(
  container: HTMLElement,
  system: SurvivalSystem,
  isOpen: boolean,
  feedback: string,
  feedbackIsError: boolean,
  onBuy: (itemId: CafeItemId) => void,
): void {
  const funds = system.getFunds();
  const summary = el('div', 'oz-lb-card');
  const row = el('div', 'oz-lb-row');
  row.append(
    el('span', 'oz-lb-label', isOpen ? 'Status: OPEN (11AM–9PM)' : 'Status: CLOSED (Mon–Sat 11–9)'),
    el('span', 'oz-lb-value oz-lb-value--money', `₹${funds.toLocaleString('en-IN')}`),
  );
  summary.appendChild(row);
  container.appendChild(summary);

  if (feedback) {
    container.appendChild(el('div', feedbackIsError ? 'oz-lb-status oz-lb-status--error' : 'oz-lb-status', feedback));
  }

  for (let i = 0; i < CAFE_ITEMS.length; i += 1) {
    const item = CAFE_ITEMS[i];
    const canBuy = isOpen && funds >= item.price;
    const card = el('div', 'oz-lb-card');
    const top = el('div', 'oz-lb-row');
    top.append(el('strong', '', item.label), el('span', 'oz-lb-value oz-lb-value--money', `₹${item.price}`));
    card.append(top, el('div', 'oz-lb-meta', item.description));

    const label = !isOpen ? 'Cafeteria Closed' : funds < item.price ? `Need ₹${item.price}` : `Order ${item.label}`;
    const btn = el('button', 'oz-lb-btn oz-lb-btn--primary oz-surv-btn', label);
    btn.type = 'button';
    btn.disabled = !canBuy;
    btn.setAttribute('data-cafe-item', item.id);
    btn.addEventListener('click', () => onBuy(item.id));
    card.appendChild(btn);
    container.appendChild(card);
  }
}

export function buildShelterCotView(
  container: HTMLElement,
  system: SurvivalSystem,
  feedback: string,
  feedbackIsError: boolean,
  onRest: () => void,
): void {
  const snap = system.getSnapshot();
  const mastery = system.getStepMastery('safe_shelter');
  const status = getSkillStepStatus(mastery);

  const card = el('div', 'oz-lb-card');
  const row = el('div', 'oz-lb-row');
  row.append(el('span', 'oz-lb-label', 'Current Energy'), el('span', 'oz-lb-value', `${Math.round(snap.energy)}%`));
  card.append(
    row,
    makeBar(snap.energy, snap.energy < 30 ? 'oz-lb-bar__fill--amber' : ''),
    el('div', 'oz-lb-meta', `Safe Shelter Mastery: ${mastery}% (${statusText(status)})`),
  );
  container.appendChild(card);

  if (feedback) {
    container.appendChild(el('div', feedbackIsError ? 'oz-lb-status oz-lb-status--error' : 'oz-lb-status', feedback));
  }

  const tipCard = el('div', 'oz-lb-card');
  tipCard.append(
    el(
      'div',
      'oz-lb-note-text',
      'Resting under shelter restores Energy & Stamina to 100% with a small calorie cost (-4 Hunger, -5 Thirst). Always hydrate before sleeping.',
    ),
  );
  const restBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', 'Rest Safely (Recover 100% Energy)');
  restBtn.type = 'button';
  restBtn.setAttribute('data-shelter-rest', 'true');
  restBtn.addEventListener('click', onRest);
  tipCard.appendChild(restBtn);
  container.appendChild(tipCard);
}
