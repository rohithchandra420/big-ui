import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject, Subject, from, map, of } from 'rxjs';
import { ConnectionService, ConnectionState } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { DoorList } from '../door-offline';
import { SessionListsComponent } from './session-lists.component';
import { WorkshopService } from '../workshop.service';
import { NotificationService } from '../../core/notification.service';
import { GateFeedbackService } from '../../core/gate-feedback.service';
import { SessionLists, WorkshopEntry } from '../workshops.model';

const pass = (id: string, name: string, extra: any = {}) => ({
  _id: id, name, email: `${id}@example.com`, phone_no: '9', order_id: 100, passTypeName: 'Festival Pass',
  isAdmitted: true, band: { _id: 'b' + id, code: 'BIG7:' + id }, ...extra
});
const entry = (id: string, list: any, name: string, extra: Partial<WorkshopEntry> = {}): WorkshopEntry => ({
  _id: id, session: 's1', pass: pass('p' + id, name), list, position: 1, late: false,
  addedBy: null, addedAt: '', attendedAt: null, attendedBy: null, ...extra
});
const counts = { pre: 1, wait: 1, walkin: 0, attended: 0, limit: 1, capacity: 30 };
const lists = (extra: Partial<SessionLists> = {}): SessionLists => ({
  session: {
    _id: 's1', event: 'e1', workshop: { _id: 'w1', title: 'Hand Drumming', facilitators: [] },
    venue: { _id: 'v1', name: 'Bamboo Dome', capacity: 30 }, start: new Date().toISOString(), end: new Date().toISOString(),
    regOpensAt: null, regClosesAt: null, regManual: null, cutoffAt: null, preRegLimit: 1, facilitatorsOverride: [], status: 'scheduled'
  } as any,
  entries: [entry('e1', 'pre', 'Asha Rao'), entry('e2', 'wait', 'Ben Ito')],
  counts, registrationOpen: true, doorOpen: true, afterCutoff: false, ...extra
});

describe('SessionListsComponent', () => {
  let fixture: ComponentFixture<SessionListsComponent>;
  let component: SessionListsComponent;
  let service: jasmine.SpyObj<WorkshopService>;
  let gate: jasmine.SpyObj<GateFeedbackService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let notify: jasmine.SpyObj<NotificationService>;
  let state$: BehaviorSubject<ConnectionState>;
  let pending$: BehaviorSubject<any[]>;
  let doorList: DoorList | null;

  beforeEach(async () => {
    service = jasmine.createSpyObj('WorkshopService', ['getLists', 'searchPasses', 'addToList', 'removeFromList', 'door', 'letIn', 'getListsSaved', 'doorList', 'queueDoor', 'pendingDoor']);
    service.getLists.and.callFake(() => Promise.resolve(lists()));
    // P3-3: the page reads the saved-copy layer; here it passes the live lists through.
    service.getListsSaved.and.callFake((id: string) => from(service.getLists(id)).pipe(map(data => ({ data, asOf: new Date(), fromCache: false }))));
    doorList = null;
    service.doorList.and.callFake(() => of({ data: doorList as DoorList, asOf: new Date(), fromCache: false }));
    service.pendingDoor.and.returnValue([]);
    service.queueDoor.and.resolveTo({} as any);
    state$ = new BehaviorSubject<ConnectionState>('online');
    pending$ = new BehaviorSubject<any[]>([]);
    gate = jasmine.createSpyObj('GateFeedbackService', ['unlock', 'found', 'notFound', 'error']);
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    notify = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);
    await TestBed.configureTestingModule({
      declarations: [SessionListsComponent],
      imports: [FormsModule],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 's1' }, queryParamMap: { get: () => null } } } },
        { provide: WorkshopService, useValue: service },
        { provide: MatDialog, useValue: dialog },
        { provide: NotificationService, useValue: notify },
        { provide: GateFeedbackService, useValue: gate },
        { provide: ConnectionService, useValue: { state$, get state() { return state$.value; } } },
        { provide: OfflineQueueService, useValue: { pending$, results$: new Subject() } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(SessionListsComponent);
    component = fixture.componentInstance;
  });

  const start = () => { fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges(); };
  const el = () => fixture.nativeElement as HTMLElement;

  it('shows the session, its counts and the lists in order', fakeAsync(() => {
    start();
    expect(service.getLists).toHaveBeenCalledWith('s1');
    expect(el().querySelector('.page-ph-title')!.textContent).toContain('Hand Drumming');
    expect(component.pre.map(e => e.pass!.name)).toEqual(['Asha Rao']);
    expect(component.wait.map(e => e.pass!.name)).toEqual(['Ben Ito']);
    expect(el().textContent).toContain('Pre-registration open');
  }));

  it('door closed by staff: says so in red, and scan, search and Let in are off', fakeAsync(() => {
    const later = (m: number) => new Date(Date.now() + m * 60000).toISOString();
    service.getLists.and.callFake(() => Promise.resolve(lists({
      doorOpen: false,
      session: { ...lists().session, start: later(-30), end: later(30), doorManual: false, doorManualAt: later(-5) } as any
    })));
    start();
    component.setTab('door');
    fixture.detectChanges();
    expect(component.doorClosed).toBeTrue();
    const note = el().querySelector('.sl-note')!;
    expect(note.classList).toContain('shut');
    expect(note.textContent).toContain('Entry closed by staff at');
    expect((el().querySelector('.sl-scan') as HTMLButtonElement).disabled).toBeTrue();
    expect(el().textContent).toContain('Entry closed');
  }));

  it('a door that closed meanwhile: the server refuses, and the page reloads to say so', fakeAsync(() => {
    start();
    component.setTab('door');
    service.door.and.returnValue(Promise.reject({ status: 409, error: { message: 'The door is closed by staff', door: { open: false, byHand: true } } }));
    component.act({ passId: 'pe1' });
    flushMicrotasks();
    expect(component.outcome).toEqual(jasmine.objectContaining({ title: 'Entry closed', detail: 'Entry was closed by staff: nobody else is let in.' }));
    expect(service.getLists).toHaveBeenCalledTimes(2);
  }));

  it('a scanned band is added to the list (List tab), with the Found sound', fakeAsync(() => {
    start();
    dialog.open.and.returnValue({ afterClosed: () => of('https://wallet.example/pay?eventid=BIG7&tagid=Z1') } as any);
    service.addToList.and.returnValue(Promise.resolve({ entry: entry('e9', 'pre', 'Zara Khan'), list: 'pre', warnings: [], counts }));
    component.scan();
    flushMicrotasks();
    expect(dialog.open.calls.mostRecent().args[1]!.data).toEqual(jasmine.objectContaining({ mode: 'raw' }));
    expect(service.addToList).toHaveBeenCalledWith('s1', { raw: 'https://wallet.example/pay?eventid=BIG7&tagid=Z1' });
    expect(gate.found).toHaveBeenCalled();
    expect(component.outcome!.title).toBe('Added to the list');
  }));

  it('past the limit, says they went on the waitlist', fakeAsync(() => {
    start();
    service.addToList.and.returnValue(Promise.resolve({ entry: entry('e9', 'wait', 'Zara Khan'), list: 'wait', warnings: ['Already on another session of Hand Drumming'], counts }));
    component.act({ passId: 'p9' });
    flushMicrotasks();
    expect(component.outcome!.title).toContain('waitlist');
    expect(component.outcome!.warnings).toEqual(['Already on another session of Hand Drumming']);
  }));

  it('the door: on the list → let in; a walk-in can be let in now', fakeAsync(() => {
    start();
    component.setTab('door');
    service.door.and.returnValue(Promise.resolve({ result: 'admitted', entry: entry('e1', 'pre', 'Asha Rao', { attendedAt: new Date().toISOString() }), warnings: [], counts }));
    component.act({ passId: 'pe1' });
    flushMicrotasks();
    expect(service.door).toHaveBeenCalledWith('s1', { passId: 'pe1' });
    expect(component.outcome!.title).toBe('Let in');
    expect(gate.found).toHaveBeenCalled();

    const walk = entry('e5', 'walkin', 'Zara Khan');
    service.door.and.returnValue(Promise.resolve({ result: 'walkin', entry: walk, warnings: [], counts }));
    component.act({ passId: 'p5' });
    flushMicrotasks();
    expect(component.outcome!.letIn).toBe(walk);
    expect(gate.notFound).toHaveBeenCalled();

    service.letIn.and.returnValue(Promise.resolve({ result: 'admitted', entry: { ...walk, attendedAt: new Date().toISOString() }, warnings: [], counts }));
    component.letIn(walk);
    flushMicrotasks();
    expect(service.letIn).toHaveBeenCalledWith('s1', 'e5');
    expect(component.outcome!.title).toBe('Let in');
  }));

  it('after the cut-off, someone from the list who comes late is told they lost their place', fakeAsync(() => {
    start();
    component.setTab('door');
    service.door.and.returnValue(Promise.resolve({ result: 'late', entry: entry('e1', 'walkin', 'Asha Rao', { late: true }), warnings: [], counts }));
    component.act({ passId: 'pe1' });
    flushMicrotasks();
    expect(component.outcome!.title).toBe('Came after the cut-off');
    expect(component.outcome!.letInLabel).toBe('Let in now');
  }));

  it('a replaced band is flagged; "Checked: continue" sends it again, confirmed', fakeAsync(() => {
    start();
    service.addToList.and.returnValue(Promise.reject({ status: 409, error: {
      state: 'replaced', message: 'This band was replaced. It belonged to Asha Rao.', owner: { name: 'Asha Rao' }, reason: 'Lost', currentCode: 'BIG7:N1'
    } }));
    component.act({ raw: 'OLD' });
    flushMicrotasks();
    expect(component.outcome!.flag!.band.owner!.name).toBe('Asha Rao');
    service.addToList.and.returnValue(Promise.resolve({ entry: entry('e9', 'pre', 'Asha Rao'), list: 'pre', warnings: [], counts }));
    component.continueFlagged();
    flushMicrotasks();
    expect(service.addToList.calls.mostRecent().args[1]).toEqual({ raw: 'OLD', confirmReplaced: true });
  }));

  it('not admitted / unknown band / connection trouble each say so, with the right sound', fakeAsync(() => {
    start();
    service.addToList.and.returnValue(Promise.reject({ status: 400, error: { state: 'not_admitted', message: "Dev hasn't been admitted at the gate yet" } }));
    component.act({ passId: 'x' });
    flushMicrotasks();
    expect(component.outcome!.title).toBe('Not admitted at the gate');
    service.addToList.and.returnValue(Promise.reject({ status: 0 }));
    component.act({ passId: 'x' });
    flushMicrotasks();
    expect(component.outcome!.title).toBe('Could not check');
    expect(gate.error).toHaveBeenCalled();
  }));

  it('search waits for 2 letters, then lists people; picking one acts on them', fakeAsync(() => {
    start();
    service.searchPasses.and.returnValue(Promise.resolve({ passes: [pass('p7', 'Chen Wu')] }));
    component.onSearch('c');
    tick(400);
    expect(service.searchPasses).not.toHaveBeenCalled();
    component.onSearch('che');
    tick(400);
    flushMicrotasks();
    expect(service.searchPasses).toHaveBeenCalledWith('e1', 'che');
    expect(component.results.length).toBe(1);
    service.addToList.and.returnValue(Promise.resolve({ entry: entry('e7', 'pre', 'Chen Wu'), list: 'pre', warnings: [], counts }));
    component.pick(component.results[0]);
    flushMicrotasks();
    expect(service.addToList).toHaveBeenCalledWith('s1', { passId: 'p7' });
  }));

  it('removing someone reports who moved up from the waitlist', fakeAsync(() => {
    start();
    service.removeFromList.and.returnValue(Promise.resolve({ promoted: ['Ben Ito'], counts }));
    component.remove(component.pre[0]);
    flushMicrotasks();
    expect(notify.openSucessSnackBar).toHaveBeenCalledWith('Asha Rao. Ben Ito moved up from the waitlist.');
  }));

  it('with registration closed, the list tab says so and adding is disabled', fakeAsync(() => {
    service.getLists.and.callFake(() => Promise.resolve(lists({ registrationOpen: false })));
    start();
    expect(el().textContent).toContain('Pre-registration is closed for this session');
    expect((el().querySelector('.sl-scan') as HTMLButtonElement).disabled).toBeTrue();
  }));

  describe('offline door (PWA Phase 3, P3-3)', () => {
    const minutes = (m: number) => new Date(Date.now() + m * 60000).toISOString();
    // Entry open since 10 min ago, cut-off in 45 min.
    const running = () => lists({
      session: { ...lists().session, start: minutes(60), end: minutes(120), regClosesAt: minutes(-10), cutoffAt: minutes(45) } as any,
      registrationOpen: false
    });
    const fullList = (): DoorList => ({
      asOf: new Date().toISOString(),
      passes: [
        { _id: 'pe1', name: 'Asha Rao', email: 'asha@example.com', phone: '91', bookingId: 'BK1', orderId: 1, isAdmitted: true, band: 'BIG7:pe1' },
        { _id: 'pe2', name: 'Ben Ito', email: 'ben@example.com', phone: '92', bookingId: 'BK2', orderId: 2, isAdmitted: true, band: 'BIG7:pe2' },
        { _id: 'p9', name: 'Chen Wu', email: 'chen@example.com', phone: '93', bookingId: 'BK9', orderId: 9, isAdmitted: true, band: 'BIG7:C9' },
        { _id: 'p8', name: 'Dev Nair', email: 'dev@example.com', phone: '94', bookingId: 'BK8', orderId: 8, isAdmitted: true, band: 'BIG7:D8' }
      ],
      replaced: [{ code: 'BIG7:OLD', pass: 'p8', owner: 'Dev Nair', reason: 'lost band' }],
      staff: ['BIG7:STAFF']
    });
    const goOffline = () => { state$.next('offline'); fixture.detectChanges(); };

    beforeEach(() => {
      service.getLists.and.callFake(() => Promise.resolve(running()));
      doorList = fullList();
    });

    it('someone on the list is let in at once, saved with their pass to send later', fakeAsync(() => {
      start(); component.setTab('door'); goOffline();
      component.act({ raw: 'BIG7:pe1' }, 'door');
      flushMicrotasks(); fixture.detectChanges();
      expect(service.door).not.toHaveBeenCalled();
      expect(service.queueDoor).toHaveBeenCalledWith('s1', { passId: 'pe1' }, jasmine.stringContaining('Asha Rao'));
      expect(component.outcome?.title).toBe('Let in');
      expect(component.outcome?.saved).toBeTrue();
      expect(el().textContent).toContain('Saved · sends when online');
    }));

    it('a band not on any list becomes a walk-in; "Let in now" is saved together with the scan', fakeAsync(() => {
      start(); goOffline();
      component.act({ raw: 'https://wallet.example/pay?eventid=BIG7&tagid=C9' }, 'door');
      flushMicrotasks();
      expect(component.outcome?.title).toContain('walk-in');
      const e = component.outcome!.letIn!;
      component.letIn(e);
      flushMicrotasks();
      expect(service.queueDoor.calls.mostRecent().args[1]).toEqual({ passId: 'p9', letIn: true });
    }));

    it('a band this phone does not know: search by name instead', fakeAsync(() => {
      start(); goOffline();
      component.act({ raw: 'BIG7:NEW1' }, 'door');
      flushMicrotasks();
      expect(component.outcome?.title).toBe('Band not known on this phone');
      expect(service.queueDoor).not.toHaveBeenCalled();
    }));

    it('a replaced band is flagged; after checking, continues with its owner', fakeAsync(() => {
      start(); goOffline();
      component.act({ raw: 'BIG7:OLD' }, 'door');
      flushMicrotasks();
      expect(component.outcome?.title).toBe('Replaced band');
      component.continueFlagged();
      flushMicrotasks();
      expect(service.queueDoor.calls.mostRecent().args[1]).toEqual({ passId: 'p8', confirmReplaced: true });
    }));

    it('staff bands and people not admitted are refused on this phone too', fakeAsync(() => {
      doorList!.passes[3].isAdmitted = false;
      start(); goOffline();
      component.act({ raw: 'BIG7:STAFF' }, 'door'); flushMicrotasks();
      expect(component.outcome?.title).toBe('Staff band');
      component.act({ passId: 'p8' }, 'door'); flushMicrotasks();
      expect(component.outcome?.title).toBe('Not admitted at the gate');
      expect(service.queueDoor).not.toHaveBeenCalled();
    }));

    it('search uses the door list saved on this phone', fakeAsync(() => {
      start(); goOffline();
      component.onSearch('chen');
      tick(300); flushMicrotasks();
      expect(service.searchPasses).not.toHaveBeenCalled();
      expect(component.results.map(r => r.name)).toEqual(['Chen Wu']);
    }));

    it('saved actions not sent yet show on the lists, marked "not sent"', fakeAsync(() => {
      service.pendingDoor.and.returnValue([{ body: { passId: 'p9' }, createdAt: new Date().toISOString() } as any]);
      start();
      expect(component.walkin.map(e => e.pass?.name)).toEqual(['Chen Wu']);
      expect(component.counts?.walkin).toBe(1);
      expect(el().textContent).toContain('not sent');
    }));

    it('no door list on this phone: "Door not available offline yet"', fakeAsync(() => {
      doorList = null;
      start(); goOffline();
      component.act({ raw: 'BIG7:pe1' }, 'door');
      flushMicrotasks();
      expect(component.outcome?.title).toBe('Door not available offline yet');
    }));

    it('online but no answer: decides on this phone and saves it', fakeAsync(() => {
      service.door.and.rejectWith({ status: 0 });
      start();
      component.act({ raw: 'BIG7:pe1' }, 'door');
      flushMicrotasks();
      expect(service.queueDoor).toHaveBeenCalled();
      expect(component.outcome?.saved).toBeTrue();
    }));
  });
});
