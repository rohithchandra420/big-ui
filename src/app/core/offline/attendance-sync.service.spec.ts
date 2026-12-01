import { BehaviorSubject, Subject } from 'rxjs';
import { ATTENDANCE_KIND, AttendanceSyncService } from './attendance-sync.service';
import { QueueResult } from './offline-queue.service';

describe('AttendanceSyncService (PWA Phase 3, P3-5)', () => {
  let results$: Subject<QueueResult>;
  let user$: BehaviorSubject<any>;
  let svc: AttendanceSyncService;
  const op = (body: any, extra: any = {}) => ({
    opId: 'op1', userId: 'u9', kind: ATTENDANCE_KIND, label: 'Attendance', method: 'POST',
    url: 'https://api/department/d1/attendance', body, createdAt: '', attempts: 0, state: 'pending', ...extra
  }) as any;

  beforeEach(() => {
    localStorage.removeItem('attendanceConflicts:u9');
    results$ = new Subject();
    user$ = new BehaviorSubject<any>({ _id: 'u9' });
    svc = new AttendanceSyncService({ results$ } as any, { user: user$ } as any);
  });

  afterEach(() => localStorage.removeItem('attendanceConflicts:u9'));

  it('keeps the slots another department held, with names, for the next My Department visit', () => {
    results$.next({ ok: true, status: 200, op: op({ date: '2026-12-01', names: { u1: 'Asha Rao' } }),
      body: { conflicts: [{ userId: 'u1', slot: 'morning', existingDepartment: { _id: 'd9', name: 'Decor' } }] } });
    expect(svc.items$.value).toEqual([jasmine.objectContaining({ id: 'op1', deptId: 'd1', date: '2026-12-01', names: { u1: 'Asha Rao' } })]);
    expect(JSON.parse(localStorage.getItem('attendanceConflicts:u9')!).length).toBe(1);
  });

  it('ignores saves without conflicts and other kinds of actions', () => {
    results$.next({ ok: true, status: 200, op: op({ date: 'x' }), body: { conflicts: [] } });
    results$.next({ ok: true, status: 200, op: op({}, { kind: 'workshop-door' }), body: { conflicts: [{ userId: 'u1', slot: 'night' }] } });
    expect(svc.items$.value).toEqual([]);
  });

  it('remove() clears one; another user on the phone sees none', () => {
    results$.next({ ok: true, status: 200, op: op({ date: 'd', names: {} }), body: { conflicts: [{ userId: 'u1', slot: 'night' }] } });
    user$.next({ _id: 'u2' });
    expect(svc.items$.value).toEqual([]);
    user$.next({ _id: 'u9' });
    expect(svc.items$.value.length).toBe(1);
    svc.remove('op1');
    expect(svc.items$.value).toEqual([]);
    expect(localStorage.getItem('attendanceConflicts:u9')).toBeNull();
  });
});
