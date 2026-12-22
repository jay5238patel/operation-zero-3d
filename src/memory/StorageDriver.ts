import type { CharacterMemory } from './MemorySchema';

export type StorageBackend = 'indexeddb' | 'localstorage';

const DB_NAME = 'operation-zero-3d';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'active_profile';
const LOCAL_STORAGE_KEY = 'operation-zero-3d:active_profile';

/** Low-level IndexedDB persistence adapter with automatic localStorage fallback. */
export class StorageDriver {
  public backend: StorageBackend = 'indexeddb';
  private db: IDBDatabase | null = null;
  private closed = false;

  public async readIndexedDB(): Promise<unknown | undefined> {
    const db = await this.openDB();
    if (!db) return undefined;

    return new Promise((resolve) => {
      let settled = false;
      const done = (value: unknown | undefined): void => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
        req.onsuccess = () => done(req.result);
        req.onerror = () => done(undefined);
        tx.onerror = () => done(undefined);
        tx.onabort = () => done(undefined);
      } catch {
        this.backend = 'localstorage';
        done(undefined);
      }
    });
  }

  public async write(snapshot: CharacterMemory): Promise<boolean> {
    if (this.backend === 'indexeddb') {
      const ok = await this.writeIndexedDB(snapshot);
      if (ok) return true;
      this.backend = 'localstorage';
    }
    return this.writeLocalStorage(snapshot);
  }

  public readLocalStorage(): unknown | undefined {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as unknown) : undefined;
    } catch {
      return undefined;
    }
  }

  public writeLocalStorage(snapshot: CharacterMemory): boolean {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
      return true;
    } catch {
      return false;
    }
  }

  public removeLocalStorage(): void {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }

  public close(): void {
    this.closed = true;
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private openDB(): Promise<IDBDatabase | null> {
    if (this.db) return Promise.resolve(this.db);
    if (this.closed || typeof indexedDB === 'undefined') {
      this.backend = 'localstorage';
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      let req: IDBOpenDBRequest;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch {
        this.backend = 'localstorage';
        resolve(null);
        return;
      }

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          if (this.db === db) this.db = null;
        };
        if (this.closed) {
          db.close();
          resolve(null);
          return;
        }
        this.db = db;
        this.backend = 'indexeddb';
        resolve(db);
      };
      req.onerror = () => {
        this.backend = 'localstorage';
        resolve(null);
      };
      req.onblocked = () => {
        this.backend = 'localstorage';
        resolve(null);
      };
    });
  }

  private async writeIndexedDB(snapshot: CharacterMemory): Promise<boolean> {
    const db = await this.openDB();
    if (!db) return false;

    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean): void => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(snapshot, SAVE_KEY);
        tx.oncomplete = () => done(true);
        tx.onerror = () => done(false);
        tx.onabort = () => done(false);
      } catch {
        done(false);
      }
    });
  }
}
