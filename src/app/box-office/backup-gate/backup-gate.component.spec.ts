import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { Router } from '@angular/router';
import { BackupGateComponent } from './backup-gate.component';
import { BackupGateService, BackupState } from '../backup-gate.service';
import { ConnectionService } from '../../core/offline/connection.service';
import { NotificationService } from '../../core/notification.service';
import { ConfirmationService } from '../../shared/confirm-dialog/confirmation.service';

// PWA Phase 4: Registration's backup gate card, banner and duplicate entries.
describe('BackupGateComponent', () => {
  let fixture: ComponentFixture<BackupGateComponent>;
  let comp: BackupGateComponent;
  let state$: BehaviorSubject<BackupState | null>;
  let conn: { state: string };
  let gate: any;

  const base = (extra: Partial<BackupState> = {}): BackupState =>
    ({ limit: 3, running: true, devices: [], thisDevice: false, canSwitch: true, openIssues: 0, ...extra });

  let router: { navigate: jasmine.Spy };

  beforeEach(async () => {
    router = { navigate: jasmine.createSpy('navigate') };
    state$ = new BehaviorSubject<BackupState | null>(null);
    conn = { state: 'online' };
    gate = {
      state$, bands$: new BehaviorSubject<any>(null), bandRows: null,
      load: jasmine.createSpy('load'),
      setThisPhone: jasmine.createSpy('setThisPhone').and.returnValue(of(base({ thisDevice: true }))),
      switchOff: jasmine.createSpy('switchOff').and.returnValue(of(base())),
      issues: jasmine.createSpy('issues').and.returnValue(of({ open: 1, resolved: 0, issues: [{
        _id: 'i1', action: 'admit', kind: 'admitted_twice', createdAt: '', resolved: false, resolvedAt: null, resolvedBy: '',
        pass: { _id: 'p1', name: 'Juno Abara', bookingId: 'BLM-1', orderId: 1, ticketId: 't1' },
        kept: { code: 'BIG9:6610', at: null, by: 'Desk Person', backup: false, phone: '', ownerName: '', ownerStaff: false, replaced: false },
        tried: { code: 'BIG9:7702', at: null, by: 'Gate Person', backup: true, phone: 'Gate Person', ownerName: '', ownerStaff: false, replaced: false }
      }] })),
      resolve: jasmine.createSpy('resolve').and.returnValue(of({}))
    };
    await TestBed.configureTestingModule({
      declarations: [BackupGateComponent],
      providers: [
        { provide: BackupGateService, useValue: gate },
        { provide: ConnectionService, useValue: conn },
        { provide: NotificationService, useValue: { openSucessSnackBar: () => undefined, openErrorSnackBar: () => undefined } },
        { provide: ConfirmationService, useValue: { confirm: () => of(true) } },
        { provide: Router, useValue: router }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(BackupGateComponent);
    comp = fixture.componentInstance;
    fixture.detectChanges();
  });

  const text = () => (fixture.nativeElement as HTMLElement).textContent || '';

  it('shows the switch card to the Manage group with phones in use', () => {
    state$.next(base({ devices: [{ _id: 'd1', name: 'Ines Halloran', onBy: 'x', onAt: new Date().toISOString(), thisDevice: false }] }));
    fixture.detectChanges();
    expect(text()).toContain('Backup gate');
    expect(text()).toContain('1 of 3');
    expect(text()).toContain("Ines Halloran's phone");
  });

  it('hides the card from people who cannot switch', () => {
    state$.next(base({ canSwitch: false }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.bkg-card')).toBeNull();
  });

  it('shows the banner on a backup phone', () => {
    state$.next(base({ thisDevice: true }));
    fixture.detectChanges();
    expect(text()).toContain('This phone is the backup gate');
  });

  it('other phones offline: points to the backup phones', () => {
    conn.state = 'offline';
    state$.next(base({ canSwitch: false, devices: [{ _id: 'd1', name: 'Ines Halloran', onBy: 'x', onAt: '', thisDevice: false }] }));
    fixture.detectChanges();
    expect(text()).toContain('Gate offline');
    expect(text()).toContain('Ines Halloran');
  });

  it('switches this phone on', () => {
    state$.next(base());
    comp.toggle();
    expect(gate.setThisPhone).toHaveBeenCalledWith(true, undefined);
  });

  it('all in use: lists the phones to switch off instead', () => {
    const full = base({ devices: [{ _id: 'd1', name: 'Ines Halloran', onBy: 'x', onAt: '', thisDevice: false }] });
    gate.setThisPhone.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: full })));
    state$.next(base());
    comp.toggle();
    expect(comp.full).toEqual(full);
    gate.setThisPhone.and.returnValue(of(base({ thisDevice: true })));
    comp.useInstead(full.devices[0]);
    expect(gate.setThisPhone).toHaveBeenCalledWith(true, 'd1');
    expect(comp.full).toBeNull();
  });

  it('opens the duplicate entries and marks one resolved', () => {
    state$.next(base({ openIssues: 1 }));
    fixture.detectChanges();
    expect(text()).toContain('1 possible duplicate entry');
    comp.openIssues();
    expect(gate.issues).toHaveBeenCalledWith('open');
    expect(comp.issues.length).toBe(1);
    expect(comp.where(comp.issues[0].tried)).toBe("Backup · Gate Person's phone");
    expect(comp.bandLine(comp.issues[0], comp.issues[0].kept, true)).toBe('band 6610');
    fixture.detectChanges();
    expect(text()).toContain('Open booking');
    comp.openBooking(comp.issues[0]);
    expect(router.navigate).toHaveBeenCalledWith(['/box-office/registration', 't1']);
    expect(comp.panelOpen).toBeFalse();
    comp.resolve(comp.issues[0]);
    expect(gate.resolve).toHaveBeenCalledWith('i1');
    expect(comp.issues.length).toBe(0);
    expect(comp.counts).toEqual({ open: 0, resolved: 1 });
  });
});
