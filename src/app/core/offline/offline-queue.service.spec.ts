import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth.service';
import { ConnectionService, ConnectionState } from './connection.service';
import { OFFLINE_OWNER_KEY, OfflineStoreService } from './offline-store.service';
import { OfflineQueueService, QueueResult, newOpId } from './offline-queue.service';
import { useTestDb, op } from './offline-store.service.spec';

/** Wait (real time) until the queue has sent a request to the mock server. */
async function nextRequest(mock: HttpTestingController, url: string, ms = 2000): Promise<TestRequest> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const found = mock.match(url);
    if (found.length) return found[0];
    await new Promise(r => setTimeout(r, 10));
  }
  throw new Error('No request to ' + url);
}

const settle = () => new Promise(r => setTimeout(r, 30));

describe('OfflineQueueService', () => {
  let user$: BehaviorSubject<any>;
  let state$: BehaviorSubject<ConnectionState>;
  let store: OfflineStoreService;
  let drop: () => Promise<void>;
  let queue: OfflineQueueService;
  let mock: HttpTestingController;

  const connection = () => ({ state$, get state() { return state$.value; } });

  beforeEach(() => {
    localStorage.removeItem(OFFLINE_OWNER_KEY);
    user$ = new BehaviorSubject<any>(null);
    state$ = new BehaviorSubject<ConnectionState>('online');
    store = new OfflineStoreService();
    drop = useTestDb(store);
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: { user: user$ } },
        { provide: OfflineStoreService, useValue: store },
        { provide: ConnectionService, useValue: connection() }
      ]
    });
    mock = TestBed.inject(HttpTestingController);
    queue = new OfflineQueueService(TestBed.inject(HttpClient), TestBed.inject(AuthService), store,
      TestBed.inject(ConnectionService), TestBed.inject(NgZone));
  });

  afterEach(async () => {
    queue.ngOnDestroy();
    await drop();
    localStorage.removeItem(OFFLINE_OWNER_KEY);
  });

  const signIn = async (id = 'u1') => { user$.next({ _id: id }); await settle(); };

  it('makes ids in the shape the server accepts', () => {
    expect(newOpId()).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(newOpId()).not.toBe(newOpId());
  });

  it('refuses to save when nobody is signed in', async () => {
    await expectAsync(queue.enqueue({ kind: 'k', label: 'L', method: 'POST', url: '/x' })).toBeRejected();
  });

  it('sends a saved action with its id and time, then removes it', async () => {
    await signIn();
    const results: QueueResult[] = [];
    queue.results$.subscribe(r => results.push(r));
    const saved = await queue.enqueue({ kind: 'door', label: 'Door', method: 'POST', url: '/x', body: { a: 1 } });
    const req = await nextRequest(mock, '/x');
    expect(req.request.headers.get('X-Op-Id')).toBe(saved.opId);
    expect(req.request.headers.get('X-Happened-At')).toBe(saved.createdAt);
    expect(req.request.body).toEqual({ a: 1 });
    req.flush({ ok: true }, { status: 201, statusText: 'Created' });
    await settle();
    expect(queue.pending$.value).toEqual([]);
    expect(results[0].ok).toBeTrue();
    expect(results[0].op.kind).toBe('door');
    expect(store.pendingNow).toBe(0);
  });

  it('keeps an action while offline and sends it when the connection comes back', async () => {
    state$.next('offline');
    await signIn();
    await queue.enqueue({ kind: 'k', label: 'L', method: 'POST', url: '/x' });
    await settle();
    mock.expectNone('/x');
    expect(queue.pending$.value.length).toBe(1);
    expect(store.pendingNow).toBe(1);
    state$.next('online');
    (await nextRequest(mock, '/x')).flush({});
    await settle();
    expect(queue.pending$.value).toEqual([]);
  });

  it('Phase 4: backup gate actions wait a random 0–5 s after reconnecting', async () => {
    state$.next('offline');
    await signIn();
    const saved = await queue.enqueue({ kind: 'backup-gate', label: 'Admit', method: 'POST', url: '/g', jitter: true });
    expect(saved.jitter).toBeTrue();
    await settle();
    spyOn(Math, 'random').and.returnValue(0.05); // 250 ms
    state$.next('online');
    await settle();
    mock.expectNone('/g');
    (await nextRequest(mock, '/g', 2000)).flush({ applied: true });
    await settle();
    expect(queue.pending$.value).toEqual([]);
  });

  it('sends oldest first, one at a time', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'second', url: '/2', createdAt: '2026-12-01T10:05:00.000Z' }));
    await store.putOp(op({ opId: 'first', url: '/1', createdAt: '2026-12-01T10:00:00.000Z' }));
    await signIn();
    const r1 = await nextRequest(mock, '/1');
    mock.expectNone('/2');
    r1.flush({});
    (await nextRequest(mock, '/2')).flush({});
    await settle();
    expect(queue.pending$.value).toEqual([]);
  });

  it('a refused action goes to "Couldn\'t send" with the reason, and the rest still go', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'a', url: '/1', createdAt: '2026-12-01T10:00:00.000Z' }));
    await store.putOp(op({ opId: 'b', url: '/2', createdAt: '2026-12-01T10:05:00.000Z' }));
    await signIn();
    (await nextRequest(mock, '/1')).flush({ message: 'The session is full.' }, { status: 400, statusText: 'Bad' });
    (await nextRequest(mock, '/2')).flush({});
    await settle();
    expect(queue.failed$.value.length).toBe(1);
    expect(queue.failed$.value[0].error).toBe('The session is full.');
    expect(queue.pending$.value).toEqual([]);
    await queue.dismissFailed('a');
    expect(queue.failed$.value).toEqual([]);
  });

  it('no answer: waits, and stops trying the rest for now', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'a', url: '/1', createdAt: '2026-12-01T10:00:00.000Z' }));
    await store.putOp(op({ opId: 'b', url: '/2', createdAt: '2026-12-01T10:05:00.000Z' }));
    await signIn();
    (await nextRequest(mock, '/1')).error(new ProgressEvent('error'), { status: 0 });
    await settle();
    mock.expectNone('/2');
    const a = queue.pending$.value.find(o => o.opId === 'a')!;
    expect(a.attempts).toBe(1);
    expect(a.nextTryAt!).toBeGreaterThan(Date.now());
    // A normal tick skips it until its time; "Send now" doesn't wait.
    await queue.flush();
    mock.expectNone('/1');
    const sending = queue.sendNow();
    (await nextRequest(mock, '/1')).flush({});
    (await nextRequest(mock, '/2')).flush({});
    await sending;
    expect(queue.pending$.value).toEqual([]);
  });

  it('a server error keeps the action, and the later ones wait behind it', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'a', url: '/1', createdAt: '2026-12-01T10:00:00.000Z' }));
    await store.putOp(op({ opId: 'b', url: '/2', createdAt: '2026-12-01T10:05:00.000Z' }));
    await signIn();
    (await nextRequest(mock, '/1')).flush({}, { status: 503, statusText: 'Down' });
    await settle();
    mock.expectNone('/2');
    expect(queue.pending$.value.map(o => o.opId)).toEqual(['a', 'b']);
    expect(queue.pending$.value[0].attempts).toBe(1);
  });

  it('401: pauses until the same user signs in again, and keeps the action', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'a', url: '/1' }));
    await signIn();
    (await nextRequest(mock, '/1')).flush('Error: Please Login', { status: 401, statusText: 'Unauthorized' });
    await settle();
    user$.next(null);              // AuthService: session expired
    await settle();
    expect((await store.opsFor('u1')).length).toBe(1);
    await signIn('u1');
    (await nextRequest(mock, '/1')).flush({});
    await settle();
    expect(queue.pending$.value).toEqual([]);
  });

  it('never sends another user\'s actions, and a new user on the phone wipes them', async () => {
    await store.claimFor('u1');
    await store.putOp(op({ opId: 'a', url: '/1' }));
    await signIn('u2');
    await settle();
    mock.expectNone('/1');
    expect(await store.opsFor('u1')).toEqual([]);
  });
});
