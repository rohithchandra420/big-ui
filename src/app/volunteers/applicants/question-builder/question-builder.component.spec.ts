import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { QuestionBuilderComponent } from './question-builder.component';
import { ApplicantsService } from '../applicants.service';
import { NotificationService } from '../../../core/notification.service';
import { QuestionSet } from '../applicants.model';

const set = (canEdit: boolean): QuestionSet => ({
  canEdit,
  questions: [
    { _id: 'q1', text: 'Which days can you come?', type: 'short', options: [], required: true, hidden: false, answers: 0 },
    { _id: 'q2', text: 'Ever led a team?', type: 'yesno', options: [], required: false, hidden: false, answers: 3 }
  ]
});

describe('QuestionBuilderComponent', () => {
  let fixture: ComponentFixture<QuestionBuilderComponent>;
  let c: QuestionBuilderComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  const el = () => fixture.nativeElement as HTMLElement;

  const start = (canEdit: boolean) => {
    service.questions.and.returnValue(Promise.resolve(set(canEdit)));
    c.eventId = 'e7';
    c.ngOnChanges(); flushMicrotasks(); fixture.detectChanges();
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj('ApplicantsService', ['questions', 'saveQuestions']);
    service.saveQuestions.and.returnValue(Promise.resolve({} as any));
    await TestBed.configureTestingModule({
      declarations: [QuestionBuilderComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(QuestionBuilderComponent);
    c = fixture.componentInstance;
  });

  it('read-only for people who cannot set questions', fakeAsync(() => {
    start(false);
    expect(el().querySelectorAll('.vi-qrow').length).toBe(2);
    expect(el().querySelector('.vi-ib')).toBeNull();
    expect(el().querySelector('.vi-add-q')).toBeNull();
    expect(el().textContent).toContain('Only Developers and Directors');
  }));

  it('adds, reorders and saves (choice needs 2+ options)', fakeAsync(() => {
    start(true);
    c.startAdd();
    c.draft = { text: 'Pick a shift', type: 'choice', optionsText: 'Morning', required: false };
    c.applyDraft();
    expect(c.formError).toContain('2 to 20 options');
    c.draft.optionsText = 'Morning\nEvening\nMorning';
    c.applyDraft();
    expect(c.questions.length).toBe(3);
    expect(c.questions[2].options).toEqual(['Morning', 'Evening']);
    c.move(2, -1);
    expect(c.questions.map(q => q.text)).toEqual(['Which days can you come?', 'Pick a shift', 'Ever led a team?']);
    c.save(); flushMicrotasks();
    const sent = service.saveQuestions.calls.mostRecent().args[1];
    expect(sent.map((q: any) => q.text)).toEqual(['Which days can you come?', 'Pick a shift', 'Ever led a team?']);
  }));

  it('removing a question with answers hides it; without answers takes it out', fakeAsync(() => {
    start(true);
    c.remove(1);
    expect(c.questions[1].hidden).toBeTrue();
    c.restore(1);
    expect(c.questions[1].hidden).toBeFalse();
    c.remove(0);
    expect(c.questions.map(q => q._id)).toEqual(['q2']);
    expect(c.dirty).toBeTrue();
  }));
});
