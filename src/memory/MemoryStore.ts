import {
  createDefaultMemory,
  MAX_INTEL_NOTES,
  type CharacterMemory,
  type IntelNote,
  type NoteCategory,
} from './MemorySchema';
import { validateAndMigrateMemory } from './MemoryValidator';
import { StorageDriver, type StorageBackend } from './StorageDriver';

export type { StorageBackend };
export type MemoryListener = (memory: CharacterMemory) => void;

const AUTO_SAVE_DEBOUNCE_MS = 800;

/** Reactive character memory store with debounced auto-save, backup import/export, and reset. */
export class MemoryStore {
  private readonly driver = new StorageDriver();
  private readonly listeners = new Set<MemoryListener>();

  private memory: CharacterMemory = createDefaultMemory();
  private dirty = false;
  private loaded = false;
  private disposed = false;
  private persistRequested = false;
  private debounceTimer: number | null = null;
  private saveChain: Promise<void> = Promise.resolve();
  private inFlightWrites = 0;

  public get data(): CharacterMemory {
    return this.memory;
  }

  public get storageBackend(): StorageBackend {
    return this.driver.backend;
  }

  public get lastSavedAt(): string {
    return this.memory.profile.lastSavedAt;
  }

  public get isDirty(): boolean {
    return this.dirty;
  }

  public get isLoaded(): boolean {
    return this.loaded;
  }

  public subscribe(listener: MemoryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async load(): Promise<CharacterMemory> {
    if (this.disposed) return this.memory;

    const idbRaw = await this.driver.readIndexedDB();
    const lsRaw = this.driver.readLocalStorage();

    const idbMemory = idbRaw !== undefined ? validateAndMigrateMemory(idbRaw) : null;
    if (idbRaw !== undefined && !idbMemory) {
      console.warn('[MemoryStore] Corrupted IndexedDB save detected; falling back safely.');
    }

    const lsMemory = lsRaw !== undefined ? validateAndMigrateMemory(lsRaw) : null;
    if (lsRaw !== undefined && !lsMemory) {
      console.warn('[MemoryStore] Corrupted localStorage save detected; ignoring fallback.');
    }

    if (idbMemory && lsMemory) {
      const idbMs = Date.parse(idbMemory.profile.lastSavedAt) || 0;
      const lsMs = Date.parse(lsMemory.profile.lastSavedAt) || 0;
      this.memory = lsMs > idbMs ? lsMemory : idbMemory;
    } else if (idbMemory) {
      this.memory = idbMemory;
    } else if (lsMemory) {
      this.memory = lsMemory;
    } else {
      this.memory = createDefaultMemory();
    }

    this.dirty = false;
    this.loaded = true;
    this.emit();
    return this.memory;
  }

  public markDirty(notifyListeners = false): void {
    if (this.disposed) return;
    this.dirty = true;
    this.scheduleSave();
    if (notifyListeners) this.emit();
  }

  public emit(): void {
    if (this.disposed) return;
    for (const listener of this.listeners) {
      listener(this.memory);
    }
  }

  public flush(syncMirror = false): Promise<void> {
    this.clearDebounce();
    if (this.disposed) return this.saveChain;
    if (!this.dirty) {
      if (syncMirror && this.inFlightWrites > 0) {
        this.driver.writeLocalStorage(this.cloneSnapshot());
      }
      return this.saveChain;
    }

    this.memory.profile.lastSavedAt = new Date().toISOString();
    const snapshot = this.cloneSnapshot();
    this.dirty = false;
    if (syncMirror) this.driver.writeLocalStorage(snapshot);

    this.requestPersistentStorageOnce();
    return this.queueWrite(snapshot, true).then(() => undefined);
  }

  public async saveNow(): Promise<boolean> {
    if (this.disposed) return false;
    this.clearDebounce();
    this.memory.profile.lastSavedAt = new Date().toISOString();
    const snapshot = this.cloneSnapshot();
    this.dirty = false;
    this.requestPersistentStorageOnce();
    return this.queueWrite(snapshot, true);
  }

  public addIntelNote(
    title: string,
    category: NoteCategory,
    content: string,
    npcName?: string,
  ): IntelNote | null {
    const cleanTitle = title.trim().slice(0, 80);
    const cleanContent = content.trim().slice(0, 600);
    if (!cleanTitle || !cleanContent) return null;

    const cleanNpc = npcName?.trim().slice(0, 50) ?? '';
    const note: IntelNote = {
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: cleanTitle,
      category,
      content: cleanContent,
      createdAt: new Date().toISOString(),
      ...(cleanNpc ? { npcName: cleanNpc } : {}),
    };

    this.memory.intelNotes.unshift(note);
    if (this.memory.intelNotes.length > MAX_INTEL_NOTES) {
      this.memory.intelNotes.length = MAX_INTEL_NOTES;
    }
    this.markDirty(true);
    return note;
  }

  public exportJson(): string {
    return JSON.stringify(this.memory, null, 2);
  }

  public importJson(json: string): { ok: boolean; error?: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return { ok: false, error: 'Invalid JSON file format.' };
    }

    const migrated = validateAndMigrateMemory(parsed);
    if (!migrated) {
      return { ok: false, error: 'Save file failed schema validation.' };
    }

    this.memory = migrated;
    this.memory.profile.lastSavedAt = new Date().toISOString();
    this.dirty = true;
    this.emit();
    void this.saveNow();
    return { ok: true };
  }

  public async reset(): Promise<void> {
    this.clearDebounce();
    this.memory = createDefaultMemory();
    this.dirty = false;
    this.driver.removeLocalStorage();
    await this.queueWrite(this.cloneSnapshot(), false);
    this.emit();
  }

  public dispose(): void {
    this.clearDebounce();
    this.disposed = true;
    this.listeners.clear();
    this.driver.close();
  }

  private queueWrite(snapshot: CharacterMemory, emitOnSuccess: boolean): Promise<boolean> {
    let saved = false;
    this.inFlightWrites += 1;
    this.saveChain = this.saveChain.then(async () => {
      try {
        saved = await this.driver.write(snapshot);
        if (emitOnSuccess && saved && !this.disposed) this.emit();
      } finally {
        this.inFlightWrites = Math.max(0, this.inFlightWrites - 1);
      }
    });
    return this.saveChain.then(() => saved);
  }

  private scheduleSave(): void {
    this.clearDebounce();
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.flush(false);
    }, AUTO_SAVE_DEBOUNCE_MS);
  }

  private clearDebounce(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  private requestPersistentStorageOnce(): void {
    if (this.persistRequested) return;
    this.persistRequested = true;
    if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => {
        // Ignore unsupported browser persistence requests
      });
    }
  }

  private cloneSnapshot(): CharacterMemory {
    return JSON.parse(JSON.stringify(this.memory)) as CharacterMemory;
  }
}
