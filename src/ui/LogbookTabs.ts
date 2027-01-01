import {
  AVIATION_SKILL_ID,
  AVIATION_STEP_DEFS,
  DRIVING_SKILL_ID,
  DRIVING_STEP_DEFS,
  FIELD_MOVEMENT_ID,
  getSkillStepStatus,
  MOVEMENT_STEP_DEFS,
  PHONE_SKILL_ID,
  PHONE_STEP_DEFS,
  SURVIVAL_SKILL_ID,
  SURVIVAL_STEP_DEFS,
  type CharacterMemory,
  type LearnedSkill,
  type NoteCategory,
  type SkillStepStatus,
} from '../memory/MemorySchema';
import type { StorageBackend } from '../memory/MemoryStore';
import { el, formatTime, makeBar, makeStatRow } from './LogbookBackupTab';

export interface IntelTabCallbacks {
  onAddNote: (title: string, category: NoteCategory, content: string, npcName: string) => string | null;
}

const NOTE_CATEGORIES: readonly NoteCategory[] = ['Briefing', 'NPC', 'Location', 'Field', 'Intel'];
const STATUS_BADGE: Record<SkillStepStatus, { cls: string; label: string; barCls: string }> = {
  done: { cls: 'oz-lb-badge oz-lb-badge--done', label: 'DONE', barCls: '' },
  in_progress: { cls: 'oz-lb-badge oz-lb-badge--progress', label: 'IN PROGRESS', barCls: 'oz-lb-bar__fill--amber' },
  not_started: { cls: 'oz-lb-badge', label: 'NOT STARTED', barCls: 'oz-lb-bar__fill--cyan' },
};

export function buildSkillsTab(container: HTMLElement, memory: CharacterMemory): void {
  renderSkillGroup(container, 'Field Movement Mastery', memory.skills[FIELD_MOVEMENT_ID], MOVEMENT_STEP_DEFS);
  renderSkillGroup(container, 'Zero-Money Survival Mastery', memory.skills[SURVIVAL_SKILL_ID], SURVIVAL_STEP_DEFS);
  renderSkillGroup(container, 'Vehicle Driving Mastery', memory.skills[DRIVING_SKILL_ID], DRIVING_STEP_DEFS);
  renderSkillGroup(container, 'Aviation & Flight Mastery', memory.skills[AVIATION_SKILL_ID], AVIATION_STEP_DEFS);
  renderSkillGroup(container, 'Smartphone & Power Care Mastery', memory.skills[PHONE_SKILL_ID], PHONE_STEP_DEFS);
}

function renderSkillGroup<Id extends string>(
  container: HTMLElement,
  heading: string,
  skill: LearnedSkill<Id> | undefined,
  defs: ReadonlyArray<{ id: Id; label: string }>,
): void {
  const overall = skill?.mastery ?? 0;

  const summary = el('div', 'oz-lb-card');
  const head = el('div', 'oz-lb-row');
  head.append(el('span', 'oz-lb-label', heading), el('span', 'oz-lb-value', `${overall}%`));
  summary.append(head, makeBar(overall, ''));
  container.appendChild(summary);

  const grid = el('div', 'oz-lb-grid');
  for (let i = 0; i < defs.length; i += 1) {
    const def = defs[i];
    const step = skill?.subSteps[def.id];
    const mastery = step?.mastery ?? 0;
    const badge = STATUS_BADGE[getSkillStepStatus(mastery)];
    const reps = step?.reps ?? 0;
    const repLabel = reps === 1 ? '1 rep' : `${reps} reps`;

    const card = el('div', 'oz-lb-card');
    const top = el('div', 'oz-lb-row');
    top.append(el('strong', '', def.label), el('span', badge.cls, badge.label));
    const meta = el(
      'div',
      'oz-lb-meta',
      `${mastery}%  |  ${repLabel}  |  ${(step?.practiceSeconds ?? 0).toFixed(1)}s`,
    );
    card.append(top, makeBar(mastery, badge.barCls), meta);
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

export function buildStatsTab(
  container: HTMLElement,
  memory: CharacterMemory,
  backend: StorageBackend,
  isDirty: boolean,
): void {
  const profileCard = el('div', 'oz-lb-card');
  profileCard.append(
    makeStatRow('Codename', memory.profile.codename, ''),
    makeStatRow('Clearance Rank', memory.profile.clearanceRank, ''),
    makeStatRow('Funds', `₹${memory.money.toLocaleString('en-IN')}`, 'oz-lb-value--money'),
    makeStatRow('Storage', backend === 'indexeddb' ? 'IndexedDB' : 'localStorage', ''),
    makeStatRow('Sync State', isDirty ? 'Pending Save' : 'Saved', ''),
    makeStatRow('Last Saved', formatTime(memory.profile.lastSavedAt), ''),
  );
  container.appendChild(profileCard);

  container.appendChild(el('div', 'oz-lb-section-title', 'Survival Baseline'));
  const survivalCard = el('div', 'oz-lb-card');
  const rows: ReadonlyArray<{ label: string; value: number; cls: string }> = [
    { label: 'Hunger', value: memory.survival.hunger, cls: 'oz-lb-bar__fill--amber' },
    { label: 'Thirst', value: memory.survival.thirst, cls: 'oz-lb-bar__fill--cyan' },
    { label: 'Stamina', value: memory.survival.stamina, cls: '' },
    { label: 'Energy', value: memory.survival.energy, cls: '' },
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const item = rows[i];
    const row = el('div', 'oz-lb-row');
    row.append(el('span', 'oz-lb-label', item.label), el('span', 'oz-lb-value', `${Math.round(item.value)}%`));
    survivalCard.append(row, makeBar(item.value, item.cls));
  }
  container.appendChild(survivalCard);
}

export function buildIntelTab(
  container: HTMLElement,
  memory: CharacterMemory,
  callbacks: IntelTabCallbacks,
): void {
  const form = el('form', 'oz-lb-card');
  form.appendChild(el('div', 'oz-lb-section-title', 'Add Field Intel Note'));

  const titleInput = el('input', 'oz-lb-input');
  titleInput.type = 'text';
  titleInput.placeholder = 'Note title (e.g. Gate Guard Patrol)';
  titleInput.maxLength = 80;
  titleInput.required = true;

  const row = el('div', 'oz-lb-grid');
  const catSelect = el('select', 'oz-lb-select');
  for (let i = 0; i < NOTE_CATEGORIES.length; i += 1) {
    const opt = document.createElement('option');
    opt.value = NOTE_CATEGORIES[i];
    opt.textContent = NOTE_CATEGORIES[i];
    catSelect.appendChild(opt);
  }
  catSelect.value = 'Field';

  const npcInput = el('input', 'oz-lb-input');
  npcInput.type = 'text';
  npcInput.placeholder = 'NPC / Contact (optional)';
  npcInput.maxLength = 50;
  row.append(catSelect, npcInput);

  const contentInput = el('textarea', 'oz-lb-textarea');
  contentInput.placeholder = 'Record observations, clues, or schedules...';
  contentInput.maxLength = 600;
  contentInput.required = true;

  const submitBtn = el('button', 'oz-lb-btn oz-lb-btn--primary', 'Save Intel Note');
  submitBtn.type = 'submit';
  const feedback = el('div', 'oz-lb-meta', '');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = callbacks.onAddNote(titleInput.value, catSelect.value as NoteCategory, contentInput.value, npcInput.value);
    if (err) {
      feedback.textContent = err;
    } else {
      titleInput.value = '';
      npcInput.value = '';
      contentInput.value = '';
      feedback.textContent = 'Note saved to logbook.';
    }
  });
  form.append(titleInput, row, contentInput, submitBtn, feedback);
  container.appendChild(form);

  const knownNpcs = memory.intelNotes.filter((n) => n.category === 'NPC' && n.npcName);
  if (knownNpcs.length > 0) {
    container.appendChild(el('div', 'oz-lb-section-title', `Known NPCs (${knownNpcs.length})`));
    const npcGrid = el('div', 'oz-lb-grid');
    for (let i = 0; i < knownNpcs.length; i += 1) {
      const n = knownNpcs[i];
      const npcCard = el('div', 'oz-lb-card');
      const top = el('div', 'oz-lb-row');
      top.append(el('strong', '', n.npcName ?? n.title), el('span', 'oz-lb-badge oz-lb-badge--done', 'KNOWN'));
      npcCard.append(top, el('div', 'oz-lb-note-text', n.content));
      npcGrid.appendChild(npcCard);
    }
    container.appendChild(npcGrid);
  }

  container.appendChild(el('div', 'oz-lb-section-title', `Intel Notes (${memory.intelNotes.length})`));
  for (let i = 0; i < memory.intelNotes.length; i += 1) {
    const note = memory.intelNotes[i];
    const card = el('div', 'oz-lb-card');
    const top = el('div', 'oz-lb-row');
    top.append(el('strong', '', note.title), el('span', 'oz-lb-badge', note.category));
    const sub = note.npcName ? `${note.npcName} · ${formatTime(note.createdAt)}` : formatTime(note.createdAt);
    card.append(top, el('div', 'oz-lb-meta', sub), el('div', 'oz-lb-note-text', note.content));
    container.appendChild(card);
  }

  container.appendChild(el('div', 'oz-lb-section-title', 'Calendar History'));
  for (let i = 0; i < memory.calendarHistory.length; i += 1) {
    const entry = memory.calendarHistory[i];
    const card = el('div', 'oz-lb-card');
    const top = el('div', 'oz-lb-row');
    top.append(el('strong', '', `Day ${entry.day}: ${entry.event}`), el('span', 'oz-lb-meta', entry.dateIso));
    card.append(top, el('div', 'oz-lb-note-text', entry.summary));
    container.appendChild(card);
  }
}
