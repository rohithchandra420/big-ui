import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { NotificationService } from '../../../core/notification.service';
import { ApplicantsService } from '../applicants.service';
import {
  ApplicantRow, Interviewer, InterviewMode, LeftOut, MODE_LABEL, ScheduleRequest, SLOT_MINUTES, SlotStep
} from '../applicants.model';

/**
 * Volunteers › Applicants › Schedule interviews (Volunteer Intake VR2): the
 * picked applicants get one separate call each inside a time range, in
 * priority order. The preview comes from the server (it skips the
 * interviewer's other calls and says who is left out); nothing is saved until
 * "Schedule". Two interviewers can never get the same person (server claim).
 */
@Component({
  selector: 'app-schedule-panel',
  templateUrl: './schedule-panel.component.html'
})
export class SchedulePanelComponent implements OnInit {
  @Input() eventId = '';
  @Input() picked: ApplicantRow[] = [];
  @Output() done = new EventEmitter<number>();
  @Output() cancel = new EventEmitter<void>();

  interviewers: Interviewer[] = [];
  form = { interviewer: '', date: this.today(), from: '10:00', to: '12:00', minutes: 15, mode: 'call' as InterviewMode, place: '' };
  timeline: SlotStep[] = [];
  leftOut: LeftOut[] = [];
  error = '';
  checking = false;
  busy = false;
  private seq = 0;

  readonly minutesList = SLOT_MINUTES;
  readonly modes: { key: InterviewMode; label: string; icon: string }[] = [
    { key: 'call', label: MODE_LABEL.call, icon: 'call' }, { key: 'in-person', label: MODE_LABEL['in-person'], icon: 'groups' }
  ];

  constructor(private applicants: ApplicantsService, private notify: NotificationService) {}

  async ngOnInit() {
    try {
      const r = await this.applicants.interviewers();
      this.interviewers = r.interviewers;
      this.form.interviewer = r.interviewers.some(i => i._id === r.me) ? r.me : r.interviewers[0]?._id || '';
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not load the interviewers.';
    }
    this.refresh();
  }

  private today(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private request(): ScheduleRequest {
    return {
      event: this.eventId, ids: this.picked.map(p => p._id), interviewer: this.form.interviewer, date: this.form.date,
      from: this.form.from, to: this.form.to, minutes: this.form.minutes, mode: this.form.mode, place: this.form.place.trim()
    };
  }

  get ready(): boolean {
    return !!(this.eventId && this.picked.length && this.form.interviewer && this.form.date && this.form.from && this.form.to);
  }

  /** Any field changed: ask the server for the plan again (stale answers are dropped). */
  async refresh() {
    this.timeline = [];
    this.leftOut = [];
    this.error = '';
    if (!this.ready) return;
    if (this.form.to <= this.form.from) { this.error = '"To" must be after "From".'; return; }
    const mine = ++this.seq;
    this.checking = true;
    try {
      const p = await this.applicants.schedulePreview(this.request());
      if (mine !== this.seq) return;
      this.timeline = p.timeline;
      this.leftOut = p.leftOut;
    } catch (err: any) {
      if (mine !== this.seq) return;
      this.error = err?.error?.message || 'Could not plan the calls.';
      this.leftOut = err?.error?.leftOut || [];
    } finally {
      if (mine === this.seq) this.checking = false;
    }
  }

  setMinutes(m: number) { this.form.minutes = m; this.refresh(); }
  setMode(m: InterviewMode) { this.form.mode = m; }

  get callCount(): number { return this.timeline.filter(s => !s.busy).length; }

  async confirm() {
    if (!this.callCount || this.busy || this.checking) return;
    this.busy = true;
    this.error = '';
    try {
      const r = await this.applicants.schedule(this.request());
      const extra = r.leftOut.length ? ` · ${r.leftOut.length} left out` : '';
      this.notify.openSucessSnackBar(`Scheduled ${r.scheduled.length} interview${r.scheduled.length === 1 ? '' : 's'}${extra}`);
      this.done.emit(r.scheduled.length);
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not schedule the interviews.';
      this.leftOut = err?.error?.leftOut || this.leftOut;
    } finally {
      this.busy = false;
    }
  }

  trackStep = (i: number, s: SlotStep) => s.at + i;
  trackLeft = (_: number, l: LeftOut) => l._id;
  trackIv = (_: number, i: Interviewer) => i._id;
  trackMin = (_: number, m: number) => m;
  trackMode = (_: number, m: { key: string }) => m.key;
}
