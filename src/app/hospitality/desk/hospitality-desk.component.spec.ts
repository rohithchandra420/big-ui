import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { ConnectionService, ConnectionState } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { DeskList } from '../desk-offline';
import { HospitalityDeskComponent } from './hospitality-desk.component';
import { EventService } from '../../core/event.service';
import { NotificationService } from '../../core/notification.service';
import { GateFeedbackService } from '../../core/gate-feedback.service';
import { StaffBandService } from '../../core/staff-band.service';
import { HospitalityService } from '../hospitality.service';
import { DeskExpected, DeskPerson, DeskState } from '../hospitality.model';

const at = (h: number, m = 0) => new Date(2026, 10, 12, h, m).toISOString();
const person: DeskPerson = { _id: 'u1', name: 'Kavya Iyer', role: 'VOL', department: { _id: 'd1', name: 'Stage Crew' }, foodPreference: 'veg', avatarVersion: 0 };
const open = (): DeskState => ({
  open: { meal: 'lunch', label: 'Lunch', date: '2026-11-12', start: at(12, 30), end: at(15), served: 87, expected: 200 },
  recent: [{ _id: 's1', name: 'Kavya Iyer', decision: 'served', reason: '', at: at(13, 41) }],
  flaggedToReport: 2
});

describe('HospitalityDeskComponent', () => {
  let fixture: ComponentFixture<HospitalityDeskComponent>;
  let component: HospitalityDeskComponent;
  let service: jasmine.SpyObj<HospitalityService>;
  let gate: jasmine.SpyObj<GateFeedbackService>;
  let bands: jasmine.SpyObj<StaffBandService>;
  let notify: jasmine.SpyObj<NotificationService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let state$: BehaviorSubject<ConnectionState>;
  let pending: any[];
  let deskList: DeskList | null;

  beforeEach(async () => {
    service = jasmine.createSpyObj('HospitalityService', ['getDesk', 'searchStaff', 'scan', 'decide', 'notifyFlaggedTls', 'close', 'servePass', 'walkIn', 'getDeskExpected', 'deskList', 'queueDesk', 'pendingDesk']);
    // P3-4: the saved desk list (none unless a test sets one) and this phone's unsent actions.
    deskList = null; pending = [];
    service.deskList.and.callFake(() => of({ data: deskList as DeskList, asOf: new Date(), fromCache: false }));
    service.pendingDesk.and.callFake(() => pending);
    service.queueDesk.and.callFake((route: any, body: any) => { pending.push({ route, ...body, at: new Date() }); return Promise.resolve({} as any); });
    state$ = new BehaviorSubject<ConnectionState>('online');
    service.getDesk.and.callFake(() => Promise.resolve(open()));
    service.getDeskExpected.and.returnValue(Promise.resolve({ meal: null, next: 'Closed for today' }));
    gate = jasmine.createSpyObj('GateFeedbackService', ['unlock', 'found', 'notFound', 'error']);
    notify = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    await TestBed.configureTestingModule({
      declarations: [HospitalityDeskComponent],
      imports: [FormsModule],
      providers: [
        { provide: EventService, useValue: { activeEvent: new BehaviorSubject<any>({ _id: 'e1', name: 'BiG 7.0' }) } },
        { provide: NotificationService, useValue: notify },
        { provide: GateFeedbackService, useValue: gate },
        { provide: StaffBandService, useValue: bands = jasmine.createSpyObj('StaffBandService', ['get', 'link', 'replace', 'scan']) },
        { provide: MatDialog, useValue: dialog },
        { provide: HospitalityService, useValue: service },
        { provide: ConnectionService, useValue: { state$, get state() { return state$.value; } } },
        { provide: OfflineQueueService, useValue: { pending$: new BehaviorSubject<any[]>([]), results$: new Subject() } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(HospitalityDeskComponent);
    component = fixture.componentInstance;
  });

  const start = () => { fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges(); };
  const text = () => fixture.nativeElement.textContent as string;

  describe('Expected list (1.47.0)', () => {
    const exp = (): DeskExpected => ({
      meal: { meal: 'lunch', label: 'Lunch', date: '2026-11-12', status: 'open', start: at(12, 30), end: at(15),
        basis: { slot: 'morning', label: 'Morning', date: '2026-11-12', previousDay: false } },
      summary: { expected: 1, served: 0, notYet: 1, marked: 1, always: 0, guestPlates: 0 }, counted: [], others: [], guests: []
    });

    it('loads the desk meal with the desk, and shows the card', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      expect(service.getDeskExpected).toHaveBeenCalledWith('e1', undefined, undefined);
      expect(text()).toContain('Expected for Lunch');
      expect(fixture.nativeElement.querySelector('app-expected-list')).toBeTruthy();
      discardPeriodicTasks();
    }));

    it('picks a day and meal, and Now goes back to the desk meal', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      component.expDate = '2026-11-13';
      component.expMeal = 'dinner';
      component.pickExpected(); flushMicrotasks();
      expect(service.getDeskExpected).toHaveBeenCalledWith('e1', '2026-11-13', 'dinner');
      component.expMeal = null;
      component.expDate = '2026-11-14';
      component.pickExpected(); flushMicrotasks();
      expect(service.getDeskExpected).toHaveBeenCalledWith('e1', '2026-11-14', 'lunch');
      component.resetExpected(); flushMicrotasks();
      expect(service.getDeskExpected.calls.mostRecent().args).toEqual(['e1', undefined, undefined]);
      expect(component.expPicked).toBeFalse();
      discardPeriodicTasks();
    }));

    it('the day stepper moves one day from the shown day and keeps a meal; Back to today resets', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      component.expDate = '2026-11-13';
      component.shiftExpDay(1); flushMicrotasks();
      expect(component.expDate).toBe('2026-11-14');
      expect(component.expPicked).toBeTrue();
      component.shiftExpDay(-2); flushMicrotasks();
      expect(service.getDeskExpected.calls.mostRecent().args[1]).toBe('2026-11-12');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.hx-epick input[type=date]')).toBeNull();
      const back = fixture.nativeElement.querySelector('.day-nav-today') as HTMLButtonElement;
      expect(back.textContent).toContain('Back to today');
      back.click(); flushMicrotasks();
      expect(component.expPicked).toBeFalse();
      expect(component.expDate).toBe('');
      discardPeriodicTasks();
    }));

    it('the desk still works when the list fails: Scan stays on the card, no list', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.reject(new Error('offline')));
      start();
      expect(text()).toContain('Lunch is open');
      expect(fixture.nativeElement.querySelector('.hx-exp .hd-scanbtn')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('app-expected-list')).toBeNull();
      discardPeriodicTasks();
    }));

    it('B-009: no top search box any more; Scan and Walk-in sit on the Expected card', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      expect(fixture.nativeElement.querySelector('input[aria-label="Search staff"]')).toBeNull();
      const tools = fixture.nativeElement.querySelector('.hx-exp .hd-etools') as HTMLElement;
      expect(tools.textContent).toContain('Scan QR');
      expect(tools.textContent).toContain('Walk-in guest pass');
      discardPeriodicTasks();
    }));

    it('B-014: a tapped row = the old search pick (staff or guest), only while the list shows the open meal', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      expect(component.listPickable).toBeTrue();
      service.scan.and.returnValue(Promise.resolve({ result: 'ready', person }));
      component.onPicked({ kind: 'staff', id: 'u1' });
      flushMicrotasks(); fixture.detectChanges();
      // A tap only looks (user, 2026-11-18): "ready", no sound, a Serve button
      expect(service.scan).toHaveBeenCalledWith('e1', { user: 'u1', preview: true });
      expect(gate.found).not.toHaveBeenCalled();
      expect(gate.notFound).not.toHaveBeenCalled();
      expect(text()).toContain('Marked — not served yet');
      service.scan.and.returnValue(Promise.resolve({ result: 'served', person }));
      (fixture.nativeElement.querySelector('.hd-result.ready .hx-primary') as HTMLButtonElement).click();
      flushMicrotasks(); fixture.detectChanges();
      expect(service.scan.calls.mostRecent().args).toEqual(['e1', { user: 'u1' }]);
      expect(gate.found).toHaveBeenCalled();
      expect(text()).toContain('Enjoy your meal');
      expect(component.panelOpen).toBeTrue();
      expect(component.panelTitle).toBe('Kavya Iyer');
      expect(component.panelSubtitle).toBe('VOL · Stage Crew');

      component.closePanel();
      expect(component.panelOpen).toBeFalse();
      component.onPicked({ kind: 'guest', id: 'p1' });
      flushMicrotasks();
      expect(service.scan).toHaveBeenCalledWith('e1', { pass: 'p1' });

      // Another meal on show: rows don't serve
      service.scan.calls.reset();
      component.expected = { ...exp(), meal: { ...exp().meal!, meal: 'dinner', status: 'upcoming' } };
      expect(component.listPickable).toBeFalse();
      component.onPicked({ kind: 'staff', id: 'u1' });
      expect(service.scan).not.toHaveBeenCalled();
      discardPeriodicTasks();
    }));

    it('B-014: no taps while the Mess Hall is closed', fakeAsync(() => {
      service.getDesk.and.returnValue(Promise.resolve({ open: null, next: 'Closed · Snacks at 16:30' }));
      service.getDeskExpected.and.returnValue(Promise.resolve({ ...exp(), meal: { ...exp().meal!, status: 'upcoming' } }));
      start();
      expect(component.listPickable).toBeFalse();
      discardPeriodicTasks();
    }));

    it('B-015: the meal on show is highlighted before anything is picked', fakeAsync(() => {
      service.getDeskExpected.and.returnValue(Promise.resolve(exp()));
      start();
      const on = Array.from(fixture.nativeElement.querySelectorAll('.hx-emeals .toggle-chip.on')) as HTMLElement[];
      expect(on.map(b => b.textContent!.trim())).toEqual(['Lunch']);
      component.expMeal = 'dinner';
      fixture.detectChanges();
      const now = Array.from(fixture.nativeElement.querySelectorAll('.hx-emeals .toggle-chip.on')) as HTMLElement[];
      expect(now.map(b => b.textContent!.trim())).toEqual(['Dinner']);
      discardPeriodicTasks();
    }));
  });

  it('shows the open meal, plates served and the log', fakeAsync(() => {
    start();
    expect(text()).toContain('Lunch is open');
    expect(text()).toContain('of 200 served');
    expect(text()).toContain('Kavya Iyer');
    expect(text()).toContain('Notify TLs (2)');
    discardPeriodicTasks();
  }));

  it('says closed and disables scanning when no meal is open', fakeAsync(() => {
    service.getDesk.and.returnValue(Promise.resolve({ open: null, next: 'Closed · Snacks at 16:30' }));
    start();
    expect(text()).toContain('Mess Hall closed');
    expect(fixture.nativeElement.querySelector('.hd-scanbtn').disabled).toBeTrue();
    discardPeriodicTasks();
  }));

  it('a scanned staff QR that is marked is served, with the Found sound', fakeAsync(() => {
    start();
    dialog.open.and.returnValue({ afterClosed: () => of('{"t":"staff"}') } as any);
    service.scan.and.returnValue(Promise.resolve({ result: 'served', person }));
    component.scanQr();
    flushMicrotasks();
    fixture.detectChanges();
    expect(service.scan).toHaveBeenCalledWith('e1', { qr: '{"t":"staff"}' });
    expect(gate.found).toHaveBeenCalled();
    expect(text()).toContain('Enjoy your meal');
    discardPeriodicTasks();
  }));

  // Hospitality H5: staff wrist bands from the person's card.
  it('links a band to the person on the card; Replace asks for a reason first', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve({ result: 'served', person: { ...person, band: null } }));
    component.check({ user: 'u1' });
    flushMicrotasks();
    fixture.detectChanges();
    expect(text()).toContain('No band');

    bands.scan.and.returnValue(Promise.resolve('https://wallet.example/pay?tagid=K1'));
    bands.link.and.returnValue(Promise.resolve({ band: { _id: 'b1', code: 'BIG7:K1' } }));
    component.linkBand(false);
    flushMicrotasks();
    fixture.detectChanges();
    expect(bands.link).toHaveBeenCalledWith('u1', 'e1', 'https://wallet.example/pay?tagid=K1');
    expect(text()).toContain('Band linked');

    component.linkBand(true);
    flushMicrotasks();
    expect(component.bandReasonOpen).toBeTrue();
    expect(bands.replace).not.toHaveBeenCalled();
    component.bandReason = 'Lost it';
    bands.replace.and.returnValue(Promise.resolve({ band: { _id: 'b2', code: 'BIG7:K2' } }));
    component.linkBand(true);
    flushMicrotasks();
    expect(bands.replace).toHaveBeenCalledWith('u1', 'e1', 'https://wallet.example/pay?tagid=K1', 'Lost it');
    discardPeriodicTasks();
  }));

  it('not marked: Serve needs a reason, then records it', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve({ result: 'flag', person, slot: 'morning', teamLeads: ['Arjun Pillai'] }));
    service.decide.and.returnValue(Promise.resolve({ decision: 'served_flagged', person }));
    component.check({ user: 'u1' });
    flushMicrotasks();
    fixture.detectChanges();
    expect(gate.notFound).toHaveBeenCalled();
    expect(text()).toContain('No attendance marked for the morning slot');
    expect(text()).toContain('TL: Arjun Pillai');
    component.decide('serve');
    expect(service.decide).not.toHaveBeenCalled();
    component.reason = 'Other';
    component.otherReason = '  Rain  ';
    component.decide('serve');
    flushMicrotasks();
    expect(service.decide).toHaveBeenCalledWith('e1', 'u1', 'serve', 'Rain');
    expect(component.done).toBe('Served');
    discardPeriodicTasks();
  }));

  it('already ate: Block is recorded without a reason', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve({ result: 'duplicate', person, lastServedAt: at(13, 2), lastServedBy: 'Rehan Bhatt' }));
    service.decide.and.returnValue(Promise.resolve({ decision: 'blocked', person }));
    component.check({ user: 'u1' });
    flushMicrotasks();
    component.decide('block');
    flushMicrotasks();
    expect(service.decide).toHaveBeenCalledWith('e1', 'u1', 'block', undefined);
    expect(component.done).toBe('Blocked');
    discardPeriodicTasks();
  }));

  it('a replaced or unknown QR shows the server message with the Not Found sound', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.reject({ status: 404, error: { message: 'This QR has been replaced' } }));
    component.check({ qr: 'x' });
    flushMicrotasks();
    expect(gate.notFound).toHaveBeenCalled();
    expect(notify.openErrorSnackBar).toHaveBeenCalledWith('This QR has been replaced');
    discardPeriodicTasks();
  }));

  it('someone not on the event\'s staff list gets a red "no meal" card (staff list R2), cleared by the next person', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.reject({ status: 403, error: { message: 'Ravi Off is not on the staff list for BiG 7.0', state: 'not_staff' } }));
    component.check({ user: 'u9' });
    flushMicrotasks();
    fixture.detectChanges();
    expect(gate.notFound).toHaveBeenCalled();
    expect(notify.openErrorSnackBar).not.toHaveBeenCalled();
    const card = fixture.nativeElement.querySelector('.hd-result.duplicate') as HTMLElement;
    expect(card.textContent).toContain('Not on the staff list — no meal');
    expect(card.textContent).toContain('Ravi Off is not on the staff list for BiG 7.0');
    component.clear();
    expect(component.notStaff).toBe('');
    discardPeriodicTasks();
  }));

  const guestOut = (left: { veg: number; nonVeg: number }) => ({
    result: 'guest' as const, guest: { _id: 'g1', name: 'Sound crew', note: 'Echo Rentals' },
    pass: { _id: 'p1', label: 'One Day · 12 Nov', vegPlates: 3, nonVegPlates: 2 },
    used: { veg: 3 - left.veg, nonVeg: 2 - left.nonVeg }, left
  });

  it('a Meal Pass shows the guest card with the plates left, and serves them', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve(guestOut({ veg: 3, nonVeg: 2 })));
    component.check({ qr: '{"t":"pass"}' });
    flushMicrotasks();
    fixture.detectChanges();
    expect(gate.found).toHaveBeenCalled();
    expect(text()).toContain('Sound crew');
    expect(component.gVeg).toBe(3);
    expect(component.gNonVeg).toBe(2);
    component.stepGuest('gVeg', -1);
    service.servePass.and.returnValue(Promise.resolve({ ...guestOut({ veg: 1, nonVeg: 0 }), decision: 'served' }));
    component.serveGuest();
    flushMicrotasks();
    expect(service.servePass).toHaveBeenCalledWith('e1', 'p1', { veg: 2, nonVeg: 2, extra: false });
    expect(component.done).toBe('4 plates served');
    discardPeriodicTasks();
  }));

  it('a used-up Meal Pass plays Not Found and offers Block / Allow extra', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve(guestOut({ veg: 0, nonVeg: 0 })));
    component.check({ qr: 'x' });
    flushMicrotasks();
    fixture.detectChanges();
    expect(gate.notFound).toHaveBeenCalled();
    expect(text()).toContain('All plates on this pass are used');
    expect(text()).toContain('Allow extra');
    discardPeriodicTasks();
  }));

  it('Next person closes the card and opens the scanner', fakeAsync(() => {
    start();
    service.scan.and.returnValue(Promise.resolve({ result: 'served', person }));
    component.check({ user: 'u1' });
    flushMicrotasks();
    dialog.open.and.returnValue({ afterClosed: () => of(null) } as any);
    component.nextPerson();
    expect(component.outcome).toBeNull();
    expect(dialog.open).toHaveBeenCalled();
    discardPeriodicTasks();
  }));

  it('a walk-in guest gets a pass for the open meal, in the panel', fakeAsync(() => {
    start();
    component.openWalkIn();
    expect(component.panelOpen).toBeTrue();
    expect(component.panelTitle).toBe('Walk-in guest');
    component.walk.name = 'Bus driver';
    service.walkIn.and.returnValue(Promise.resolve(guestOut({ veg: 1, nonVeg: 0 })));
    component.submitWalkIn();
    flushMicrotasks();
    expect(service.walkIn).toHaveBeenCalledWith('e1', { name: 'Bus driver', note: '', vegPlates: 1, nonVegPlates: 0 });
    expect(component.walkOpen).toBeFalse();
    expect(component.guest?.guest.name).toBe('Sound crew');
    discardPeriodicTasks();
  }));

  it('reports flagged people to their TLs', fakeAsync(() => {
    start();
    service.notifyFlaggedTls.and.returnValue(Promise.resolve({ tls: 2, people: 3, delivered: 2 }));
    component.notifyTls();
    flushMicrotasks();
    expect(notify.openSucessSnackBar).toHaveBeenCalledWith('3 people reported to 2 Team Leads (a Task on their Billboard)');
    discardPeriodicTasks();
  }));

  describe('offline desk (PWA Phase 3, P3-4)', () => {
    const minutes = (m: number) => new Date(Date.now() + m * 60000).toISOString();
    const staff = (id: string, name: string, extra: any = {}) => ({
      _id: id, name, email: id + '@example.com', role: 'VOL', department: { _id: 'd1', name: 'Stage Crew' },
      foodPreference: 'veg', avatarVersion: 0, qrVersion: 0, band: null, ...extra
    });
    const list = (): DeskList => ({
      asOf: minutes(-10), event: 'e1',
      staff: [staff('u1', 'Kavya Iyer', { band: 'BIG7:K1' }), staff('u2', 'Rohan Das'), staff('u3', 'Isha Paul'), staff('t1', 'Team Lead', { role: 'TL' })],
      replaced: [{ code: 'BIG7:OLD', owner: 'Rohan Das' }],
      meals: [{ meal: 'lunch', label: 'Lunch', date: '2026-12-01', start: minutes(-30), end: minutes(60), slot: 'morning',
        counted: ['u1', 'u3'], ate: ['u3'],
        guests: [{ passId: 'p1', label: 'One Meal', vegPlates: 2, nonVegPlates: 0, used: { veg: 0, nonVeg: 0 }, guest: { _id: 'g1', name: 'Bus Driver', note: '', phone: '' } }] }]
    });
    const goOffline = () => { state$.next('offline'); flushMicrotasks(); fixture.detectChanges(); };
    const staffQr = (u: string, v = 0) => JSON.stringify({ t: 'staff', u, v, sig: 'x' });

    beforeEach(() => { deskList = list(); });

    it('builds the desk from the saved list, with the offline bar', fakeAsync(() => {
      start(); goOffline();
      expect(component.deskAsOf).toBeTruthy();
      expect(component.desk?.open?.label).toBe('Lunch');
      expect(component.desk?.open?.served).toBe(1);
      expect(text()).toContain('Offline · desk list as of');
      discardPeriodicTasks();
    }));

    it('a counted person is served at once and saved, with the QR so the server checks it', fakeAsync(() => {
      start(); goOffline();
      component.check({ qr: staffQr('u1') }); flushMicrotasks(); fixture.detectChanges();
      expect(service.scan).not.toHaveBeenCalled();
      expect(service.queueDesk).toHaveBeenCalledWith('scan', jasmine.objectContaining({ event: 'e1', user: 'u1', qr: staffQr('u1') }), jasmine.any(String));
      expect(component.outcome?.result).toBe('served');
      expect(text()).toContain('Saved · sends when online');
      expect(component.desk?.open?.served).toBe(2);
      discardPeriodicTasks();
    }));

    it('a wrist band is found on the list; a replaced band and an old QR are refused', fakeAsync(() => {
      start(); goOffline();
      component.check({ qr: 'BIG7:K1' }); flushMicrotasks();
      expect(component.outcome?.result).toBe('served');
      component.check({ qr: 'BIG7:OLD' }); flushMicrotasks();
      expect(notify.openErrorSnackBar).toHaveBeenCalledWith(jasmine.stringContaining('replaced'));
      component.check({ qr: staffQr('u3', 2) }); flushMicrotasks();
      expect(notify.openErrorSnackBar).toHaveBeenCalledWith(jasmine.stringContaining('QR has been replaced'));
      discardPeriodicTasks();
    }));

    it('not counted → flag; serve with a reason is saved', fakeAsync(() => {
      start(); goOffline();
      component.check({ user: 'u2' }); flushMicrotasks();
      expect(component.outcome?.result).toBe('flag');
      component.reason = 'Arrived late';
      component.decide('serve'); flushMicrotasks();
      expect(service.decide).not.toHaveBeenCalled();
      expect(service.queueDesk).toHaveBeenCalledWith('decide', jasmine.objectContaining({ user: 'u2', decision: 'serve', reason: 'Arrived late' }), jasmine.any(String));
      discardPeriodicTasks();
    }));

    it('already ate → duplicate (also after a plate saved on this phone)', fakeAsync(() => {
      start(); goOffline();
      component.check({ user: 'u3' }); flushMicrotasks();
      expect(component.outcome?.result).toBe('duplicate');
      component.check({ qr: staffQr('u1') }); flushMicrotasks();
      component.check({ qr: staffQr('u1') }); flushMicrotasks();
      expect(component.outcome?.result).toBe('duplicate');
      discardPeriodicTasks();
    }));

    it('a Meal Pass: plates saved, the card counts them', fakeAsync(() => {
      start(); goOffline();
      component.check({ qr: JSON.stringify({ t: 'pass', p: 'p1', sig: 'x' }) }); flushMicrotasks();
      expect(component.guest?.left.veg).toBe(2);
      component.gVeg = 2;
      component.serveGuest(); flushMicrotasks();
      expect(service.queueDesk).toHaveBeenCalledWith('serve-pass', jasmine.objectContaining({ pass: 'p1', veg: 2, nonVeg: 0 }), jasmine.any(String));
      expect(component.guest?.left.veg).toBe(0);
      discardPeriodicTasks();
    }));

    it('no desk list on this phone: "not available offline yet"', fakeAsync(() => {
      deskList = null;
      start(); goOffline();
      expect(component.loadError).toContain('not available offline yet');
      discardPeriodicTasks();
    }));

    it('online but no answer: decides on this phone and saves it', fakeAsync(() => {
      service.scan.and.rejectWith({ status: 0 });
      start();
      component.check({ qr: staffQr('u1') }); flushMicrotasks();
      expect(service.queueDesk).toHaveBeenCalled();
      expect(component.saved).toBeTrue();
      discardPeriodicTasks();
    }));
  });
});
