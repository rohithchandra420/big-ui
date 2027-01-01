import { ComponentFixture, TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, SimpleChange } from '@angular/core';
import { DecisionMeetingComponent } from './decision-meeting.component';
import { ApplicantsService } from '../applicants.service';
import { ApplicantRow } from '../applicants.model';

const row = (id: string, rank: number, status: string, interviewState = 'done'): ApplicantRow => ({
  _id: id, rank, formRow: rank + 1, name: 'Person ' + id, email: '', phone: '', list: 'shortlist', score: 80, signals: {} as any,
  pastBloom: false, topPreferences: '', vehicle: '', excel: '', status: status as any, slotAt: null, slotMinutes: null, slotMode: null,
  interviewerId: null, interviewerName: '', interviewScore: 7, interviewState: interviewState as any, decisionReason: '', userId: null
});
const detailOf = (id: string, status = 'interviewed'): any => ({
  _id: id, name: 'Person ' + id, status, list: 'shortlist', score: 80, pastBloom: false, topPreferences: '', vehicle: '', why: '', checkOnCall: '',
  answers: [], history: [], decision: { reason: '', note: '', by: '', at: null }, userName: '',
  interview: { state: 'done', score: 7, notes: '', answers: [], recordedBy: '', recordedAt: null }
});

describe('DecisionMeetingComponent', () => {
  let fixture: ComponentFixture<DecisionMeetingComponent>;
  let c: DecisionMeetingComponent;
  let service: jasmine.SpyObj<ApplicantsService>;
  let changed = 0;
  const setRows = (rows: ApplicantRow[]) => {
    c.rows = rows;
    c.ngOnChanges({ rows: new SimpleChange(null, rows, false) });
    flushMicrotasks(); fixture.detectChanges();
  };

  beforeEach(async () => {
    changed = 0;
    service = jasmine.createSpyObj('ApplicantsService', ['detail']);
    service.detail.and.callFake((id: string) => Promise.resolve(detailOf(id)));
    await TestBed.configureTestingModule({
      declarations: [DecisionMeetingComponent],
      providers: [{ provide: ApplicantsService, useValue: service }],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(DecisionMeetingComponent);
    c = fixture.componentInstance;
    c.changed.subscribe(() => changed++);
  });

  it('queues interviewed people in priority order and steps through them', fakeAsync(() => {
    setRows([row('a', 1, 'interviewed'), row('b', 2, 'new', 'none'), row('c', 3, 'interviewed'), row('d', 4, 'deferred')]);
    expect(c.queue.map(r => r._id)).toEqual(['a', 'c']);
    expect(c.counts).toEqual({ todo: 2, deferred: 1, all: 3 });
    expect(c.currentId).toBe('a');
    c.step(1); flushMicrotasks();
    expect(c.currentId).toBe('c');
    c.setQueue('deferred'); flushMicrotasks();
    expect(c.queue.map(r => r._id)).toEqual(['d']);
  }));

  it('arrow keys do not step while writing in a dialog', fakeAsync(() => {
    setRows([row('a', 1, 'interviewed'), row('c', 3, 'interviewed')]);
    const overlay = document.createElement('div');
    overlay.className = 'cdk-overlay-container';
    const box = document.createElement('div');
    overlay.appendChild(box);
    c.onKey({ key: 'ArrowRight', target: box } as any); flushMicrotasks();
    expect(c.currentId).toBe('a');
    c.onKey({ key: 'ArrowRight', target: document.body } as any); flushMicrotasks();
    expect(c.currentId).toBe('c');
  }));

  it('after a decision moves on to the next person once the rows reload', fakeAsync(() => {
    setRows([row('a', 1, 'interviewed'), row('c', 3, 'interviewed'), row('e', 5, 'interviewed')]);
    c.go('c'); flushMicrotasks();
    c.decided();
    expect(changed).toBe(1);
    setRows([row('a', 1, 'interviewed'), row('c', 3, 'rejected'), row('e', 5, 'interviewed')]);
    expect(c.currentId).toBe('e');
  }));

  it('Select waits for a finished interview; nothing to decide once Selected', fakeAsync(() => {
    service.detail.and.callFake((id: string) => Promise.resolve({ ...detailOf(id), interview: { ...detailOf(id).interview, state: 'draft' } }));
    setRows([row('a', 1, 'interviewed')]);
    expect(c.canSelect).toBeFalse();
    expect(c.canDecide).toBeTrue();
    c.detail = detailOf('a', 'selected');
    expect(c.canDecide).toBeFalse();
  }));
});
