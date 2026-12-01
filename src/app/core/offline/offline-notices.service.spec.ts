import { BehaviorSubject } from 'rxjs';
import { ConnectionState } from './connection.service';
import { OfflineNoticesService } from './offline-notices.service';
import { QueuedOp } from './offline-store.service';

describe('OfflineNoticesService', () => {
  let state$: BehaviorSubject<ConnectionState>;
  let pending$: BehaviorSubject<QueuedOp[]>;
  let failed$: BehaviorSubject<QueuedOp[]>;
  let svc: OfflineNoticesService;
  const ops = (n: number) => Array.from({ length: n }, (_, i) => ({ opId: 'o' + i } as QueuedOp));

  beforeEach(() => {
    state$ = new BehaviorSubject<ConnectionState>('online');
    pending$ = new BehaviorSubject<QueuedOp[]>([]);
    failed$ = new BehaviorSubject<QueuedOp[]>([]);
    svc = new OfflineNoticesService({ state$ } as any, { pending$, failed$ } as any);
  });

  afterEach(() => svc.ngOnDestroy());

  it('starts with nothing closed', () => {
    expect(svc.closed$.value).toEqual({ offline: false, weak: false, pending: false, failed: false });
  });

  it('Offline / Slow stay closed until the connection changes', () => {
    state$.next('offline');
    svc.close('offline');
    state$.next('offline');           // same state again: still closed
    expect(svc.closed$.value.offline).toBeTrue();
    state$.next('online');
    expect(svc.closed$.value.offline).toBeFalse();
  });

  it('"waiting" comes back only when the count grows', () => {
    pending$.next(ops(2));
    svc.close('pending');
    pending$.next(ops(1));
    expect(svc.closed$.value.pending).toBeTrue();
    pending$.next(ops(2));
    expect(svc.closed$.value.pending).toBeFalse();
  });

  it('"couldn\'t send" comes back when another change is refused', () => {
    failed$.next(ops(1));
    svc.close('failed');
    failed$.next(ops(2));
    expect(svc.closed$.value.failed).toBeFalse();
  });

  it('reopenAll opens everything', () => {
    svc.close('offline'); svc.close('weak'); svc.close('pending'); svc.close('failed');
    svc.reopenAll();
    expect(svc.closed$.value).toEqual({ offline: false, weak: false, pending: false, failed: false });
  });
});
