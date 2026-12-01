/**
 * PWA Phase 3 (P3-1): a very small promise wrapper around IndexedDB — only the
 * calls the offline queue and read cache need (get / put / delete / getAll /
 * clear). Written in-house on purpose: no package, nothing to keep updated.
 *
 * One database, two stores:
 *  - "queue": actions saved offline, waiting to be sent (key: opId);
 *  - "cache": the last copy of data read online (key: id = "<userId>|<key>").
 * Every record carries its userId, so one person's data is never shown to
 * or sent for another.
 */
export const OFFLINE_DB_NAME = 'big-offline';
export const OFFLINE_DB_VERSION = 1;
export type OfflineStoreName = 'queue' | 'cache';

const KEY_PATHS: Record<OfflineStoreName, string> = { queue: 'opId', cache: 'id' };

export class Idb {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly name = OFFLINE_DB_NAME) { }

  /** False where the browser offers no IndexedDB (very old / locked-down browsers). */
  static available(): boolean {
    try { return typeof indexedDB !== 'undefined' && indexedDB !== null; } catch { return false; }
  }

  get<T>(store: OfflineStoreName, key: string): Promise<T | undefined> {
    return this.run<T | undefined>(store, 'readonly', s => s.get(key));
  }

  getAll<T>(store: OfflineStoreName): Promise<T[]> {
    return this.run<T[]>(store, 'readonly', s => s.getAll());
  }

  put<T>(store: OfflineStoreName, value: T): Promise<void> {
    return this.run<IDBValidKey>(store, 'readwrite', s => s.put(value)).then(() => undefined);
  }

  delete(store: OfflineStoreName, key: string): Promise<void> {
    return this.run<undefined>(store, 'readwrite', s => s.delete(key)).then(() => undefined);
  }

  clear(store: OfflineStoreName): Promise<void> {
    return this.run<undefined>(store, 'readwrite', s => s.clear()).then(() => undefined);
  }

  /** Close the connection (tests delete the database afterwards). */
  close(): void {
    const p = this.dbPromise;
    this.dbPromise = null;
    p?.then(db => db.close()).catch(() => undefined);
  }

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (!Idb.available()) { reject(new Error('IndexedDB is not available')); return; }
      const req = indexedDB.open(this.name, OFFLINE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        (Object.keys(KEY_PATHS) as OfflineStoreName[]).forEach(s => {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEY_PATHS[s] });
        });
      };
      req.onsuccess = () => {
        const db = req.result;
        // Another tab opened a newer version: let it upgrade, reopen next time.
        db.onversionchange = () => { db.close(); this.dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    });
    // A failed open is retried on the next call.
    this.dbPromise.catch(() => { this.dbPromise = null; });
    return this.dbPromise;
  }

  private run<R>(store: OfflineStoreName, mode: IDBTransactionMode,
                 action: (s: IDBObjectStore) => IDBRequest): Promise<R> {
    return this.open().then(db => new Promise<R>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = action(tx.objectStore(store));
      let result: R;
      req.onsuccess = () => { result = req.result as R; };
      // Resolve once the transaction is committed, so a write is really saved.
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || req.error);
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    }));
  }
}
