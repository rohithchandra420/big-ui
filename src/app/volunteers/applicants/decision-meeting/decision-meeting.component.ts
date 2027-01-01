import { Component, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { ApplicantsService } from '../applicants.service';
import { ApplicantDetail, ApplicantRow, DecisionKind, LIST_LABEL, reasonLabel, SelectResult, STATUS_LABEL } from '../applicants.model';

type Queue = 'todo' | 'deferred' | 'all';

/**
 * Volunteers › Applicants › Decision meeting (Volunteer Intake VR3): step
 * through interviewed people in priority order, with both scores and the
 * interview, and Select / Defer / Reject. After a decision it moves on to the
 * next person. The host reloads the list (`changed`) after every decision.
 */
@Component({
  selector: 'app-decision-meeting',
  templateUrl: './decision-meeting.component.html'
})
export class DecisionMeetingComponent implements OnChanges {
  @Input() eventName = '';
  /** The round's rows, in priority order (the page's list, unfiltered). */
  @Input() rows: ApplicantRow[] = [];
  @Output() changed = new EventEmitter<void>();
  @Output() leave = new EventEmitter<void>();

  queueKind: Queue = 'todo';
  queue: ApplicantRow[] = [];
  counts = { todo: 0, deferred: 0, all: 0 };
  currentId = '';
  detail: ApplicantDetail | null = null;
  error = '';
  showQueue = false;
  showForm = false;
  /** Side panel: Select, Reject or Defer for the current person. */
  action: 'select' | DecisionKind | null = null;
  private seq = 0;

  readonly statusLabel = STATUS_LABEL;
  readonly listLabel = LIST_LABEL;
  readonly reason = reasonLabel;

  constructor(private applicants: ApplicantsService) {}

  ngOnChanges(ch: SimpleChanges) {
    if (!ch['rows']) return;
    // After a decision the host reloads the rows: move on from the person just decided.
    const after = this.awaitNext;
    this.awaitNext = '';
    this.buildQueue(after || undefined);
  }

  private inQueue(r: ApplicantRow, q: Queue): boolean {
    if (q === 'todo') return r.status === 'interviewed';
    if (q === 'deferred') return r.status === 'deferred';
    return r.interviewState === 'done';
  }

  private buildQueue(keepNextOf?: string) {
    const rows = this.rows || [];
    this.counts = {
      todo: rows.filter(r => this.inQueue(r, 'todo')).length,
      deferred: rows.filter(r => this.inQueue(r, 'deferred')).length,
      all: rows.filter(r => this.inQueue(r, 'all')).length
    };
    const before = this.queue;
    this.queue = rows.filter(r => this.inQueue(r, this.queueKind));
    let id = this.currentId;
    if (keepNextOf) {
      // After a decision: the next person after the one just decided (in the old order) still in the queue.
      const at = before.findIndex(r => r._id === keepNextOf);
      const next = before.slice(at + 1).find(r => this.queue.some(q => q._id === r._id))
        || this.queue.find(r => r._id === keepNextOf) || this.queue[0];
      id = next?._id || '';
    } else if (!this.queue.some(r => r._id === id)) {
      id = this.queue[0]?._id || '';
    }
    if (id !== this.currentId || !this.detail) this.go(id);
  }

  setQueue(q: Queue) {
    this.queueKind = q;
    this.currentId = '';
    this.buildQueue();
  }

  get index(): number { return this.queue.findIndex(r => r._id === this.currentId); }

  async go(id: string) {
    this.currentId = id;
    this.detail = null;
    this.error = '';
    this.showForm = false;
    this.showQueue = false;
    this.action = null;
    if (!id) return;
    const mine = ++this.seq;
    try {
      const d = await this.applicants.detail(id);
      if (mine === this.seq) this.detail = d;
    } catch (err: any) {
      if (mine === this.seq) this.error = err?.error?.message || 'Could not load this person.';
    }
  }

  step(by: -1 | 1) {
    const i = this.index + by;
    if (i >= 0 && i < this.queue.length) this.go(this.queue[i]._id);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(ev: KeyboardEvent) {
    if (this.action) return;
    const t = ev.target as HTMLElement | null;
    // Also not while writing an email: the message is a contenteditable box in a dialog.
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest?.('[contenteditable], .cdk-overlay-container'))) return;
    if (ev.key === 'ArrowRight') this.step(1);
    if (ev.key === 'ArrowLeft') this.step(-1);
  }

  get canSelect(): boolean { return !!this.detail && this.detail.interview.state === 'done' && this.detail.status !== 'selected'; }
  get canDecide(): boolean { return !!this.detail && this.detail.status !== 'selected'; }

  /** The person just decided: once the host has reloaded the rows, move on to the next one. */
  private awaitNext = '';

  decided() {
    this.awaitNext = this.currentId;
    this.action = null;
    this.changed.emit();
  }

  selected(_: SelectResult) { this.decided(); }

  get actionTitle(): string {
    const n = this.detail?.name || '';
    return this.action === 'select' ? `Select · ${n}` : this.action === 'rejected' ? `Reject · ${n}` : `Defer · ${n}`;
  }

  trackRow = (_: number, r: ApplicantRow) => r._id;
  trackIndex = (i: number) => i;
}
