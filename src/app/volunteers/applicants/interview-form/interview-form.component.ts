import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NotificationService } from '../../../core/notification.service';
import { ApplicantsService } from '../applicants.service';
import { ApplicantDetail, InterviewQuestion, MODE_LABEL } from '../applicants.model';

/**
 * Volunteers › Applicants › Record the interview (Volunteer Intake VR2): the
 * round's questions with an input per answer type, the interview score (1–10)
 * and notes. Save draft keeps it open; Finish needs the score and the required
 * answers and marks the applicant Interviewed. A finished interview stays
 * editable (each save is in the history). Anyone in the group records it.
 */
@Component({
  selector: 'app-interview-form',
  templateUrl: './interview-form.component.html'
})
export class InterviewFormComponent implements OnChanges {
  @Input() applicant: ApplicantDetail | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  questions: InterviewQuestion[] = [];
  values: Record<string, string> = {};
  score: number | null = null;
  notes = '';
  loading = false;
  busy = false;
  error = '';

  readonly scores = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  readonly ratings = ['1', '2', '3', '4', '5'];
  readonly modeLabel = MODE_LABEL;

  constructor(private applicants: ApplicantsService, private notify: NotificationService) {}

  get done(): boolean { return this.applicant?.interview?.state === 'done'; }

  async ngOnChanges() {
    const a = this.applicant;
    if (!a) return;
    this.values = Object.fromEntries((a.interview?.answers || []).map(x => [x.question, x.value]));
    this.score = a.interview?.score ?? null;
    this.notes = a.interview?.notes || '';
    this.loading = true;
    this.error = '';
    try {
      const set = await this.applicants.questions(a.event);
      this.questions = set.questions.filter(q => !q.hidden);
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not load the interview questions.';
    } finally {
      this.loading = false;
    }
  }

  pick(q: InterviewQuestion, v: string) {
    const id = q._id!;
    this.values = { ...this.values, [id]: this.values[id] === v ? '' : v };
  }

  /** Required questions still without an answer (for Finish). */
  get missing(): InterviewQuestion[] {
    return this.questions.filter(q => q.required && !(this.values[q._id!] || '').trim());
  }

  async save(finish: boolean) {
    const a = this.applicant;
    if (!a || this.busy) return;
    const finishing = finish || this.done;
    if (finishing && !this.score) { this.error = 'Give the interview score (1 to 10).'; return; }
    if (finishing && this.missing.length) { this.error = `Answer the required question${this.missing.length > 1 ? 's' : ''} first.`; return; }
    this.busy = true;
    this.error = '';
    try {
      await this.applicants.saveInterview(a._id, {
        answers: this.questions.map(q => ({ question: q._id!, value: (this.values[q._id!] || '').trim() })),
        score: this.score, notes: this.notes.trim(), finish
      });
      this.notify.openSucessSnackBar(finishing ? (this.done ? 'Interview updated' : 'Interview finished') : 'Draft saved');
      this.saved.emit();
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not save the interview.';
    } finally {
      this.busy = false;
    }
  }

  trackQ = (_: number, q: InterviewQuestion) => q._id;
  trackV = (_: number, v: string | number) => v;
}
