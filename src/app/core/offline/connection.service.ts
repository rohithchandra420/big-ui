import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ConnectionState = 'online' | 'weak' | 'offline';

/** A JSON read slower than this counts as a sign of a weak connection. */
export const SLOW_REQUEST_MS = 6000;
/** Fast answers in a row needed to call the connection good again. */
export const FAST_TO_RECOVER = 2;
/** With no requests at all for this long, stop showing "slow". */
export const WEAK_IDLE_RESET_MS = 60 * 1000;

/**
 * PWA Phase 3 (P3-1): the connection as staff feel it —
 *  🟢 online, 🟡 weak (answers slow or failing on the network), 🔴 offline.
 * The browser only knows online / offline; "weak" comes from how our own
 * requests went (reported by NetworkInterceptor).
 */
@Injectable({ providedIn: 'root' })
export class ConnectionService implements OnDestroy {
  readonly state$ = new BehaviorSubject<ConnectionState>('online');

  private online = true;
  private weak = false;
  private fastInARow = 0;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  // The browser's own online / offline events (not PwaService, which needs
  // the service worker — this service is used by plain data services too).
  private readonly onOnline = () => this.zone.run(() => this.setOnline(true));
  private readonly onOffline = () => this.zone.run(() => this.setOnline(false));

  constructor(private zone: NgZone) {
    this.online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    this.emit();
  }

  ngOnDestroy(): void {
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    this.clearIdle();
  }

  private setOnline(online: boolean): void {
    if (online === this.online) return;
    this.online = online;
    if (online) {
      // Just back: assume good until requests say otherwise.
      this.weak = false;
      this.fastInARow = 0;
    }
    this.emit();
  }

  get state(): ConnectionState { return this.state$.value; }

  /**
   * One request finished. `networkError` = no answer from the server at all
   * (status 0 or a timeout); `timed` = false for requests whose length says
   * nothing about the connection (file downloads, uploads).
   */
  reportRequest(ms: number, networkError: boolean, timed = true): void {
    if (networkError) {
      this.weak = true;
      this.fastInARow = 0;
    } else if (timed && ms > SLOW_REQUEST_MS) {
      this.weak = true;
      this.fastInARow = 0;
    } else if (this.weak && timed) {
      this.fastInARow += 1;
      if (this.fastInARow >= FAST_TO_RECOVER) {
        this.weak = false;
        this.fastInARow = 0;
      }
    }
    this.armIdleReset();
    this.emit();
  }

  private armIdleReset(): void {
    this.clearIdle();
    if (!this.weak) return;
    // Outside Angular so tests / stability checks aren't held open by it.
    this.zone.runOutsideAngular(() => {
      this.idleTimer = setTimeout(() => this.zone.run(() => {
        this.weak = false;
        this.fastInARow = 0;
        this.emit();
      }), WEAK_IDLE_RESET_MS);
    });
  }

  private clearIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private emit(): void {
    const next: ConnectionState = !this.online ? 'offline' : this.weak ? 'weak' : 'online';
    if (next !== this.state$.value) this.state$.next(next);
  }
}
