import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DecidePanelComponent } from './decide-panel.component';
import { ApplicantsService } from '../applicants.service';
import { NotificationService } from '../../../core/notification.service';

describe('DecidePanelComponent', () => {
  let fixture: ComponentFixture<DecidePanelComponent>;
  let c: DecidePanelComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let done: string | null;

  beforeEach(async () => {
    done = null;
    service = jasmine.createSpyObj('ApplicantsService', ['decide']);
    service.decide.and.returnValue(Promise.resolve({ status: 'rejected' }));
    await TestBed.configureTestingModule({
      declarations: [DecidePanelComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(DecidePanelComponent);
    c = fixture.componentInstance;
    c.applicantId = 'a'; c.name = 'Oren Castellane';
    c.done.subscribe(k => (done = k));
  });

  it('shows the Reject reasons, or the Defer ones', () => {
    c.kind = 'rejected'; c.ngOnChanges(); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Under age');
    c.kind = 'deferred'; c.ngOnChanges(); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Keep as a reserve');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Under age');
  });

  it('needs a reason, and a note for Other', fakeAsync(() => {
    c.kind = 'rejected';
    c.save(); flushMicrotasks();
    expect(c.error).toContain('reason');
    c.reason = 'other';
    c.save(); flushMicrotasks();
    expect(c.error).toContain('note');
    c.note = ' Prefers stage work only ';
    c.save(); flushMicrotasks();
    expect(service.decide).toHaveBeenCalledWith('a', 'rejected', 'other', 'Prefers stage work only');
    expect(done as string | null).toBe('rejected');
  }));
});
