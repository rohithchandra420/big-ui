import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SchedulePanelComponent } from './schedule-panel.component';
import { ApplicantsService } from '../applicants.service';
import { NotificationService } from '../../../core/notification.service';
import { AppSelectComponent } from '../../../shared/app-select/app-select.component';
import { AppOptionComponent } from '../../../shared/app-select/app-option.component';
import { DateTimeComponent } from '../../../shared/date-time/date-time.component';

describe('SchedulePanelComponent', () => {
  let fixture: ComponentFixture<SchedulePanelComponent>;
  let c: SchedulePanelComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let done: number | null;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    done = null;
    service = jasmine.createSpyObj('ApplicantsService', ['interviewers', 'schedulePreview', 'schedule']);
    service.interviewers.and.returnValue(Promise.resolve({ me: 'u1', interviewers: [{ _id: 'u0', name: 'Lead Zero' }, { _id: 'u1', name: 'Lead One' }] } as any));
    service.schedulePreview.and.returnValue(Promise.resolve({
      dryRun: true, interviewer: 'u1', capacity: 4, leftOut: [],
      timeline: [
        { at: '2027-01-05T04:30:00Z', busy: false, _id: 'a', name: 'Perrin Vale' },
        { at: '2027-01-05T04:45:00Z', busy: true },
        { at: '2027-01-05T05:00:00Z', busy: false, _id: 'b', name: 'Sella Ombrin' }
      ]
    } as any));
    service.schedule.and.returnValue(Promise.resolve({ scheduled: [{ _id: 'a', name: 'x', at: '' }, { _id: 'b', name: 'y', at: '' }], leftOut: [] }));
    await TestBed.configureTestingModule({
      declarations: [SchedulePanelComponent, AppSelectComponent, AppOptionComponent, DateTimeComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(SchedulePanelComponent);
    c = fixture.componentInstance;
    c.eventId = 'e7';
    c.picked = [{ _id: 'a', name: 'Perrin Vale' } as any, { _id: 'b', name: 'Sella Ombrin' } as any];
    c.done.subscribe(n => (done = n));
  });

  it('defaults the interviewer to me and shows the planned calls, busy slots skipped', fakeAsync(() => {
    fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges();
    expect(c.form.interviewer).toBe('u1');
    expect(service.schedulePreview).toHaveBeenCalled();
    expect(c.callCount).toBe(2);
    expect(el().querySelectorAll('.vi-slot').length).toBe(3);
    expect(el().querySelector('.vi-slot.busy')!.textContent).toContain('Already booked');
  }));

  it('refuses To before From without asking the server', fakeAsync(() => {
    fixture.detectChanges(); flushMicrotasks();
    service.schedulePreview.calls.reset();
    c.form.from = '12:00'; c.form.to = '11:00';
    c.refresh(); flushMicrotasks();
    expect(c.error).toContain('after');
    expect(service.schedulePreview).not.toHaveBeenCalled();
  }));

  it('shows the server refusal and who was left out', fakeAsync(() => {
    service.schedulePreview.and.returnValue(Promise.reject({ error: { message: 'Only 1 of 2 calls fit', leftOut: [{ _id: 'b', name: 'Sella Ombrin', reason: 'no room' }] } }));
    fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges();
    expect(c.error).toContain('Only 1 of 2');
    expect(el().querySelector('.vi-left')!.textContent).toContain('Sella Ombrin');
  }));

  it('confirm schedules and reports how many', fakeAsync(() => {
    fixture.detectChanges(); flushMicrotasks();
    c.confirm(); flushMicrotasks();
    expect(service.schedule.calls.mostRecent().args[0].ids).toEqual(['a', 'b']);
    expect(done as number | null).toBe(2);
  }));
});
