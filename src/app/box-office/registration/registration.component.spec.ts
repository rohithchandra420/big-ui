import { BACKUP_GATE_STUB_PROVIDER } from '../backup-gate.testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { RegistrationComponent } from './registration.component';
import { BoxOfficeService } from '../box-office.service';
import { EventService } from '../../core/event.service';
import { AuthService } from '../../core/auth.service';
import { GateFeedbackService } from '../../core/gate-feedback.service';
import { Ticket } from '../../models/ticket.model';
import { EventItem } from '../../models/event.model';
import { ConnectionService } from '../../core/offline/connection.service';
import { HttpErrorResponse } from '@angular/common/http';

const mockActiveEvent = { _id: 'evt1', name: 'Test Event', description: '', status: 'active' } as EventItem;

const mockBookings: Ticket[] = [
  new Ticket(1, 'Arjun', 'Mehta', 'arjun@example.com', '9000000001', 'TXN1', 'sent', 100, [
    { item_name: 'Festival Ticket', item_quantity: 1, order_id: 1, admissionId: null as any, isAdmitted: true, isActive: true, name: 'Arjun Mehta', phone_no: '9000000001', email: 'arjun@example.com' } as any,
    { item_name: 'Camping', item_quantity: 1, order_id: 1, admissionId: null as any, isAdmitted: false, isActive: true, name: '', phone_no: '', email: '' } as any,
  ], 't1'),
  new Ticket(2, 'Priya', 'Nair', 'priya@example.com', '9000000002', 'TXN2', 'not_sent', 50, [
    { item_name: 'Day Pass', item_quantity: 1, order_id: 2, admissionId: null as any, isAdmitted: false, isActive: true, name: 'Priya Nair', phone_no: '9000000002', email: '' } as any,
  ], 't2'),
];

describe('RegistrationComponent', () => {
  let component: RegistrationComponent;
  let fixture: ComponentFixture<RegistrationComponent>;
  let boxOfficeServiceSpy: jasmine.SpyObj<BoxOfficeService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let feedbackSpy: jasmine.SpyObj<GateFeedbackService>;
  let activeEventSubject: BehaviorSubject<EventItem | null>;
  let connectionStub: { state: string; state$: BehaviorSubject<string> };
  let eventServiceStub: { activeEvent: BehaviorSubject<EventItem | null>, currentActiveEvent: EventItem | null };

  beforeEach(async () => {
    boxOfficeServiceSpy = jasmine.createSpyObj('BoxOfficeService', ['getAllTicketsSaved', 'searchTickets']);
    boxOfficeServiceSpy.getAllTicketsSaved.and.returnValue(of({ data: mockBookings, asOf: new Date(), fromCache: false }));
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    feedbackSpy = jasmine.createSpyObj('GateFeedbackService', ['found', 'notFound', 'error', 'unlock', 'setMuted'], { muted: false });
    connectionStub = { state: 'online', state$: new BehaviorSubject<string>('online') };
    activeEventSubject = new BehaviorSubject<EventItem | null>(mockActiveEvent);
    eventServiceStub = {
      activeEvent: activeEventSubject,
      get currentActiveEvent() { return activeEventSubject.value; }
    };

    await TestBed.configureTestingModule({
      declarations: [RegistrationComponent],
      providers: [
        BACKUP_GATE_STUB_PROVIDER,
        { provide: BoxOfficeService, useValue: boxOfficeServiceSpy },
        { provide: AuthService, useValue: { currentUser: null } },
        { provide: Router, useValue: routerSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: EventService, useValue: eventServiceStub },
        { provide: GateFeedbackService, useValue: feedbackSpy },
        { provide: ConnectionService, useValue: connectionStub },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(RegistrationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads bookings on init, scoped to the active event', () => {
    expect(boxOfficeServiceSpy.getAllTicketsSaved).toHaveBeenCalledWith('evt1');
    expect(component.bookings).toEqual(mockBookings);
  });

  it('computes totalAttendees across all bookings', () => {
    expect(component.totalAttendees).toBe(3);
  });

  it('computes admittedCount', () => {
    expect(component.admittedCount).toBe(1);
  });

  it('computes pendingAdmitsCount', () => {
    expect(component.pendingAdmitsCount).toBe(2);
  });

  it('computes incompleteDetailsCount for items missing name/phone/email', () => {
    expect(component.incompleteDetailsCount).toBe(2);
  });

  it('computes spotRegistrationsCount for tickets with a SPOT- transaction_id', () => {
    component.bookings = [
      ...mockBookings,
      new Ticket(3, 'Walkin', 'Guest', 'walkin@example.com', '9000000099', 'SPOT-123', 'not_sent', 10, [], 't3'),
    ];
    expect(component.spotRegistrationsCount).toBe(1);
  });

  it('passChips() groups a booking\'s shopcart item names, tagged by pass type, for the Look Up result cards', () => {
    expect(component.passChips(mockBookings[0])).toEqual([
      { label: 'Festival Ticket', festival: true },
      { label: 'Camping', festival: false },
    ]);
  });

  describe('lookUp()', () => {
    it('does nothing when the search term is empty', () => {
      component.searchTerm = '   ';
      component.lookUp();
      expect(boxOfficeServiceSpy.searchTickets).not.toHaveBeenCalled();
    });

    it('navigates straight to the booking when exactly one result comes back', () => {
      boxOfficeServiceSpy.searchTickets.and.returnValue(of([mockBookings[0]] as any));
      component.searchTerm = 'Arjun';

      component.lookUp();

      expect(boxOfficeServiceSpy.searchTickets).toHaveBeenCalledWith('Arjun', 'evt1');
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
      expect(component.searching).toBeFalse();
      expect(component.searched).toBeTrue();
    });

    it('shows a result list when there are multiple matches', () => {
      boxOfficeServiceSpy.searchTickets.and.returnValue(of(mockBookings as any));
      component.searchTerm = 'a';

      component.lookUp();
      fixture.detectChanges();

      expect(routerSpy.navigate).not.toHaveBeenCalled();
      expect(component.searchResults).toEqual(mockBookings);
    });

    describe('gate sound/vibration', () => {
      it('unlocks audio from the Look Up tap', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(of([]));
        component.searchTerm = 'x';
        component.lookUp();
        expect(feedbackSpy.unlock).toHaveBeenCalled();
      });

      it('plays Found for exactly one match', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(of([mockBookings[0]] as any));
        component.searchTerm = 'Arjun';
        component.lookUp();
        expect(feedbackSpy.found).toHaveBeenCalledTimes(1);
        expect(feedbackSpy.notFound).not.toHaveBeenCalled();
      });

      it('plays nothing for several matches (not a result yet)', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(of(mockBookings as any));
        component.searchTerm = 'a';
        component.lookUp();
        expect(feedbackSpy.found).not.toHaveBeenCalled();
        expect(feedbackSpy.notFound).not.toHaveBeenCalled();
      });

      it('plays Not Found when nothing matches', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(of([]));
        component.searchTerm = 'nobody';
        component.lookUp();
        expect(feedbackSpy.notFound).toHaveBeenCalledTimes(1);
        expect(feedbackSpy.found).not.toHaveBeenCalled();
      });

      it('plays the Error sound (not Not Found) when the lookup fails', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => new Error('fail')));
        component.searchTerm = 'anything';
        component.lookUp();
        expect(feedbackSpy.error).toHaveBeenCalledTimes(1);
        expect(feedbackSpy.notFound).not.toHaveBeenCalled();
      });
    });

    describe('failure message', () => {
      const render = () => { fixture.detectChanges(); return fixture.nativeElement.textContent as string; };

      it('says the server could not be reached on a network failure, not "no booking found"', () => {
        component.bookings = [];   // nothing loaded to fall back on
        boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => ({ status: 0 })));
        component.searchTerm = 'Arjun';
        component.lookUp();
        const text = render();
        expect(component.searchError).toContain('Could not reach the server');
        expect(text).toContain('Look Up failed: Could not reach the server');
        expect(text).not.toContain('No booking found');
      });

      it('says the server had a problem on a 5xx', () => {
        boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => ({ status: 500, error: 'Search failed' })));
        component.searchTerm = 'Arjun';
        component.lookUp();
        expect(render()).toContain('server ran into a problem');
      });

      it('still says "No booking found" for a successful search with no matches, and clears an old error', () => {
        component.bookings = [];
        boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => ({ status: 0 })));
        component.searchTerm = 'Arjun';
        component.lookUp();
        boxOfficeServiceSpy.searchTickets.and.returnValue(of([]));
        component.searchTerm = 'nobody';
        component.lookUp();
        const text = render();
        expect(component.searchError).toBe('');
        expect(text).toContain('No booking found for "nobody"');
        expect(text).not.toContain('Look Up failed');
      });

      it('plays nothing for an empty search term', () => {
        component.searchTerm = '  ';
        component.lookUp();
        expect(feedbackSpy.found).not.toHaveBeenCalled();
        expect(feedbackSpy.notFound).not.toHaveBeenCalled();
      });
    });

    it('leaves searchResults empty and marks searched when nothing matches', () => {
      boxOfficeServiceSpy.searchTickets.and.returnValue(of([]));
      component.searchTerm = 'nobody';

      component.lookUp();

      expect(component.searchResults).toEqual([]);
      expect(component.searched).toBeTrue();
    });

    it('marks searched (with no results) when the request fails', () => {
      boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => new Error('fail')));
      component.searchTerm = 'anything';

      component.lookUp();

      expect(component.searching).toBeFalse();
      expect(component.searched).toBeTrue();
      expect(component.searchResults).toEqual([]);
    });
  });

  it('toggleSound() flips the device mute setting', () => {
    component.toggleSound();
    expect(feedbackSpy.setMuted).toHaveBeenCalledWith(true);
  });

  it('goToBooking navigates to /box-office/registration/:id', () => {
    component.goToBooking('t1');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
  });

  describe('spot registration', () => {
    it('openSpotRegistration shows the form', () => {
      component.openSpotRegistration();
      expect(component.showSpotRegistration).toBeTrue();
    });

    it('onSpotRegistrationRegistered hides the form and navigates to the new booking', () => {
      component.openSpotRegistration();
      component.onSpotRegistrationRegistered(mockBookings[0]);
      expect(component.showSpotRegistration).toBeFalse();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
    });

    it('onSpotRegistrationCancelled hides the form without navigating', () => {
      component.openSpotRegistration();
      component.onSpotRegistrationCancelled();
      expect(component.showSpotRegistration).toBeFalse();
      expect(routerSpy.navigate).not.toHaveBeenCalled();
    });
  });

  describe('openScanner()', () => {
    it('opens the scanner dialog and navigates to the scanned booking on close', () => {
      const afterClosedSpy = jasmine.createSpyObj({ afterClosed: of('t1') }) as MatDialogRef<any>;
      dialogSpy.open.and.returnValue(afterClosedSpy);

      component.openScanner();

      expect(dialogSpy.open).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
    });

    it('unlocks audio from the Scan QR tap, so the scan result can be heard', () => {
      const afterClosedSpy = jasmine.createSpyObj({ afterClosed: of(null) }) as MatDialogRef<any>;
      dialogSpy.open.and.returnValue(afterClosedSpy);
      component.openScanner();
      expect(feedbackSpy.unlock).toHaveBeenCalled();
    });

    it('does not navigate when the dialog closes without a scan result', () => {
      const afterClosedSpy = jasmine.createSpyObj({ afterClosed: of(null) }) as MatDialogRef<any>;
      dialogSpy.open.and.returnValue(afterClosedSpy);

      component.openScanner();

      expect(routerSpy.navigate).not.toHaveBeenCalled();
    });
  });

  describe('offline (PWA P3-6)', () => {
    const QR_ID = 'a1b2c3d4e5f6a1b2c3d4e5f6';
    const qrBooking = new Ticket(7, 'Lucan', 'Mehrotra', 'lucan@example.org', '9000000007', 'TXN7', 'sent', 10, [], QR_ID);
    const qrText = (oid: number) => JSON.stringify({ _id: QR_ID, oid, tid: 'x', sig: 'abc' });

    it('offline: Look Up searches the bookings saved on this device, not the server', () => {
      connectionStub.state = 'offline';
      component.searchTerm = 'priya';
      component.lookUp();
      expect(boxOfficeServiceSpy.searchTickets).not.toHaveBeenCalled();
      expect(component.searchedCopy).toBeTrue();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't2']);
    });

    it('online with no answer: falls back to the bookings on this device', () => {
      boxOfficeServiceSpy.searchTickets.and.returnValue(throwError(() => ({ status: 0 })));
      component.searchTerm = 'mehta';
      component.lookUp();
      expect(component.searchError).toBe('');
      expect(component.searchedCopy).toBeTrue();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
    });

    it('shows the saved copy with its time', () => {
      const asOf = new Date(2026, 11, 5, 10, 42);
      boxOfficeServiceSpy.getAllTicketsSaved.and.returnValue(of({ data: mockBookings, asOf, fromCache: true }));
      activeEventSubject.next({ ...mockActiveEvent });
      expect(component.bookingsAsOf).toEqual(asOf);
    });

    it('offline with nothing saved: says so, and Look Up explains why', () => {
      connectionStub.state = 'offline';
      boxOfficeServiceSpy.getAllTicketsSaved.and.returnValue(throwError(() =>
        new HttpErrorResponse({ status: 0, statusText: 'Offline', error: 'offline-no-copy' })));
      activeEventSubject.next({ ...mockActiveEvent });
      expect(component.offlineNoCopy).toBeTrue();
      component.searchTerm = 'priya';
      component.lookUp();
      expect(component.searchError).toContain('not saved on this device');
      expect(feedbackSpy.error).toHaveBeenCalled();
    });

    it('a ticket QR read offline opens the saved booking with "QR not checked"', () => {
      component.bookings = [qrBooking];
      const ref = jasmine.createSpyObj({ afterClosed: of({ ticketId: QR_ID, qrUnchecked: true, raw: qrText(7) }) }) as MatDialogRef<any>;
      dialogSpy.open.and.returnValue(ref);
      component.openScanner();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/box-office/registration', QR_ID], { queryParams: { qr: 'unchecked' } });
    });

    it('a ticket QR read offline whose order number does not match is not opened', () => {
      component.bookings = [qrBooking];
      const ref = jasmine.createSpyObj({ afterClosed: of({ ticketId: QR_ID, qrUnchecked: true, raw: qrText(8) }) }) as MatDialogRef<any>;
      dialogSpy.open.and.returnValue(ref);
      component.openScanner();
      expect(routerSpy.navigate).not.toHaveBeenCalled();
      expect(component.searchError).toContain('not in the copy saved on this device');
      expect(feedbackSpy.notFound).toHaveBeenCalled();
    });

    it('reloads the live bookings when the connection comes back', () => {
      boxOfficeServiceSpy.getAllTicketsSaved.and.returnValue(of({ data: mockBookings, asOf: new Date(), fromCache: true }));
      activeEventSubject.next({ ...mockActiveEvent });
      boxOfficeServiceSpy.getAllTicketsSaved.calls.reset();
      boxOfficeServiceSpy.getAllTicketsSaved.and.returnValue(of({ data: mockBookings, asOf: new Date(), fromCache: false }));
      connectionStub.state$.next('offline');
      connectionStub.state$.next('online');
      expect(boxOfficeServiceSpy.getAllTicketsSaved).toHaveBeenCalledWith('evt1');
      expect(component.bookingsAsOf).toBeNull();
    });

    it('Spot Registration is disabled offline', () => {
      connectionStub.state = 'offline';
      fixture.detectChanges();
      const btn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
        .find(b => b.textContent!.includes('Spot Registration'));
      expect(btn?.disabled).toBeTrue();
    });
  });
});
