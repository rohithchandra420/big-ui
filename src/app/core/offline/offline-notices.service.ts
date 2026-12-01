import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Subscription, distinctUntilChanged, map, pairwise, startWith } from 'rxjs';
import { ConnectionService } from './connection.service';
import { OfflineQueueService } from './offline-queue.service';

export type OfflineNoticeKind = 'offline' | 'weak' | 'pending' | 'failed';
export type ClosedNotices = Record<OfflineNoticeKind, boolean>;

const NONE_CLOSED: ClosedNotices = { offline: false, weak: false, pending: false, failed: false };

/**
 * PWA Phase 3 (P3-1): which connection notes the user closed with ✕.
 *  - Offline / Slow: closed until the connection changes again.
 *  - Waiting to send: back when a new change is saved (the count grows).
 *  - Couldn't send: back when another change is refused (the count grows).
 * The status pill (sidebar footer / phone top bar) calls reopenAll().
 * Kept for this visit only (not stored).
 */
@Injectable({ providedIn: 'root' })
export class OfflineNoticesService implements OnDestroy {
  readonly closed$ = new BehaviorSubject<ClosedNotices>({ ...NONE_CLOSED });
  private subs = new Subscription();

  constructor(connection: ConnectionService, queue: OfflineQueueService) {
    this.subs.add(connection.state$.pipe(distinctUntilChanged()).subscribe(() =>
      this.open(['offline', 'weak'])));
    this.subs.add(queue.pending$.pipe(map(p => p.length), startWith(0), pairwise()).subscribe(([before, now]) => {
      if (now > before) this.open(['pending']);
    }));
    this.subs.add(queue.failed$.pipe(map(f => f.length), startWith(0), pairwise()).subscribe(([before, now]) => {
      if (now > before) this.open(['failed']);
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  close(kind: OfflineNoticeKind): void {
    this.closed$.next({ ...this.closed$.value, [kind]: true });
  }

  reopenAll(): void {
    this.closed$.next({ ...NONE_CLOSED });
  }

  private open(kinds: OfflineNoticeKind[]): void {
    const cur = this.closed$.value;
    if (!kinds.some(k => cur[k])) return;
    const next = { ...cur };
    kinds.forEach(k => next[k] = false);
    this.closed$.next(next);
  }
}
