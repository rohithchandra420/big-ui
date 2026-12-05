import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, concat, defer, from, of, switchMap, catchError, map, throwError, tap } from 'rxjs';
import { AuthService } from '../auth.service';
import { ConnectionService } from './connection.service';
import { CachedEntry, OfflineStoreService } from './offline-store.service';

/** Data for a page, and whether it is live or the last saved copy. */
export interface Cached<T> {
  data: T;
  /** When this copy was read from the server. */
  asOf: Date;
  /** true = saved copy: show "As of hh:mm" and allow no changes. */
  fromCache: boolean;
  /** copyFirst only: the copy is shown while the live answer is on its way. */
  updating?: boolean;
  /** The live answer didn't come (no answer / server trouble): the copy stays. */
  updateFailed?: boolean;
}

export interface CachedGetOptions {
  /**
   * Show the saved copy straight away, then the live answer (P3-2: Dashboard,
   * Profile, Billboard — pages that only show data). Never for pages where
   * someone acts on what they see while online (My Department attendance).
   */
  copyFirst?: boolean;
}

/** Per-event copies (Workshop door list) are kept this many days after the event ends. */
export const EVENT_COPY_DAYS = 3;

/** Prefixes of per-event copies swept by expireEventCopies() (key "<prefix>:<eventId>…"). */
export const EVENT_COPY_PREFIXES = ['workshop:door-list', 'workshop:lists', 'hospitality:desk-list',
  // P3-6: the event's bookings on Box Office devices (BOX_OFFICE_COPY_PREFIX).
  'boxoffice:tickets',
  // Phase 4: backup gate state + the event's band codes on backup phones.
  'boxoffice:backup', 'boxoffice:bands',
  // P3-7: the Venue Map (VENUE_MAP_COPY_PREFIXES) and the Workshop schedule it shows.
  'venuemap:locations', 'venuemap:areas', 'venuemap:status', 'workshop:schedule'];

/** No answer at all, or the server had trouble — keep showing the copy. */
export function isNoAnswer(err: unknown): boolean {
  return err instanceof HttpErrorResponse && (err.status === 0 || err.status >= 500);
}

/** "Not available offline yet": offline, and this phone has no saved copy. */
export function isOfflineNoCopy(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 0 && err.error === 'offline-no-copy';
}

/**
 * PWA Phase 3: "read offline" (level L1). Wrap a page's GET:
 *   this.cache.cachedGet('dashboard:' + eventId, this.http.get<X>(url))
 * Online: the live answer (and a copy is saved for this user).
 * No answer (offline / weak and failing): the last saved copy, with its time.
 * Offline with nothing saved: an error isOfflineNoCopy() recognises.
 * A server refusal (4xx) is never hidden behind an old copy.
 * Copies belong to one user; logout and session expiry remove them.
 */
@Injectable({ providedIn: 'root' })
export class OfflineCacheService {
  constructor(private auth: AuthService, private store: OfflineStoreService,
              private connection: ConnectionService) { }

  cachedGet<T>(key: string, request$: Observable<T>, opts: CachedGetOptions = {}): Observable<Cached<T>> {
    const userId = this.auth.user?.value?._id;
    if (!userId) return request$.pipe(map(data => ({ data, asOf: new Date(), fromCache: false })));

    const copy = (entry: CachedEntry<T>, extra: Partial<Cached<T>> = {}): Cached<T> =>
      ({ data: entry.data, asOf: new Date(entry.asOf), fromCache: true, ...extra });
    const noCopy = () => new HttpErrorResponse({ status: 0, statusText: 'Offline', error: 'offline-no-copy' });
    const read = () => this.store.getCache<T>(userId, key);
    const live$ = request$.pipe(
      tap(data => { this.store.putCache(userId, key, data).catch(() => undefined); }),
      map(data => ({ data, asOf: new Date(), fromCache: false } as Cached<T>))
    );

    // Known offline: don't wait for a request that can't succeed.
    if (this.connection.state === 'offline') {
      return from(read()).pipe(switchMap(entry => entry ? of(copy(entry)) : throwError(noCopy)));
    }

    if (!opts.copyFirst) {
      return live$.pipe(catchError(err => err instanceof HttpErrorResponse && err.status === 0
        ? from(read()).pipe(switchMap(entry => entry ? of(copy(entry)) : throwError(() => err)))
        : throwError(() => err)));
    }

    return from(read()).pipe(switchMap(entry => {
      if (!entry) return live$;
      return concat(
        of(copy(entry, { updating: true })),
        defer(() => live$).pipe(catchError(err => isNoAnswer(err)
          ? of(copy(entry, { updateFailed: true }))
          : throwError(() => err)))
      );
    }));
  }

  /**
   * PWA Phase 4: replace a saved copy with what this phone changed offline
   * (e.g. a backup gate admit), keeping the copy's time. No-op when signed out.
   */
  async save<T>(key: string, data: T, asOf: Date = new Date()): Promise<void> {
    const userId = this.auth.user?.value?._id;
    if (!userId) return;
    await this.store.putCache(userId, key, data, asOf).catch(() => undefined);
  }

  /** Read a saved copy directly (e.g. a list the page needs only when offline). */
  async peek<T>(key: string): Promise<Cached<T> | null> {
    const userId = this.auth.user?.value?._id;
    if (!userId) return null;
    const entry = await this.store.getCache<T>(userId, key);
    return entry ? { data: entry.data, asOf: new Date(entry.asOf), fromCache: true } : null;
  }

  /**
   * P3-3: per-event copies (keys "<prefix>:<eventId>…", e.g. the Workshop door
   * list) are removed 3 days after their event ends, or when the event is no
   * longer visible to this user. Called whenever the event list loads live.
   */
  async expireEventCopies(events: { _id: string; endDate?: string | null }[], prefixes: string[],
                          days = EVENT_COPY_DAYS, now = new Date()): Promise<number> {
    const ends = new Map(events.map(e => [e._id, e.endDate ? new Date(e.endDate) : null]));
    let removed = 0;
    for (const entry of await this.store.allCache()) {
      const prefix = prefixes.find(p => entry.key.startsWith(p + ':'));
      if (!prefix) continue;
      const eventId = entry.key.slice(prefix.length + 1).split(':')[0];
      const end = ends.get(eventId);
      const gone = !ends.has(eventId) || (end && now.getTime() > end.getTime() + days * 86400000);
      if (gone) { await this.store.removeCache(entry.id); removed++; }
    }
    return removed;
  }
}
