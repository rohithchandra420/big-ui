import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { BehaviorSubject } from 'rxjs';
import { EventService } from '../../core/event.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ApplicantsComponent } from './applicants.component';
import { ApplicantsService } from './applicants.service';
import { ApplicantDetail, ApplicantRow, ApplicantsPage } from './applicants.model';
import { SlidePanelComponent } from '../../shared/slide-panel/slide-panel.component';
import { NotificationService } from '../../core/notification.service';
import { ViewModeService } from '../../core/view-mode.service';
import { AppSelectComponent } from '../../shared/app-select/app-select.component';
import { AppOptionComponent } from '../../shared/app-select/app-option.component';
import { AuthService } from '../../core/auth.service';
import { ConfirmationService } from '../../shared/confirm-dialog/confirmation.service';
import { of } from 'rxjs';

// Invented sample people only.
const sig = { effort: 4, responsibility: 3, lifeStage: 5, motivation: 4, handsOn: 2 };
const row = (id: string, rank: number, name: string, extra: Partial<ApplicantRow> = {}): ApplicantRow => ({
  _id: id, rank, formRow: rank + 1, name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: '+91 90000 0000' + rank,
  list: 'shortlist', score: 90 - rank, signals: sig, pastBloom: false, topPreferences: 'Logistics', vehicle: '', excel: 'No', status: 'new',
  slotAt: null, slotMinutes: null, slotMode: null, interviewerId: null, interviewerName: '', interviewScore: null, interviewState: 'none', decisionReason: '', userId: null, ...extra
});
const page = (): ApplicantsPage => ({
  event: { _id: 'e7', name: 'BiG 7.0', status: 'active' },
  rounds: [{ _id: 'e7', name: 'BiG 7.0', status: 'active', count: 4 }, { _id: 'e6', name: 'BiG 6.0', status: 'archived', count: 9 }],
  canSetQuestions: false,
  me: 'u1',
  rows: [
    row('a', 1, 'Perrin Vale', { pastBloom: true }),
    row('b', 2, 'Sella Ombrin', { list: 'maybe', score: 66 }),
    row('c', 3, 'Doran Keske', { list: 'no', score: 40, status: 'interview-scheduled', slotAt: '2027-01-05T04:45:00Z', slotMinutes: 15, slotMode: 'call', interviewerId: 'u1', interviewerName: 'Lead One' }),
    row('d', 4, 'Doran Keske', { list: 'unscored', score: null })
  ]
});
const detail = (): ApplicantDetail => ({
  ...row('a', 1, 'Perrin Vale', { pastBloom: true }), event: 'e7', eventName: 'BiG 7.0', submittedAt: '2026-12-01T10:00:00Z',
  answers: [{ question: 'Tell us about yourself.', answer: 'Builds stages' }, { question: 'Looking forward to?', answer: 'The crew' }],
  why: 'Led teams', checkOnCall: 'Exact dates', yourCall: '', importedAt: '2026-12-28T10:00:00Z', importedBy: 'Lead One',
  history: [{ action: 'imported', at: '2026-12-28T10:00:00Z', by: 'Lead One', from: '', to: '', reason: '' }],
  interview: { scheduledAt: null, minutes: null, mode: null, place: '', interviewerId: null, interviewer: '', scheduledBy: '',
    answers: [], score: null, notes: '', state: 'none', recordedBy: '', recordedAt: null },
  decision: { reason: '', note: '', by: '', at: null }, userId: null, userName: ''
} as any);

describe('ApplicantsComponent', () => {
  let fixture: ComponentFixture<ApplicantsComponent>;
  let component: ApplicantsComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let notify: jasmine.SpyObj<NotificationService>;
  let cardsOn = false;
  let activeEvent: BehaviorSubject<any>;
  let phoneOn = false;
  let user: BehaviorSubject<any>;
  let confirm: jasmine.SpyObj<ConfirmationService>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    cardsOn = phoneOn = false;
    activeEvent = new BehaviorSubject<any>({ _id: 'e7', name: 'BiG 7.0', status: 'active' });
    user = new BehaviorSubject<any>({ _id: 'u1', role: 'TL' });
    confirm = jasmine.createSpyObj('ConfirmationService', ['confirm']);
    confirm.confirm.and.returnValue(of(true));
    service = jasmine.createSpyObj('ApplicantsService', ['list', 'detail', 'import', 'cancelCall', 'moveCall']);
    service.list.and.callFake(() => Promise.resolve(page()));
    service.detail.and.callFake(() => Promise.resolve(detail()));
    notify = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);
    await TestBed.configureTestingModule({
      declarations: [ApplicantsComponent, SlidePanelComponent, AppSelectComponent, AppOptionComponent],
      imports: [FormsModule],
      providers: [
        { provide: ApplicantsService, useValue: service },
        { provide: EventService, useValue: { activeEvent } },
        { provide: NotificationService, useValue: notify },
        { provide: AuthService, useValue: { user } },
        { provide: ConfirmationService, useValue: confirm },
        { provide: ViewModeService, useValue: { cards: () => cardsOn, get isPhone() { return phoneOn; }, modeOf: () => 'cards', setMode: () => {} } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(ApplicantsComponent);
    component = fixture.componentInstance;
  });

  const start = () => { fixture.detectChanges(); flushMicrotasks(); fixture.detectChanges(); };

  it('loads the sidebar event, then any round from the picker, archived too', fakeAsync(() => {
    start();
    expect(service.list).toHaveBeenCalledWith('e7');
    expect(component.roundOptions.map(r => r._id)).toEqual(['e7', 'e6']);
    component.pickRound('e6'); flushMicrotasks();
    expect(service.list).toHaveBeenCalledWith('e6');
    activeEvent.next({ _id: 'e8', name: 'BiG 8.0', status: 'active' }); flushMicrotasks();
    expect(service.list).toHaveBeenCalledWith('e8');
  }));

  it('lists the round in priority order and hides Not scored by default', fakeAsync(() => {
    start();
    expect(component.rows.map(r => r._id)).toEqual(['a', 'b', 'c']);
    expect(el().querySelectorAll('.vi-tbl tbody tr').length).toBe(3);
    expect(component.listChips.map(c => `${c.key}:${c.count}`)).toEqual(['shortlist:1', 'maybe:1', 'no:1', 'unscored:1']);
    component.toggleList('unscored');
    expect(component.rows.map(r => r._id)).toEqual(['a', 'b', 'c', 'd']);
    component.toggleList('shortlist');
    expect(component.rows.map(r => r._id)).toEqual(['b', 'c', 'd']);
  }));

  it('searches name, email and phone', fakeAsync(() => {
    start();
    component.search = 'sella'; component.refilter();
    expect(component.rows.map(r => r._id)).toEqual(['b']);
    component.search = 'perrin@'; component.refilter();
    expect(component.rows.map(r => r._id)).toEqual(['a']);
    component.search = '00003'; component.refilter();
    expect(component.rows.map(r => r._id)).toEqual(['c']);
  }));

  it('opens one applicant with the scores, the check and folded answers', fakeAsync(() => {
    start();
    component.open(component.rows[0]);
    flushMicrotasks(); fixture.detectChanges();
    expect(service.detail).toHaveBeenCalledWith('a');
    const panel = el().querySelector('.vi-detail')!;
    expect(panel.textContent).toContain('Led teams');
    expect(panel.querySelector('.vi-check')!.textContent).toContain('Exact dates');
    expect(panel.querySelectorAll('.vi-sig-row').length).toBe(5);
    expect(panel.querySelectorAll('.vi-a').length).toBe(0);
    component.toggleAllAnswers(); fixture.detectChanges();
    expect(panel.querySelectorAll('.vi-a').length).toBe(2);
    component.toggleAnswer(0); fixture.detectChanges();
    expect(panel.querySelectorAll('.vi-a').length).toBe(1);
  }));

  it('phone cards show one card per applicant, never the table', fakeAsync(() => {
    cardsOn = phoneOn = true;
    start();
    expect(el().querySelectorAll('.vi-card').length).toBe(3);
    expect(el().querySelector('.vi-tbl')).toBeNull();
  }));

  it('import: into the sidebar event; checks first, then imports and reloads it', fakeAsync(() => {
    start();
    service.import.and.callFake((_i, _r, _s, dry) => Promise.resolve({
      created: 4, updated: 0, responses: 4, scored: 3, unscored: 1, unmatched: 0, skipped: 0,
      byList: { shortlist: 1, maybe: 1, 'young-hold': 0, no: 1, unscored: 1 }, ...(dry ? { dryRun: true } : {})
    }));
    component.startImport();
    component.responses = { headers: ['Timestamp'], rows: [{ formRow: 2, values: ['x'] }] };
    component.scored = [{ list: 'shortlist', headers: ['Form row'], rows: [['2']] }];
    component.check(); flushMicrotasks();
    expect(service.import.calls.mostRecent().args[0]).toBe('e7');
    expect(service.import.calls.mostRecent().args[3]).toBeTrue();
    expect(component.preview!.created).toBe(4);
    component.confirmImport(); flushMicrotasks();
    expect(service.import.calls.mostRecent().args[3]).toBeFalse();
    expect(notify.openSucessSnackBar).toHaveBeenCalled();
    expect(service.list.calls.mostRecent().args[0]).toBe('e7');
    expect(component.mode).toBe('closed');
  }));

  it('import: nothing without a sidebar event', fakeAsync(() => {
    activeEvent.next(null);
    start();
    expect(component.canImport).toBeFalse();
    component.startImport();
    component.responses = { headers: [], rows: [] };
    component.scored = [];
    component.check(); flushMicrotasks();
    expect(service.import).not.toHaveBeenCalled();
  }));

  it('Signals: the header explains the scoring and each row gives its numbers', fakeAsync(() => {
    start();
    expect(component.signalText(component.rows[0])).toBe('Effort 4 · Responsibility 3 · Life stage 5 · Motivation 4 · Hands-on 2');
    expect(component.signalText({ signals: { ...sig, handsOn: null } })).toContain('Hands-on –');
    expect(component.signalsHelp).toContain('Effort (25 pts)');
    expect(el().querySelector('.vi-tbl-scroll')).not.toBeNull();
  }));

  it('an answer shows under its question, in its own box', fakeAsync(() => {
    start();
    component.open(component.rows[0]);
    flushMicrotasks(); component.toggleAnswer(0); fixture.detectChanges();
    const ans = el().querySelector('.vi-answer.open')!;
    expect(ans.querySelector('.vi-q-text')!.textContent).toContain('Tell us about yourself.');
    expect(ans.querySelector('.vi-a p')!.textContent).toContain('Builds stages');
  }));

  it('shows the empty state when nothing is imported yet', fakeAsync(() => {
    service.list.and.returnValue(Promise.resolve({ event: null, rounds: [], canSetQuestions: false, me: 'u1', rows: [] }));
    start();
    expect(el().querySelector('.vi-empty')!.textContent).toContain('No applicants yet');
  }));

  // ── VR2 ──

  it('only open people can be picked; scheduled ones show their slot instead', fakeAsync(() => {
    start();
    const ticks = el().querySelectorAll('tbody .vl-tickbox');
    expect(ticks.length).toBe(2); // a + b (c has a call, d is unscored → hidden)
    expect(el().querySelector('.vi-slotcell.mine')!.textContent).toContain('Lead One');
    component.togglePick(component.rows[0]);
    component.togglePick(component.rows.find(r => r._id === 'c')!); // locked: ignored
    fixture.detectChanges();
    expect([...component.picked]).toEqual(['a']);
    expect(el().querySelector('.vi-pickbar')!.textContent).toContain('1 selected');
  }));

  it('Schedule interviews hands the picked rows to the schedule panel', fakeAsync(() => {
    start();
    component.toggleAllShown();
    expect(component.picked.size).toBe(2);
    component.startSchedule(); fixture.detectChanges();
    expect(component.mode).toBe('schedule');
    expect(component.pickedRows.map(r => r._id)).toEqual(['a', 'b']);
    expect(component.panelTitle).toBe('Schedule interviews');
    component.scheduled(); flushMicrotasks();
    expect(component.picked.size).toBe(0);
    expect(component.mode).toBe('closed');
  }));

  it('My interviews keeps only my calls', fakeAsync(() => {
    start();
    expect(component.myCount).toBe(1);
    component.toggleMine();
    expect(component.rows.map(r => r._id)).toEqual(['c']);
    expect(component.appliedChips.some(c => c.id === 'mine')).toBeTrue();
    component.removeChip('mine');
    expect(component.mine).toBeFalse();
  }));

  it('the interviewer (or a top role) may move or cancel a call; others may not', fakeAsync(() => {
    const withCall = { ...detail(), status: 'interview-scheduled',
      interview: { ...detail().interview, scheduledAt: '2027-01-05T04:45:00Z', minutes: 15, mode: 'call', interviewerId: 'u1', interviewer: 'Lead One' } } as any;
    service.detail.and.returnValue(Promise.resolve(withCall));
    service.cancelCall.and.returnValue(Promise.resolve({}));
    start();
    component.open(component.rows[0]); flushMicrotasks(); fixture.detectChanges();
    expect(component.canChangeCall(component.detail)).toBeTrue();
    component.cancelCall(); flushMicrotasks();
    expect(service.cancelCall).toHaveBeenCalledWith('a');
    user.next({ _id: 'u2', role: 'TL' });
    expect(component.canChangeCall({ ...withCall, interview: { ...withCall.interview, interviewerId: 'u9' } })).toBeFalse();
    user.next({ _id: 'u2', role: 'DIR' });
    expect(component.canChangeCall({ ...withCall, interview: { ...withCall.interview, interviewerId: 'u9' } })).toBeTrue();
    // Once interviewed: no Move / Cancel, even for a top role
    expect(component.canChangeCall({ ...withCall, status: 'interviewed', interview: { ...withCall.interview, state: 'done' } })).toBeFalse();
    expect(component.canChangeCall({ ...withCall, interview: { ...withCall.interview, state: 'draft' } })).toBeTrue();
  }));

  it('Start interview opens the form; closing it goes back to the applicant', fakeAsync(() => {
    start();
    component.open(component.rows[0]); flushMicrotasks(); fixture.detectChanges();
    expect(el().querySelector('.vi-ivbox .btn-cta')!.textContent).toContain('Start interview');
    component.startInterview();
    expect(component.mode).toBe('interview');
    component.panelClosed();
    expect(component.mode).toBe('view');
  }));

  // ── VR3 ──

  it('Select waits for a finished interview; Defer / Reject open their panel', fakeAsync(() => {
    start();
    component.open(component.rows[0]); flushMicrotasks(); fixture.detectChanges();
    expect(component.canSelectNow).toBeFalse();
    expect(component.canDecideNow).toBeTrue();
    component.startDecision('rejected');
    expect(component.mode).toBe('rejected');
    expect(component.panelTitle).toBe('Reject · Perrin Vale');
    component.panelClosed();
    expect(component.mode).toBe('view');
  }));

  it('the Decision meeting replaces the list while open', fakeAsync(() => {
    start();
    component.openMeeting(); fixture.detectChanges();
    expect(el().querySelector('app-decision-meeting')).not.toBeNull();
    expect(el().querySelector('.vi-tbl')).toBeNull();
    component.closeMeeting(); fixture.detectChanges();
    expect(el().querySelector('.vi-tbl')).not.toBeNull();
  }));

  it('shows a Reject / Defer reason under the status', fakeAsync(() => {
    service.list.and.callFake(() => Promise.resolve({ ...page(), rows: [row('a', 1, 'Perrin Vale', { status: 'rejected', decisionReason: 'no-show' })] }));
    start();
    const status = el().querySelector('tbody tr td:last-child')!;
    expect(status.textContent).toContain('Rejected');
    expect(status.textContent).toContain('No-show / not reachable');
  }));
});
