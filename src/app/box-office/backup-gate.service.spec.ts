import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { BackupGateService, BACKUP_GATE_KIND, DEVICE_ID_KEY, deviceId } from './backup-gate.service';
import { ConnectionState } from '../core/offline/connection.service';
import { Ticket } from '../models/ticket.model';

// PWA Phase 4: the backup gate service — state per event, switching, and
// offline Admit / Link / Replace saved in the queue and shown in the copies.
describe('BackupGateService', () => {
  let event$: BehaviorSubject<any>;
  let conn$: BehaviorSubject<ConnectionState>;
  let results$: Subject<any>;
  let saved: Record<string, any>;
  let enqueued: any[];
  let errors: string[];
  let svc: BackupGateService;
  let mock: HttpTestingController;

  const tickets: Ticket[] = [{ _id: 't1', order_id: 5, shopcart: [
    { _id: 'p1', category: 'festival_pass', isAdmitted: false, name: 'Wren Okoye', phone_no: '1', email: 'w@x.io' }
  ] } as unknown as Ticket];

  // OfflineCacheService stand-in: live answers pass through and are saved.
  const cache = {
    cachedGet: (key: string, req$: any) => new (req$.constructor)((sub: any) => req$.subscribe({
      next: (d: any) => { saved[key] = { data: d, asOf: new Date() }; sub.next({ data: d, asOf: new Date(), fromCache: false }); },
      error: (e: any) => sub.error(e), complete: () => sub.complete()
    })),
    save: async (key: string, data: any, asOf: Date) => { saved[key] = { data, asOf }; },
    peek: async (key: string) => saved[key] ? { ...saved[key], fromCache: true } : null
  };

  beforeEach(() => {
    localStorage.setItem(DEVICE_ID_KEY, 'test-device-0001');
    event$ = new BehaviorSubject<any>(null);
    conn$ = new BehaviorSubject<ConnectionState>('online');
    results$ = new Subject();
    saved = {};
    enqueued = [];
    errors = [];
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    mock = TestBed.inject(HttpTestingController);
    const events = { activeEvent: event$, get currentActiveEvent() { return event$.value; } };
    const queue = { results$, enqueue: async (r: any) => { enqueued.push(r); return r; } };
    const connection = { state$: conn$, get state() { return conn$.value; } };
    const boxOffice = {
      getAllTicketsSaved: () => of({ data: tickets, asOf: new Date(), fromCache: false }),
      savedTickets: async () => ({ data: tickets, asOf: new Date('2026-12-05T08:00:00Z'), fromCache: true })
    };
    const notify = { openErrorSnackBar: (m: string) => errors.push(m), openSucessSnackBar: () => undefined };
    svc = new BackupGateService(TestBed.inject(HttpClient), events as any, cache as any, queue as any,
      connection as any, boxOffice as any, notify as any, TestBed.inject(NgZone));
  });

  afterEach(() => {
    svc.ngOnDestroy();
    localStorage.removeItem(DEVICE_ID_KEY);
  });

  const state = (thisDevice: boolean) => ({ limit: 3, running: true, devices: thisDevice ? [{ _id: 'd1', name: 'Wren', thisDevice: true }] : [], thisDevice, canSwitch: true });
  const settle = () => new Promise(r => setTimeout(r, 20));

  it('keeps one device id per phone', () => {
    localStorage.removeItem(DEVICE_ID_KEY);
    const id = deviceId();
    expect(id).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(deviceId()).toBe(id);
  });

  it('loads the state for the active event with this phone\'s id', () => {
    event$.next({ _id: 'e1' });
    const req = mock.expectOne(r => r.url.endsWith('/box-office/backup'));
    expect(req.request.params.get('event')).toBe('e1');
    expect(req.request.params.get('device')).toBe('test-device-0001');
    req.flush(state(false));
    expect(svc.isBackup).toBeFalse();
  });

  it('a backup phone saves the band codes and bookings', async () => {
    event$.next({ _id: 'e1' });
    mock.expectOne(r => r.url.endsWith('/box-office/backup')).flush(state(true));
    await settle();
    mock.expectOne(r => r.url.endsWith('/box-office/backup-list')).flush({ asOf: new Date().toISOString(), bands: [{ c: 'A', p: 'p9', s: 'a' }] });
    expect(svc.isBackup).toBeTrue();
    expect(svc.bandRows?.length).toBe(1);
  });

  it('switching on sends this phone and the one to switch off', () => {
    event$.next({ _id: 'e1' });
    mock.expectOne(r => r.url.endsWith('/box-office/backup')).flush(state(false));
    svc.setThisPhone(true, 'd9').subscribe();
    const req = mock.expectOne(r => r.method === 'PUT' && r.url.endsWith('/box-office/backup'));
    expect(req.request.body).toEqual({ event: 'e1', device: 'test-device-0001', on: true, replace: 'd9' });
    req.flush(state(true));
    mock.match(r => r.url.endsWith('/box-office/backup-list'));
    expect(svc.isBackup).toBeTrue();
  });

  it('an offline Admit is queued (with jitter) and shown in the saved copies', async () => {
    event$.next({ _id: 'e1' });
    mock.expectOne(r => r.url.endsWith('/box-office/backup')).flush(state(true));
    await settle();
    mock.expectOne(r => r.url.endsWith('/box-office/backup-list')).flush({ asOf: new Date().toISOString(), bands: [] });

    const raw = 'https://wallet.example/pay?eventid=BIG9&tagid=Z7';
    await svc.saveOffline('admit', 'p1', 'Wren Okoye', raw);
    expect(enqueued.length).toBe(1);
    expect(enqueued[0].kind).toBe(BACKUP_GATE_KIND);
    expect(enqueued[0].jitter).toBeTrue();
    expect(enqueued[0].url).toContain('/box-office/checkIn');
    expect(enqueued[0].body).toEqual({ _id: 'p1', band: raw, offline: true, device: 'test-device-0001' });
    expect(saved['boxoffice:tickets:e1'].data[0].shopcart[0].isAdmitted).toBeTrue();
    expect(svc.bandRows).toEqual([{ c: 'BIG9:Z7', p: 'p1', s: 'a' }]);
  });

  it('an offline Replace sends the band the phone saw', async () => {
    event$.next({ _id: 'e1' });
    mock.expectOne(r => r.url.endsWith('/box-office/backup')).flush(state(true));
    await settle();
    mock.expectOne(r => r.url.endsWith('/box-office/backup-list')).flush({ asOf: new Date().toISOString(), bands: [{ c: 'BIG9:OLD', p: 'p1', s: 'a' }] });
    await svc.saveOffline('replace', 'p1', 'Wren Okoye', 'https://wallet.example/pay?eventid=BIG9&tagid=NEW', 'Torn');
    expect(enqueued[0].url).toContain('/bands/replace');
    expect(enqueued[0].body.oldBand).toBe('BIG9:OLD');
    expect(enqueued[0].body.reason).toBe('Torn');
  });

  it('tells staff when a saved action clashed at the server', () => {
    results$.next({ op: { kind: BACKUP_GATE_KIND, label: 'Admit: Wren Okoye' }, ok: true, body: { applied: false, issue: { message: 'Already admitted elsewhere.' } } });
    expect(errors[0]).toContain('Admit: Wren Okoye');
    expect(errors[0]).toContain('Possible duplicate entries');
  });
});
