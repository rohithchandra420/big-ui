import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, Subscription, distinctUntilChanged, filter, tap } from 'rxjs';
import { environment } from 'src/environments/environment.development';

import { Ticket } from '../models/ticket.model';
import { EventService } from '../core/event.service';
import { NotificationService } from '../core/notification.service';
import { ConnectionService } from '../core/offline/connection.service';
import { Cached, OfflineCacheService } from '../core/offline/offline-cache.service';
import { OfflineQueueService } from '../core/offline/offline-queue.service';
import { BOX_OFFICE_COPY_PREFIX, BoxOfficeService } from './box-office.service';
import { BackupList, BandRow, OfflineBandAction, applyLocally, currentBandCode } from './backup-offline';
import { bandCodeFrom } from '../workshops/door-offline';

/** localStorage: this phone's own id for the backup gate (kept across logins). */
export const DEVICE_ID_KEY = 'bigDeviceId';
/** OfflineQueueService kind for backup gate actions. */
export const BACKUP_GATE_KIND = 'backup-gate';
/** The backup phone refreshes its saved bookings + band codes this often while online. */
export const BACKUP_REFRESH_MS = 5 * 60 * 1000;
export const BACKUP_STATE_PREFIX = 'boxoffice:backup';
export const BACKUP_BANDS_PREFIX = 'boxoffice:bands';

export interface BackupDeviceRow {
  _id: string;
  /** Whoever last used it as the backup. */
  name: string;
  onBy: string;
  onAt: string;
  thisDevice: boolean;
}

export interface BackupState {
  limit: number;
  running: boolean;
  devices: BackupDeviceRow[];
  thisDevice: boolean;
  canSwitch: boolean;
  /** Manage group only. */
  openIssues?: number;
}

export interface BackupIssueSide {
  code: string | null;
  at: string | null;
  by: string;
  backup: boolean;
  phone: string;
  ownerName: string;
  ownerStaff: boolean;
  replaced: boolean;
}

export interface BackupIssue {
  _id: string;
  action: 'admit' | 'link' | 'replace';
  kind: 'admitted_twice' | 'band_used' | 'has_band' | 'band_changed';
  createdAt: string;
  pass: { _id: string; name: string; bookingId: string | null; orderId: number | null; ticketId: string | null } | null;
  tried: BackupIssueSide;
  kept: BackupIssueSide;
  resolved: boolean;
  resolvedAt: string | null;
  resolvedBy: string;
}

export interface BackupIssueList { open: number; resolved: number; issues: BackupIssue[]; }

/** Answer to an offline action (body of the server's 200). */
interface OfflineAnswer { applied: boolean; issue?: { kind: string; message: string } | null; }

/** This phone's id (made once, kept in localStorage). */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id || !/^[A-Za-z0-9-]{8,64}$/.test(id)) {
      const c: Crypto | undefined = (globalThis as any).crypto;
      id = c?.randomUUID ? c.randomUUID() : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'dev-no-storage-0';
  }
}

/**
 * PWA Phase 4 — backup gate phones (PWA_CONTEXT.md "Phase 4").
 * - state$: who is a backup for the active event, and whether THIS phone is
 *   (saved on the phone, so it is still known offline).
 * - On a backup phone, while online: bookings + band codes saved every 5 min.
 * - Offline on a backup phone: Admit / Link / Replace are saved in the queue
 *   (sent when back online, after a random 0–5 s wait) and shown at once in
 *   the phone's own copies.
 */
@Injectable({ providedIn: 'root' })
export class BackupGateService implements OnDestroy {
  private url = environment.URL;
  readonly state$ = new BehaviorSubject<BackupState | null>(null);
  /** The event's band codes saved on this phone (backup phones only). */
  readonly bands$ = new BehaviorSubject<Cached<BackupList> | null>(null);
  /** Saved bookings changed by an offline action — pages showing them reload. */
  readonly changed$ = new BehaviorSubject<number>(0);

  private eventId: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private subs = new Subscription();

  constructor(private http: HttpClient, private events: EventService, private cache: OfflineCacheService,
              private queue: OfflineQueueService, private connection: ConnectionService,
              private boxOffice: BoxOfficeService, private notify: NotificationService, private zone: NgZone) {
    this.subs.add(this.events.activeEvent.subscribe(ev => {
      this.eventId = ev?._id ?? null;
      this.state$.next(null);
      this.bands$.next(null);
      if (this.eventId) this.load();
    }));
    // Back online: fresh state (and a fresh copy on a backup phone).
    this.subs.add(this.connection.state$.pipe(distinctUntilChanged(), filter(s => s === 'online'))
      .subscribe(() => { if (this.eventId) this.load(); }));
    this.subs.add(this.queue.results$.pipe(filter(r => r.op.kind === BACKUP_GATE_KIND))
      .subscribe(r => this.onResult(r.ok, r.body as OfflineAnswer, r.op.label)));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.stopTimer();
  }

  get device(): string { return deviceId(); }
  get isBackup(): boolean { return !!this.state$.value?.thisDevice; }

  /** Who is a backup now (live, or the copy saved on this phone). */
  load(): void {
    const eventId = this.eventId;
    if (!eventId) return;
    const params = new HttpParams().set('event', eventId).set('device', this.device);
    this.cache.cachedGet<BackupState>(`${BACKUP_STATE_PREFIX}:${eventId}`,
      this.http.get<BackupState>(this.url + '/box-office/backup', { params })).subscribe({
      next: (c) => { if (eventId === this.eventId) this.setState(c.data, !c.fromCache); },
      error: () => { /* no access / no copy: no backup gate shown */ }
    });
  }

  /** Switch THIS phone on / off. `replace` = a phone switched off to make room. */
  setThisPhone(on: boolean, replace?: string): Observable<BackupState> {
    return this.http.put<BackupState>(this.url + '/box-office/backup',
      { event: this.eventId, device: this.device, on, ...(replace ? { replace } : {}) })
      .pipe(tap(s => this.applyLive(s)));
  }

  switchOff(id: string): Observable<BackupState> {
    return this.http.put<BackupState>(`${this.url}/box-office/backup/${id}/off`, {},
      { params: new HttpParams().set('device', this.device) }).pipe(tap(s => this.applyLive(s)));
  }

  issues(state: 'open' | 'resolved'): Observable<BackupIssueList> {
    return this.http.get<BackupIssueList>(this.url + '/box-office/backup-issues', {
      params: new HttpParams().set('event', this.eventId || '').set('state', state)
    });
  }

  resolve(id: string): Observable<BackupIssue> {
    return this.http.put<BackupIssue>(`${this.url}/box-office/backup-issues/${id}/resolve`, {});
  }

  /** A live state was received: save it and start / stop the 5-minute refresh. */
  private applyLive(s: BackupState): void {
    if (this.eventId) this.cache.save(`${BACKUP_STATE_PREFIX}:${this.eventId}`, s).catch(() => undefined);
    this.setState(s, true);
  }

  private setState(s: BackupState, live: boolean): void {
    this.state$.next(s);
    if (s.thisDevice) {
      this.loadSavedBands();
      if (live) this.refreshCopies();
      this.startTimer();
    } else {
      this.stopTimer();
      this.bands$.next(null);
    }
  }

  private async loadSavedBands(): Promise<void> {
    if (!this.eventId || this.bands$.value) return;
    const saved = await this.cache.peek<BackupList>(`${BACKUP_BANDS_PREFIX}:${this.eventId}`);
    if (saved && !this.bands$.value) this.bands$.next(saved);
  }

  /** Backup phone, online: save the bookings and band codes again. */
  refreshCopies(): void {
    const eventId = this.eventId;
    if (!eventId || !this.isBackup || this.connection.state === 'offline') return;
    const params = new HttpParams().set('event', eventId).set('device', this.device);
    this.cache.cachedGet<BackupList>(`${BACKUP_BANDS_PREFIX}:${eventId}`,
      this.http.get<BackupList>(this.url + '/box-office/backup-list', { params })).subscribe({
      next: (c) => { if (eventId === this.eventId) this.bands$.next(c); },
      error: (e) => { if (e?.status === 403) this.load(); }
    });
    this.boxOffice.getAllTicketsSaved(eventId).subscribe({
      next: () => this.changed$.next(this.changed$.value + 1),
      error: () => undefined
    });
  }

  private startTimer(): void {
    if (this.timer) return;
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(() => this.zone.run(() => this.refreshCopies()), BACKUP_REFRESH_MS);
    });
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Backup phone: the band codes to check against (null = none saved yet). */
  get bandRows(): BandRow[] | null { return this.bands$.value?.data?.bands ?? null; }

  /**
   * Save an Admit / Link / Replace made offline on this backup phone. It is
   * sent when the phone is back online; the phone's copies show it now.
   */
  async saveOffline(action: OfflineBandAction, passId: string, personName: string, raw: string, reason = ''): Promise<void> {
    const eventId = this.eventId;
    if (!eventId) throw new Error('No event');
    const { code } = bandCodeFrom(raw);
    const bands = this.bandRows ?? [];
    const base = { offline: true, device: this.device };
    const label = `${action === 'admit' ? 'Admit' : action === 'link' ? 'Link band' : 'Replace band'}: ${personName}`;
    const req = action === 'admit'
      ? { url: this.url + '/box-office/checkIn', body: { _id: passId, band: raw, ...base } }
      : action === 'link'
        ? { url: this.url + '/bands/link', body: { passId, raw, ...base } }
        : { url: this.url + '/bands/replace', body: { passId, raw, reason, oldBand: currentBandCode(passId, bands), ...base } };
    await this.queue.enqueue({ kind: BACKUP_GATE_KIND, label, method: 'POST', url: req.url, body: req.body, jitter: true });

    // The phone's own copies show it at once.
    const saved = await this.boxOffice.savedTickets(eventId);
    const next = applyLocally(action, passId, code!, saved?.data ?? [], bands);
    if (saved) await this.cache.save<Ticket[]>(`${BOX_OFFICE_COPY_PREFIX}:${eventId}`, next.tickets, saved.asOf);
    const list = this.bands$.value;
    const asOf = list?.asOf ?? new Date();
    const data: BackupList = { asOf: list?.data?.asOf ?? asOf.toISOString(), bands: next.bands };
    await this.cache.save<BackupList>(`${BACKUP_BANDS_PREFIX}:${eventId}`, data, asOf);
    this.bands$.next({ data, asOf, fromCache: true });
    this.changed$.next(this.changed$.value + 1);
  }

  /** A saved action reached the server. A clash = the first one was kept. */
  private onResult(ok: boolean, body: OfflineAnswer | null, label: string): void {
    if (ok && body && body.applied === false) {
      this.notify.openErrorSnackBar(`${label} — not applied: ${body.issue?.message || 'it clashed'} The first one was kept; it is on Possible duplicate entries.`);
      if (this.isBackup) this.refreshCopies();
    }
  }

}
