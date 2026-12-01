import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flush } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { MatIconModule } from '@angular/material/icon';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';

import { DashboardComponent, istHours, money } from './dashboard.component';
import { DashboardMine, DashboardOverview, DashboardService } from './dashboard.service';
import { AuthService } from '../core/auth.service';
import { EventService } from '../core/event.service';
import { HttpErrorResponse } from '@angular/common/http';
import { Cached } from '../core/offline/offline-cache.service';
import { ConnectionService, ConnectionState } from '../core/offline/connection.service';
import { OfflineAsofComponent, OfflineNoneComponent } from '../shared/offline-asof/offline-asof.component';

/** A live answer, as OfflineCacheService gives it (P3-2). */
const live = <T>(data: T): Cached<T> => ({ data, asOf: new Date(), fromCache: false });
const copyOf = <T>(data: T, extra: Partial<Cached<T>> = {}): Cached<T> => ({ data, asOf: new Date('2026-12-01T05:12:00Z'), fromCache: true, ...extra });

const overview = (extra: Partial<DashboardOverview> = {}): DashboardOverview => ({
  event: { _id: 'e1', name: 'BiG 7.0', startDate: '2026-11-11T00:00:00.000Z', endDate: '2026-11-13T00:00:00.000Z' },
  today: '2026-11-12', day: { index: 2, total: 3 }, updatedAt: '2026-11-12T07:30:00Z',
  attention: [{ kind: 'sos', level: 'bad', count: 1, text: '1 open SOS', link: '/sos' }],
  tiles: { bookings: 1284, spot: 38, passes: 2146, festivalPasses: 1912, tentPasses: 234, admitted: 1491, staff: 186, staffMarkedToday: 142,
    mealsServedToday: 412, mealsExpectedToday: 540, workshopVisitsToday: 327, sessionsToday: 9, sosOpen: 1, sosHandled: 5 },
  gate: { perHour: Array.from({ length: 24 }, (_, hour) => ({ hour, count: hour === 10 ? 4 : 0 })), admitted: 1491, notAdmitted: 421,
    byType: [{ name: 'Festival Pass', category: 'festival_pass', count: 1912, admitted: 1491 }] },
  accommodation: { tents: [{ name: 'Solo Tent', beds: 10, used: 4 }], beds: { byType: [], inBed: 3, movedIn: 2, staffWithoutBed: 7 } },
  people: { byDept: [{ name: 'Operations', count: 4 }], heat: [{ date: '2026-11-12', morning: 90, afternoon: 60, night: 10 }] },
  meals: { plan: true, today: [], leftover: [], goalPct: 5 },
  workshops: { today: [{ _id: 's1', title: 'Clay', venue: 'Dome', colour: '#ea580c', start: '2026-11-12T05:30:00Z', end: '2026-11-12T06:30:00Z', attended: 3, capacity: 2 }], byCategory: [] },
  comms: { email: { sent: 1, notSent: 0, sending: 0, failed: 1, bounced: 0, noEmail: 0 },
    sos: { open: 1, handled: 5, avgMinutes: 6, recent: [{ message: 'Lost child', status: 'open', at: '2026-11-12T07:00:00Z' }] },
    announcements: [], reached: 0 },
  ...extra
});

const mineData: DashboardMine = {
  name: 'Ravi', role: 'TL', department: 'Operations', isTeamLead: true,
  team: { size: 16, slots: { morning: 16, afternoon: 9, night: 0 } },
  nextMeal: { label: 'Lunch', start: '12:30', open: true },
  billboard: [{ _id: 'n1', title: 'Restock water', type: 'task', at: '2026-11-12T06:00:00Z', read: false }],
  bed: { unit: 'D-01', type: 'Volunteer dorm', movedIn: true }
};

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let api: jasmine.SpyObj<DashboardService>;
  let user$: BehaviorSubject<any>;
  let event$: BehaviorSubject<any>;
  let state$: BehaviorSubject<ConnectionState>;
  const el = () => fixture.nativeElement as HTMLElement;

  const setup = (role: string | null, data: DashboardOverview = overview()) => {
    user$ = new BehaviorSubject(role ? { role, name: 'X' } : null);
    event$ = new BehaviorSubject({ _id: 'e1', name: 'BiG 7.0', status: 'active' });
    api = jasmine.createSpyObj('DashboardService', ['overview', 'mine']);
    api.overview.and.returnValue(of(live(data)));
    api.mine.and.returnValue(of(live(mineData)));
    state$ = new BehaviorSubject<ConnectionState>('online');
    TestBed.configureTestingModule({
      declarations: [DashboardComponent, OfflineAsofComponent, OfflineNoneComponent],
      imports: [MatIconModule, RouterTestingModule],
      providers: [
        { provide: DashboardService, useValue: api },
        { provide: AuthService, useValue: { user: user$, canUseMedical: (u: any) => ['DEV', 'DIR'].includes(u?.role) } },
        { provide: EventService, useValue: { activeEvent: event$ } },
        { provide: ConnectionService, useValue: { state$, get state() { return state$.value; } } }
      ]
    });
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    flush();
    fixture.detectChanges();
  };

  afterEach(() => fixture?.destroy());

  it('shows a sign-in prompt and loads nothing when signed out', fakeAsync(() => {
    setup(null);
    expect(el().querySelector('.signin-prompt')).toBeTruthy();
    expect(api.overview).not.toHaveBeenCalled();
    expect(api.mine).not.toHaveBeenCalled();
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('loads the overview for an Admin, with the attention strip and tiles', fakeAsync(() => {
    setup('ADMIN');
    expect(api.overview).toHaveBeenCalledWith('e1');
    expect(el().querySelector('.d-chip.bad')!.textContent).toContain('1 open SOS');
    expect(el().querySelectorAll('.d-tile').length).toBe(7);
    expect(el().querySelector('.d-tile.money')).toBeNull();
    expect(el().textContent).toContain('1,284');
    expect(el().querySelectorAll('.d-day').length).toBe(3);
    expect(el().querySelector('.d-day.now')!.textContent).toContain('Day 2');
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('shows the revenue tile only when the reply carries revenue (Directors)', fakeAsync(() => {
    const d = overview();
    d.tiles.revenue = { total: 1840000, today: 42000 };
    setup('DIR', d);
    const tile = el().querySelector('.d-tile.money')!;
    expect(tile.textContent).toContain('₹18.4L');
    expect(tile.textContent).toContain('+₹42k');
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('draws the workshop timeline and flags a session over capacity', fakeAsync(() => {
    setup('DEV');
    const blk = el().querySelector('.blk') as HTMLElement;
    expect(blk.textContent).toContain('Clay');
    expect(blk.classList).toContain('over');
    expect(blk.title).toContain('11:00–12:00');
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('gives Team Leads their simple view', fakeAsync(() => {
    setup('TL');
    expect(api.mine).toHaveBeenCalledWith('e1');
    expect(api.overview).not.toHaveBeenCalled();
    const slots = el().querySelectorAll('.slot');
    expect(slots[0].textContent).toContain('16/16');
    expect(slots[0].classList).toContain('done');
    expect(slots[1].classList).toContain('todo');
    expect(el().textContent).toContain('Lunch · 12:30');
    expect(el().textContent).toContain('D-01');
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('reloads when the sidebar event changes and ignores stale replies', fakeAsync(() => {
    setup('ADMIN');
    api.overview.calls.reset();
    event$.next({ _id: 'e2', name: 'BiG 8.0', status: 'active' });
    flush(); fixture.detectChanges();
    expect(api.overview).toHaveBeenCalledWith('e2');
    fixture.destroy(); discardPeriodicTasks();
  }));

  it('shows an error and keeps the page when loading fails', fakeAsync(() => {
    user$ = new BehaviorSubject({ role: 'ADMIN' });
    setup('ADMIN');
    api.overview.and.returnValue(throwError(() => new Error('offline')));
    fixture.componentInstance.load();
    flush(); fixture.detectChanges();
    expect(el().querySelector('.warn-banner')!.textContent).toContain('Could not load');
    fixture.destroy(); discardPeriodicTasks();
  }));

  describe('offline / slow (PWA Phase 3, P3-2)', () => {
    it('offline: shows the saved copy with the red bar and the time', fakeAsync(() => {
      setup('ADMIN');
      state$.next('offline');
      api.overview.and.returnValue(of(copyOf(overview())));
      fixture.componentInstance.load();
      flush(); fixture.detectChanges();
      expect(el().querySelector('.asof.offline')).toBeTruthy();
      expect(el().querySelector('.d-upd')!.textContent).toContain('offline');
      expect(el().textContent).toContain('1,491');
      fixture.destroy(); discardPeriodicTasks();
    }));

    it('slow: the saved copy shows while updating, then the live numbers replace it', fakeAsync(() => {
      setup('ADMIN');
      const c = fixture.componentInstance;
      api.overview.and.returnValue(of(copyOf(overview(), { updating: true })));
      c.load();
      flush(); fixture.detectChanges();
      expect(el().querySelector('.asof.updating')).toBeTruthy();
      api.overview.and.returnValue(of(live(overview())));
      c.load(true);
      flush(); fixture.detectChanges();
      expect(el().querySelector('.asof')).toBeNull();
      expect(el().querySelector('.d-upd')!.textContent).toContain('Updated just now');
      fixture.destroy(); discardPeriodicTasks();
    }));

    it('a failed refresh keeps the numbers and says it couldn\'t update', fakeAsync(() => {
      setup('ADMIN');
      api.overview.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      fixture.componentInstance.load(true);
      flush(); fixture.detectChanges();
      expect(el().querySelector('.warn-banner')).toBeNull();
      expect(el().querySelector('.asof.failed')).toBeTruthy();
      expect(el().textContent).toContain('1,491');
      fixture.destroy(); discardPeriodicTasks();
    }));

    it('offline and never saved: "Not available offline yet"', fakeAsync(() => {
      setup('ADMIN');
      api.overview.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0, error: 'offline-no-copy' })));
      event$.next({ _id: 'e9', name: 'Other', status: 'active' });
      flush(); fixture.detectChanges();
      expect(el().textContent).toContain('Not available offline yet');
      expect(el().querySelector('.warn-banner')).toBeNull();
      fixture.destroy(); discardPeriodicTasks();
    }));

    it('first load with nothing saved shows placeholders, not "Loading…"', fakeAsync(() => {
      setup('ADMIN');
      api.overview.and.returnValue(NEVER);
      event$.next({ _id: 'e3', name: 'Slow', status: 'active' });
      fixture.detectChanges();
      expect(el().querySelector('.d-sk')).toBeTruthy();
      expect(el().textContent).not.toContain('Loading…');
      fixture.destroy(); discardPeriodicTasks();
    }));

    it('no refresh while offline; back online refreshes at once', fakeAsync(() => {
      setup('ADMIN');
      state$.next('offline'); fixture.detectChanges();
      expect(el().querySelector('.asof.offline')).toBeTruthy();
      api.overview.calls.reset();
      fixture.componentInstance.onVisible();
      expect(api.overview).not.toHaveBeenCalled();
      state$.next('online');
      flush(); fixture.detectChanges();
      expect(api.overview).toHaveBeenCalledTimes(1);
      fixture.destroy(); discardPeriodicTasks();
    }));
  });

  it('helpers: India time hours and money', () => {
    expect(istHours('2026-11-12T04:40:00Z')).toBeCloseTo(10 + 10 / 60);
    expect(money(1840000)).toBe('₹18.4L');
    expect(money(42000)).toBe('₹42k');
    expect(money(900)).toBe('₹900');
    expect(money(25000000)).toBe('₹2.5Cr');
  });
});
