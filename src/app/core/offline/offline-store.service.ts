import { Injectable } from '@angular/core';
import { Idb } from './idb';

/** One action saved while offline (or on a weak connection), waiting to be sent. */
export interface QueuedOp {
  /** The phone's own id for the action — sent as X-Op-Id so it never runs twice. */
  opId: string;
  /** Who saved it. Only that person's session ever sends it. */
  userId: string;
  /** Which feature saved it (e.g. 'workshop-door'), so results reach the right page. */
  kind: string;
  /** Short line shown to the user, e.g. "Door: Asha R. — Pottery 10:00". */
  label: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  body: unknown;
  /** When it happened on the phone (ISO) — sent as X-Happened-At. */
  createdAt: string;
  attempts: number;
  /** pending = will be sent; failed = the server refused it (kept until dismissed). */
  state: 'pending' | 'failed';
  /** The server's reason, for a failed action. */
  error?: string;
  /** Not before this time (ms) — waits after a server / network problem. */
  nextTryAt?: number;
  /** PWA Phase 4: random 0–5 s wait after reconnecting (backup gate actions). */
  jitter?: boolean;
}

/** The last copy of something read online, kept to show offline. */
export interface CachedEntry<T = unknown> {
  /** "<userId>|<key>" */
  id: string;
  userId: string;
  key: string;
  data: T;
  /** When it was read from the server (ISO). */
  asOf: string;
}

/** localStorage: whose offline data is on this device. */
export const OFFLINE_OWNER_KEY = 'offlineOwner';

/**
 * PWA Phase 3 (P3-1): the offline data on this device — the queue of actions
 * to send and the read cache. Has no dependency on AuthService, so AuthService
 * can use it on logout / session expiry without a circular dependency.
 * Every method is safe when IndexedDB is missing: reads give nothing, writes
 * reject (the caller then tells the user it can't be saved offline).
 */
@Injectable({ providedIn: 'root' })
export class OfflineStoreService {
  /** Replaced in tests with a throwaway database. */
  idb = new Idb();

  /**
   * How many of the signed-in user's actions are waiting right now — kept up
   * to date by OfflineQueueService, read synchronously by AuthService.logOut().
   */
  pendingNow = 0;

  // ── queue ─────────────────────────────────────────────
  putOp(op: QueuedOp): Promise<void> {
    return this.idb.put('queue', op);
  }

  removeOp(opId: string): Promise<void> {
    return this.idb.delete('queue', opId);
  }

  /** This user's saved actions, oldest first. */
  async opsFor(userId: string): Promise<QueuedOp[]> {
    const all = await this.safe(() => this.idb.getAll<QueuedOp>('queue'), []);
    return all.filter(o => o.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async pendingCount(userId: string): Promise<number> {
    return (await this.opsFor(userId)).filter(o => o.state === 'pending').length;
  }

  // ── cache ─────────────────────────────────────────────
  putCache<T>(userId: string, key: string, data: T, asOf = new Date()): Promise<void> {
    const entry: CachedEntry<T> = { id: `${userId}|${key}`, userId, key, data, asOf: asOf.toISOString() };
    return this.idb.put('cache', entry);
  }

  getCache<T>(userId: string, key: string): Promise<CachedEntry<T> | undefined> {
    return this.safe(() => this.idb.get<CachedEntry<T>>('cache', `${userId}|${key}`), undefined);
  }

  /** Every saved copy on this device (for the clean-up of old event data). */
  allCache(): Promise<CachedEntry[]> {
    return this.safe(() => this.idb.getAll<CachedEntry>('cache'), []);
  }

  removeCache(id: string): Promise<void> {
    return this.safe(() => this.idb.delete('cache', id), undefined);
  }

  /** Session expired: drop every saved copy (the queue stays, it sends after the same user logs in). */
  clearCache(): Promise<void> {
    return this.safe(() => this.idb.clear('cache'), undefined);
  }

  // ── ownership ─────────────────────────────────────────
  /**
   * Someone signed in. If the data on this device belongs to someone else,
   * remove all of it first (phones are personal; this only happens when a
   * phone changes hands).
   */
  async claimFor(userId: string): Promise<void> {
    const owner = this.readOwner();
    if (owner && owner !== userId) await this.clearAll();
    this.writeOwner(userId);
  }

  /** Deliberate logout: remove everything this device holds for anyone. */
  async clearAll(): Promise<void> {
    await this.safe(() => this.idb.clear('queue'), undefined);
    await this.safe(() => this.idb.clear('cache'), undefined);
    this.writeOwner(null);
  }

  private async safe<R>(fn: () => Promise<R>, fallback: R): Promise<R> {
    try { return await fn(); } catch { return fallback; }
  }

  private readOwner(): string | null {
    try { return localStorage.getItem(OFFLINE_OWNER_KEY); } catch { return null; }
  }

  private writeOwner(userId: string | null): void {
    try {
      if (userId) localStorage.setItem(OFFLINE_OWNER_KEY, userId);
      else localStorage.removeItem(OFFLINE_OWNER_KEY);
    } catch { /* private mode — ownership not remembered */ }
  }
}
