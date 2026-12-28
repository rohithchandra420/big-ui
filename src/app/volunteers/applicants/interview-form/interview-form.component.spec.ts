import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { InterviewFormComponent } from './interview-form.component';
import { ApplicantsService } from '../applicants.service';
import { NotificationService } from '../../../core/notification.service';

const applicant = (state: 'none' | 'draft' | 'done' = 'none'): any => ({
  _id: 'a', event: 'e7', name: 'Perrin Vale', phone: '+91 90000 00001', score: 80, checkOnCall: '',
  interview: { scheduledAt: '2027-01-05T04:30:00Z', minutes: 15, mode: 'call', place: '', interviewerId: 'u1', interviewer: 'Lead One', scheduledBy: 'Lead One',
    answers: state === 'none' ? [] : [{ question: 'q1', text: 'Which days?', value: 'All four' }], score: state === 'done' ? 7 : null,
    notes: '', state, recordedBy: '', recordedAt: null }
});

describe('InterviewFormComponent', () => {
  let fixture: ComponentFixture<InterviewFormComponent>;
  let c: InterviewFormComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let saved = 0;

  const start = (state: 'none' | 'draft' | 'done' = 'none') => {
    c.applicant = applicant(state);
    c.ngOnChanges(); flushMicrotasks(); fixture.detectChanges();
  };

  beforeEach(async () => {
    saved = 0;
    service = jasmine.createSpyObj('ApplicantsService', ['questions', 'saveInterview']);
    service.questions.and.returnValue(Promise.resolve({ canEdit: false, questions: [
      { _id: 'q1', text: 'Which days?', type: 'short', options: [], required: true, hidden: false },
      { _id: 'q2', text: 'Ever led a team?', type: 'yesno', options: [], required: false, hidden: false },
      { _id: 'q3', text: 'Old one', type: 'short', options: [], required: false, hidden: true }
    ] }));
    service.saveInterview.and.returnValue(Promise.resolve({} as any));
    await TestBed.configureTestingModule({
      declarations: [InterviewFormComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(InterviewFormComponent);
    c = fixture.componentInstance;
    c.saved.subscribe(() => saved++);
  });

  it('shows the round\'s questions, hidden ones left out', fakeAsync(() => {
    start();
    expect(c.questions.map(q => q._id)).toEqual(['q1', 'q2']);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.vi-ivq').length).toBe(2);
  }));

  it('a draft saves without score; Finish needs score and required answers', fakeAsync(() => {
    start();
    c.save(false); flushMicrotasks();
    expect(service.saveInterview.calls.mostRecent().args[1].finish).toBeFalse();
    c.save(true); flushMicrotasks();
    expect(c.error).toContain('score');
    c.score = 8;
    c.save(true); flushMicrotasks();
    expect(c.error).toContain('required');
    c.values = { ...c.values, q1: 'All four' };
    c.pick(c.questions[1], 'yes');
    c.save(true); flushMicrotasks();
    const body = service.saveInterview.calls.mostRecent().args[1];
    expect(body).toEqual(jasmine.objectContaining({ finish: true, score: 8 }));
    expect(body.answers).toEqual([{ question: 'q1', value: 'All four' }, { question: 'q2', value: 'yes' }]);
    expect(saved).toBe(2);
  }));

  it('a finished interview loads its answers and stays finished on edit', fakeAsync(() => {
    start('done');
    expect(c.done).toBeTrue();
    expect(c.values['q1']).toBe('All four');
    expect(c.score).toBe(7);
    c.score = null;
    c.save(false); flushMicrotasks();
    expect(c.error).toContain('score');
    expect(service.saveInterview).not.toHaveBeenCalled();
  }));
});
