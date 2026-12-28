import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { VolunteerStoryComponent } from './volunteer-story.component';
import { ApplicantsService } from '../applicants.service';
import { AuthService } from '../../../core/auth.service';

const app = (eventName: string, status: string): any => ({
  _id: eventName, event: 'e', eventName, status, list: 'shortlist', score: 88, submittedAt: null,
  answers: [{ question: 'Tell us about yourself.', answer: 'Builds stages' }], why: 'Led teams', topPreferences: 'Tenting', vehicle: '',
  interview: { score: 8, notes: 'Calm', state: 'done', interviewer: 'Lead One', recordedAt: null, answers: [{ text: 'All four days?', value: 'yes' }] },
  decision: { reason: '', note: '', by: 'Lead One', at: '2027-01-08T10:00:00Z' }, history: []
});

describe('VolunteerStoryComponent', () => {
  let fixture: ComponentFixture<VolunteerStoryComponent>;
  let c: VolunteerStoryComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let user: BehaviorSubject<any>;
  let allowed = true;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    allowed = true;
    user = new BehaviorSubject<any>({ _id: 'me', role: 'DIR' });
    service = jasmine.createSpyObj('ApplicantsService', ['story']);
    service.story.and.returnValue(Promise.resolve({ applications: [app('BiG 7.0', 'selected'), app('BiG 6.0', 'deferred')] }));
    await TestBed.configureTestingModule({
      declarations: [VolunteerStoryComponent],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: AuthService, useValue: { user, canUseApplicants: () => allowed } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(VolunteerStoryComponent);
    c = fixture.componentInstance;
  });

  it('shows a closed button with the latest round, opens inline with a tab per round', fakeAsync(() => {
    c.userId = 'u9';
    fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges();
    expect(service.story).toHaveBeenCalledWith('u9');
    expect(el().querySelector('.vi-story-btn')!.textContent).toContain('BiG 7.0 · Selected');
    expect(el().querySelector('.vi-story-body')).toBeNull();
    c.open = true; fixture.detectChanges();
    expect(el().querySelectorAll('[role="tab"]').length).toBe(2);
    expect(el().querySelector('.vi-story-body')!.textContent).toContain('Calm');
    c.choose(1); fixture.detectChanges();
    expect(c.current!.eventName).toBe('BiG 6.0');
  }));

  it('renders nothing and asks nothing for people outside the Applicants group', fakeAsync(() => {
    allowed = false;
    user.next({ _id: 'me', role: 'TL' });
    c.userId = 'u9';
    fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges();
    expect(service.story).not.toHaveBeenCalled();
    expect(el().querySelector('.vi-story')).toBeNull();
  }));
});
