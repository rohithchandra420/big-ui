import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Subject, Subscription, distinctUntilChanged, filter, firstValueFrom, map } from 'rxjs';
import { AuthService } from '../auth.service';
import { ConnectionService } from './connection.service';
import { NO_AUTO_RETRY, REQUEST_TIMEOUT_MS } from './network.interceptor';
import { OfflineStoreService, QueuedOp } from './offline-store.service';

/** Check for something to send this often while actions are waiting. */
export const FLUSH_TICK_MS = 30 * 1000;
/** Wait after a server / network problem: 30 s, 1 min, 2 min … up to 10 min. */
export const BACKOFF_BASE_MS = 30 * 1000;
export const BACKOFF_MAX_MS = 10 * 60 * 1000;
/** One saved action gets this long to answer before it counts as "no answer". */
export const SEND_TIMEOUT_MS = 20 * 1000;
/**
 * PWA Phase 4: after the connection comes back, a phone holding "jitter"
 * actions (backup gate) waits a random 0–5 s before sending, so several backup
 * phones reconnecting at the same moment don't all arrive at once.
 */
export const RECONNECT_JITTER_MS = 5 * 1000;

/** What happened to one saved action — features listen to their own `kind`. */
export interface QueueResult {
  op: QueuedOp;
  ok: boolean;
  status: number;
  body: unknown;
}

export interface EnqueueRequest {
  kind: string;
  label: string;
  method: QueuedOp['method'];
  url: string;
  body?: unknown;
  /** PWA Phase 4: wait a random 0–5 s after reconnecting before sending. */
  jitter?: boolean;
}

/** A phone-made id (crypto.randomUUID where offered; same shape otherwise). */
export function newOpId(): string {
  const c: Crypto | undefined = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * PWA Phase 3 (P3-1): actions saved while offline (or when the connection is
 * too weak), sent one at a time, oldest first, once the phone is back online.
 *
 * - Each action carries X-Op-Id (never runs twice on the server) and
 *   X-Happened-At (when it really happened).
 * - Sent when: the connection comes back, the app starts, the same user logs
 *   in again, every 30 s while some are waiting, or "Send now".
 * - Server accepts (2xx) → removed. Server refuses (4xx other than 401 / 408 /
 *   409 / 429) → kept as "Couldn't send" with the reason until dismissed.
 *   401 → paused until that same user logs in again. No answer / 5xx / 408 /
 *   409 / 429 → tried again later (30 s, doubling, max 10 min), and the
 *   actions after it wait too, so actions always arrive in the order saved.
 * - Only the user who saved an action ever sends it. iPhones have no
 *   background sync: actions are sent while the app is open.
 * Nothing in the app uses the queue yet — P3-3 onwards.
 */
@Injectable({ providedIn: 'root' })
export class OfflineQueueService implements OnDestroy {
  /** This user's actions waiting to be sent. */
  readonly pending$ = new BehaviorSubject<QueuedOp[]>([]);
  /** This user's actions the server refused. */
  readonly failed$ = new BehaviorSubject<QueuedOp[]>([]);
  readonly sending$ = new BehaviorSubject<boolean>(false);
  readonly results$ = new Subject<QueueResult>();

  private userId: string | null = null;
  private flushing = false;
  private paused = false;
  private tick: ReturnType<typeof setInterval> | null = null;
  private subs = new Subscription();

  constructor(private http: HttpClient, private auth: AuthService,
              private store: OfflineStoreService, private connection: ConnectionService,
              private zone: NgZone) {
    this.subs.add(this.auth.user.pipe(
      map(u => u?._id || null),
      distinctUntilChanged()
    ).subscribe(id => this.onUser(id)));

    this.subs.add(this.connection.state$.pipe(
      distinctUntilChanged(),
      filter(s => s === 'online')
    ).subscribe(() => this.flushAfterReconnect()));
  }

  /** Back online: send at once, or after a random short wait when backup-gate actions wait (Phase 4). */
  private flushAfterReconnect(): void {
    if (this.pending$.value.some(o => o.jitter)) {
      const wait = Math.floor(Math.random() * RECONNECT_JITTER_MS);
      this.zone.runOutsideAngular(() => setTimeout(() => this.zone.run(() => this.flush(true)), wait));
      return;
    }
    this.flush(true);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.stopTick();
  }

  /** Save an action to send later. Rejects when this device can't store it. */
  async enqueue(req: EnqueueRequest): Promise<QueuedOp> {
    if (!this.userId) throw new Error('Not signed in');
    const op: QueuedOp = {
      opId: newOpId(),
      userId: this.userId,
      kind: req.kind,
      label: req.label,
      method: req.method,
      url: req.url,
      body: req.body ?? null,
      ...(req.jitter ? { jitter: true } : {}),
      createdAt: new Date().toISOString(),
      attempts: 0,
      state: 'pending'
    };
    await this.store.putOp(op);
    await this.refresh();
    this.flush();
    return op;
  }

  /** "Send now": try everything waiting straight away. */
  sendNow(): Promise<void> {
    return this.flush(true);
  }

  /** Remove a refused action from the "Couldn't send" list. */
  async dismissFailed(opId: string): Promise<void> {
    const op = this.failed$.value.find(o => o.opId === opId);
    if (!op) return;
    await this.store.removeOp(opId);
    await this.refresh();
  }

  /**
   * Send what is waiting, one at a time. `now` ignores the wait after earlier
   * problems (connection just came back, or "Send now").
   */
  async flush(now = false): Promise<void> {
    if (this.flushing || this.paused || !this.userId) return;
    if (this.connection.state === 'offline') return;
    this.flushing = true;
    this.sending$.next(true);
    try {
      const userId = this.userId;
      const ops = (await this.store.opsFor(userId)).filter(o => o.state === 'pending');
      for (const op of ops) {
        if (this.userId !== userId || this.paused) break;
        // Keep the order: while the oldest is waiting, the rest wait too.
        if (!now && op.nextTryAt && op.nextTryAt > Date.now()) break;
        const keepGoing = await this.sendOne(op);
        if (!keepGoing) break;
      }
    } finally {
      this.flushing = false;
      this.sending$.next(false);
      await this.refresh();
    }
  }

  /** Returns false when sending should stop for now (no connection / logged out). */
  private async sendOne(op: QueuedOp): Promise<boolean> {
    const headers = new HttpHeaders({ 'X-Op-Id': op.opId, 'X-Happened-At': op.createdAt });
    const context = new HttpContext().set(REQUEST_TIMEOUT_MS, SEND_TIMEOUT_MS).set(NO_AUTO_RETRY, true);
    try {
      const res = await firstValueFrom(this.http.request(op.method, op.url, {
        body: op.body, headers, context, observe: 'response'
      }));
      await this.store.removeOp(op.opId);
      this.results$.next({ op, ok: true, status: res.status, body: res.body });
      return true;
    } catch (e) {
      const err = e as HttpErrorResponse;
      const status = err?.status ?? 0;
      if (status === 401) {
        // Session over: AuthService has already sent them to the login page.
        this.paused = true;
        return false;
      }
      const tryLater = status === 0 || status >= 500 || [408, 409, 429].includes(status);
      if (tryLater) {
        const attempts = op.attempts + 1;
        const wait = Math.min(BACKOFF_BASE_MS * 2 ** (attempts - 1), BACKOFF_MAX_MS);
        await this.store.putOp({ ...op, attempts, nextTryAt: Date.now() + wait });
        // Stop here: the rest wait behind it, so actions always arrive in order.
        return false;
      }
      const message = (err?.error && (err.error.message || err.error.errors?.[0]?.msg))
        || (typeof err?.error === 'string' ? err.error : '') || `Refused (${status})`;
      const failed: QueuedOp = { ...op, attempts: op.attempts + 1, state: 'failed', error: String(message).slice(0, 300) };
      await this.store.putOp(failed);
      this.results$.next({ op: failed, ok: false, status, body: err?.error });
      return true;
    }
  }

  private async onUser(id: string | null): Promise<void> {
    if (!id) {
      // Logged out or session expired: stop; AuthService decides what is wiped.
      this.userId = null;
      this.stopTick();
      this.pending$.next([]);
      this.failed$.next([]);
      this.store.pendingNow = 0;
      return;
    }
    await this.store.claimFor(id);
    this.userId = id;
    this.paused = false;
    this.askToKeepData();
    await this.refresh();
    this.flush(true);
  }

  private async refresh(): Promise<void> {
    const ops = this.userId ? await this.store.opsFor(this.userId) : [];
    this.pending$.next(ops.filter(o => o.state === 'pending'));
    this.failed$.next(ops.filter(o => o.state === 'failed'));
    this.store.pendingNow = this.pending$.value.length;
    if (this.pending$.value.length) this.startTick(); else this.stopTick();
  }

  private startTick(): void {
    if (this.tick) return;
    this.zone.runOutsideAngular(() => {
      this.tick = setInterval(() => this.zone.run(() => this.flush()), FLUSH_TICK_MS);
    });
  }

  private stopTick(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }

  /** Ask the browser not to clear this data when the phone runs low on space. */
  private askToKeepData(): void {
    try {
      const storage = (navigator as any).storage;
      if (storage?.persist) storage.persist().catch(() => undefined);
    } catch { /* not offered — fine */ }
  }
}
