import type { CharacterMemory } from '../memory/MemorySchema';
import type { StorageBackend } from '../memory/MemoryStore';

export interface BackupTabCallbacks {
  backend: StorageBackend;
  isDirty: boolean;
  statusMessage: string;
  statusIsError: boolean;
  confirmingReset: boolean;
  exportPreview: string;
  onSaveNow: () => void;
  onExport: () => void;
  onCopyPreview: () => void;
  onImportFile: (file: File) => void;
  onRequestReset: () => void;
  onCancelReset: () => void;
  onConfirmReset: () => void;
}

export function buildBackupTab(
  container: HTMLElement,
  memory: CharacterMemory,
  cb: BackupTabCallbacks,
): void {
  const info = el('div', 'oz-lb-card');
  info.append(
    makeStatRow('Backend', cb.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage', ''),
    makeStatRow('Status', cb.isDirty ? 'Unsaved changes' : 'All changes saved', ''),
    makeStatRow('Last Saved', formatTime(memory.profile.lastSavedAt), ''),
  );
  container.appendChild(info);

  if (cb.statusMessage) {
    const cls = cb.statusIsError ? 'oz-lb-status oz-lb-status--error' : 'oz-lb-status';
    container.appendChild(el('div', cls, cb.statusMessage));
  }

  const actions = el('div', 'oz-lb-card');
  const btnRow = el('div', 'oz-lb-btn-row');
  const saveBtn = makeBtn('Save Now', 'oz-lb-btn oz-lb-btn--primary', cb.onSaveNow);
  const exportBtn = makeBtn('Export JSON', 'oz-lb-btn', cb.onExport);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) cb.onImportFile(file);
    fileInput.value = '';
  });
  const importBtn = makeBtn('Import JSON', 'oz-lb-btn', () => fileInput.click());

  btnRow.append(saveBtn, exportBtn, importBtn, fileInput);
  actions.appendChild(btnRow);

  if (cb.exportPreview) {
    const preview = el('textarea', 'oz-lb-textarea');
    preview.readOnly = true;
    preview.value = cb.exportPreview;
    actions.append(preview, makeBtn('Copy JSON', 'oz-lb-btn', cb.onCopyPreview));
  }
  container.appendChild(actions);

  const danger = el('div', 'oz-lb-card');
  danger.appendChild(el('div', 'oz-lb-section-title', 'Reset Character Memory'));
  const resetRow = el('div', 'oz-lb-btn-row');
  if (!cb.confirmingReset) {
    resetRow.appendChild(makeBtn('Reset Save', 'oz-lb-btn oz-lb-btn--danger', cb.onRequestReset));
  } else {
    resetRow.append(
      makeBtn('Confirm Reset', 'oz-lb-btn oz-lb-btn--danger', cb.onConfirmReset),
      makeBtn('Cancel', 'oz-lb-btn', cb.onCancelReset),
    );
  }
  danger.appendChild(resetRow);
  container.appendChild(danger);
}

export function triggerJsonDownload(json: string): boolean {
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'operation-zero-save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export const MAX_IMPORT_BYTES = 2_000_000;

export async function copyJsonText(json: string): Promise<{ message: string; isError: boolean }> {
  try {
    await navigator.clipboard.writeText(json);
    return { message: 'Copied JSON backup to clipboard.', isError: false };
  } catch {
    return { message: 'Clipboard unavailable; select and copy the text box.', isError: true };
  }
}

export async function readImportJson(
  file: File,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (file.size > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Backup file is too large (max 2 MB).' };
  }
  try {
    return { ok: true, text: await file.text() };
  } catch {
    return { ok: false, error: 'Could not read the selected file.' };
  }
}

export function makeStatRow(label: string, value: string, extraCls: string): HTMLDivElement {
  const row = el('div', 'oz-lb-row');
  row.append(el('span', 'oz-lb-label', label), el('span', extraCls ? `oz-lb-value ${extraCls}` : 'oz-lb-value', value));
  return row;
}

export function makeBar(pct: number, fillCls: string): HTMLDivElement {
  const track = el('div', 'oz-lb-bar');
  const fill = el('div', fillCls ? `oz-lb-bar__fill ${fillCls}` : 'oz-lb-bar__fill');
  fill.style.width = `${Math.min(Math.max(Math.round(pct), 0), 100)}%`;
  track.appendChild(fill);
  return track;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeBtn(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const btn = el('button', className, label);
  btn.type = 'button';
  btn.addEventListener('click', onClick);
  return btn;
}
