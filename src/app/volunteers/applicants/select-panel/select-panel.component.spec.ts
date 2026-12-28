import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SelectPanelComponent } from './select-panel.component';
import { ApplicantsService } from '../applicants.service';
import { NotificationService } from '../../../core/notification.service';
import { AppSelectComponent } from '../../../shared/app-select/app-select.component';
import { AppOptionComponent } from '../../../shared/app-select/app-option.component';
import { DateTimeComponent } from '../../../shared/date-time/date-time.component';
import { LoginCheck } from '../applicants.model';

const check = (state: LoginCheck['state'], defaultPassword = false): LoginCheck => ({
  state, reason: state === 'refused' ? 'This email belongs to a TL login. Handle it on Admin › Users.' : '',
  existing: state === 'none' ? null : { _id: 'u5', name: 'Oren C' },
  departments: [{ _id: 'd1', name: 'Tenting', pool: false }, { _id: 'd0', name: 'Volunteer', pool: true }],
  eventName: 'BiG 7.0', joiningDate: '2027-02-12', defaultPassword
});

describe('SelectPanelComponent', () => {
  let fixture: ComponentFixture<SelectPanelComponent>;
  let c: SelectPanelComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let done = 0;
  const el = () => fixture.nativeElement as HTMLElement;
  const start = (state: LoginCheck['state'], withDefault = false) => {
    service.loginCheck.and.returnValue(Promise.resolve(check(state, withDefault)));
    c.applicant = { _id: 'a', name: 'Oren Castellane', email: 'oren.c@example.com', phone: '+91 90000 11111' } as any;
    c.ngOnChanges(); flushMicrotasks(); fixture.detectChanges();
  };

  beforeEach(async () => {
    done = 0;
    service = jasmine.createSpyObj('ApplicantsService', ['loginCheck', 'select']);
    service.select.and.returnValue(Promise.resolve({ status: 'selected', userId: 'u9', userName: 'Oren Castellane', linked: false }));
    await TestBed.configureTestingModule({
      declarations: [SelectPanelComponent, AppSelectComponent, AppOptionComponent, DateTimeComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(SelectPanelComponent);
    c = fixture.componentInstance;
    c.done.subscribe(() => done++);
  });

  it('new login: fills from the application, defaults to the pool and the event start, needs a password', fakeAsync(() => {
    start('none');
    expect(c.form).toEqual(jasmine.objectContaining({ name: 'Oren Castellane', email: 'oren.c@example.com', departmentId: 'd0', dateOfJoining: '2027-02-12' }));
    c.save(); flushMicrotasks();
    expect(c.error).toContain('password');
    c.form.password = 'Secure@123';
    c.save(); flushMicrotasks();
    expect(service.select.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ departmentId: 'd0', password: 'Secure@123', dateOfJoining: '2027-02-12' }));
    expect(done).toBe(1);
  }));

  it('existing Volunteer login: links without a form', fakeAsync(() => {
    start('link');
    expect(el().querySelector('#vi-spw')).toBeNull();
    expect(el().textContent).toContain('Link and select');
    c.save(); flushMicrotasks();
    expect(service.select.calls.mostRecent().args[1]).toEqual({});
  }));

  it('refused login: says why and offers no button', fakeAsync(() => {
    start('refused');
    expect(el().querySelector('.warn-banner')!.textContent).toContain('Admin › Users');
    expect(el().querySelector('.btn-cta')).toBeNull();
    c.save(); flushMicrotasks();
    expect(service.select).not.toHaveBeenCalled();
  }));

  it('default password set on the server: chip on, no field, sends useDefault only', fakeAsync(() => {
    start('none', true);
    expect(c.useDefault).toBeTrue();
    expect(el().querySelector('.vi-default-pw')).not.toBeNull();
    expect(el().querySelector('#vi-spw')).toBeNull();
    c.save(); flushMicrotasks();
    const sent = service.select.calls.mostRecent().args[1];
    expect(sent.useDefault).toBeTrue();
    expect('password' in sent).toBeFalse();
  }));

  it('turning the chip off asks for a typed password again', fakeAsync(() => {
    start('none', true);
    c.useDefault = false; fixture.detectChanges();
    expect(el().querySelector('#vi-spw')).not.toBeNull();
    c.save(); flushMicrotasks();
    expect(c.error).toContain('password');
    expect(service.select).not.toHaveBeenCalled();
  }));

  it('no default on the server: no chip, typed password as before', fakeAsync(() => {
    start('none', false);
    expect(el().querySelector('.vi-default-pw')).toBeNull();
    expect(c.useDefault).toBeFalse();
  }));
});
