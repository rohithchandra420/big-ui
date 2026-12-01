import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, defer, firstValueFrom, of, throwError } from 'rxjs';
import { ConnectionState } from './connection.service';
import { OfflineCacheService, isOfflineNoCopy } from './offline-cache.service';
import { OfflineStoreService } from './offline-store.service';
import { useTestDb } from './offline-store.service.spec';

describe('OfflineCacheService', () => {
  let store: OfflineStoreService;
  let drop: () => Promise<void>;
  let state$: BehaviorSubject<ConnectionState>;
  let user$: BehaviorSubject<any>;
  let cache: OfflineCacheService;

  const noAnswer = () => throwError(() => new HttpErrorResponse({ status: 0 }));

  beforeEach(() => {
    store = new OfflineStoreService();
    drop = useTestDb(store);
    state$ = new BehaviorSubject<ConnectionState>('online');
    user$ = new BehaviorSubject<any>({ _id: 'u1' });
    cache = new OfflineCacheService({ user: user$ } as any, store, { get state() { return state$.value; } } as any);
  });

  afterEach(() => drop());

  it('online: gives the live answer and saves a copy', async () => {
    const r = await firstValueFrom(cache.cachedGet('k', of({ n: 1 })));
    expect(r.fromCache).toBeFalse();
    expect(r.data).toEqual({ n: 1 });
    await new Promise(res => setTimeout(res, 30));
    expect((await store.getCache('u1', 'k'))?.data).toEqual({ n: 1 });
  });

  it('no answer: gives the saved copy with its time', async () => {
    const at = new Date('2026-12-01T10:42:00.000Z');
    await store.putCache('u1', 'k', { n: 7 }, at);
    const r = await firstValueFrom(cache.cachedGet('k', noAnswer()));
    expect(r.fromCache).toBeTrue();
    expect(r.data).toEqual({ n: 7 });
    expect(r.asOf.toISOString()).toBe(at.toISOString());
  });

  it('known offline: does not even try the request', async () => {
    await store.putCache('u1', 'k', { n: 2 });
    let called = false;
    state$.next('offline');
    const r = await firstValueFrom(cache.cachedGet('k', defer(() => { called = true; return of({ n: 99 }); })));
    expect(r.data).toEqual({ n: 2 });
    expect(called).toBeFalse();
  });

  it('no answer and nothing saved: the original error', async () => {
    await expectAsync(firstValueFrom(cache.cachedGet('none', noAnswer()))).toBeRejectedWith(jasmine.any(HttpErrorResponse));
  });

  it('a server error is passed on, never hidden behind an old copy', async () => {
    await store.putCache('u1', 'k', { n: 3 });
    const err = new HttpErrorResponse({ status: 403 });
    await expectAsync(firstValueFrom(cache.cachedGet('k', throwError(() => err)))).toBeRejectedWith(err);
  });

  it('copies belong to one user', async () => {
    await store.putCache('u2', 'k', { n: 4 });
    await expectAsync(firstValueFrom(cache.cachedGet('k', noAnswer()))).toBeRejected();
  });

  describe('copyFirst (P3-2)', () => {
    const all = <T>(o: any) => new Promise<T[]>((res, rej) => { const out: T[] = []; o.subscribe({ next: (v: T) => out.push(v), error: rej, complete: () => res(out) }); });

    it('shows the saved copy first, then the live answer', async () => {
      await store.putCache('u1', 'k', { n: 1 }, new Date('2026-12-01T05:12:00Z'));
      const got = await all<any>(cache.cachedGet('k', of({ n: 2 }), { copyFirst: true }));
      expect(got.length).toBe(2);
      expect(got[0]).toEqual(jasmine.objectContaining({ data: { n: 1 }, fromCache: true, updating: true }));
      expect(got[1]).toEqual(jasmine.objectContaining({ data: { n: 2 }, fromCache: false }));
    });

    it('nothing saved: just the live answer', async () => {
      const got = await all<any>(cache.cachedGet('none', of({ n: 2 }), { copyFirst: true }));
      expect(got.length).toBe(1);
      expect(got[0].fromCache).toBeFalse();
    });

    it('live answer fails (no answer / server trouble): the copy stays, marked "couldn\'t update"', async () => {
      await store.putCache('u1', 'k', { n: 1 });
      const got = await all<any>(cache.cachedGet('k', throwError(() => new HttpErrorResponse({ status: 503 })), { copyFirst: true }));
      expect(got[1]).toEqual(jasmine.objectContaining({ data: { n: 1 }, fromCache: true, updateFailed: true }));
    });

    it('a refusal (4xx) is still an error', async () => {
      await store.putCache('u1', 'k', { n: 1 });
      await expectAsync(all(cache.cachedGet('k', throwError(() => new HttpErrorResponse({ status: 403 })), { copyFirst: true }))).toBeRejected();
    });
  });

  it('offline with nothing saved: an error isOfflineNoCopy() recognises, without trying the request', async () => {
    state$.next('offline');
    let called = false;
    const err = await firstValueFrom(cache.cachedGet('none', defer(() => { called = true; return of(1); }))).catch(e => e);
    expect(isOfflineNoCopy(err)).toBeTrue();
    expect(called).toBeFalse();
  });

  it('expireEventCopies: per-event copies go 3 days after the event ends, or when the event is gone (P3-3)', async () => {
    const now = new Date('2026-12-10T12:00:00Z');
    await store.putCache('u1', 'workshop:door-list:ev1', 1);          // ended 2026-12-05 → gone
    await store.putCache('u1', 'workshop:door-list:ev2', 2);          // ended 2026-12-08 → kept (2 days)
    await store.putCache('u1', 'workshop:lists:ev3:s1', 3);           // event no longer listed → gone
    await store.putCache('u1', 'dashboard:overview:ev1', 4);          // not a per-event prefix → kept
    const removed = await cache.expireEventCopies([
      { _id: 'ev1', endDate: '2026-12-05T00:00:00Z' }, { _id: 'ev2', endDate: '2026-12-08T00:00:00Z' }
    ], ['workshop:door-list', 'workshop:lists'], 3, now);
    expect(removed).toBe(2);
    expect(await store.getCache('u1', 'workshop:door-list:ev1')).toBeUndefined();
    expect(await store.getCache('u1', 'workshop:door-list:ev2')).toBeDefined();
    expect(await store.getCache('u1', 'workshop:lists:ev3:s1')).toBeUndefined();
    expect(await store.getCache('u1', 'dashboard:overview:ev1')).toBeDefined();
  });

  it('peek reads a saved copy without asking the server', async () => {
    await store.putCache('u1', 'k', { n: 5 });
    expect((await cache.peek<{ n: number }>('k'))?.data).toEqual({ n: 5 });
    expect(await cache.peek('missing')).toBeNull();
  });
});
