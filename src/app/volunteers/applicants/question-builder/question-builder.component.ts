import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NotificationService } from '../../../core/notification.service';
import { ApplicantsService } from '../applicants.service';
import { InterviewQuestion, QUESTION_TYPES, QuestionType } from '../applicants.model';

interface Draft { text: string; type: QuestionType; optionsText: string; required: boolean }

/**
 * Volunteers › Applicants › Interview questions (Volunteer Intake VR2): the
 * round's questions, asked on every call. DEV and DIR change them (the server
 * checks); everyone else sees them read-only. Removing a question that has
 * answers hides it (the server keeps it hidden too); it can be shown again.
 */
@Component({
  selector: 'app-question-builder',
  templateUrl: './question-builder.component.html'
})
export class QuestionBuilderComponent implements OnChanges {
  @Input() eventId = '';
  @Output() closed = new EventEmitter<void>();

  questions: InterviewQuestion[] = [];
  canEdit = false;
  loading = false;
  error = '';
  busy = false;
  dirty = false;
  /** -1 = adding a new one; null = form closed; else the index being edited. */
  editing: number | null = null;
  draft: Draft = this.emptyDraft();
  formError = '';

  readonly types = QUESTION_TYPES;
  typeLabel(t: QuestionType): string { return QUESTION_TYPES.find(x => x.key === t)?.label || t; }

  constructor(private applicants: ApplicantsService, private notify: NotificationService) {}

  ngOnChanges() { this.load(); }

  async load() {
    if (!this.eventId) return;
    this.loading = true;
    this.error = '';
    try {
      const set = await this.applicants.questions(this.eventId);
      this.canEdit = set.canEdit;
      this.questions = set.questions;
      this.dirty = false;
      this.editing = null;
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not load the interview questions.';
    } finally {
      this.loading = false;
    }
  }

  private emptyDraft(): Draft { return { text: '', type: 'short', optionsText: '', required: false }; }

  startAdd() { this.editing = -1; this.draft = this.emptyDraft(); this.formError = ''; }

  startEdit(i: number) {
    const q = this.questions[i];
    this.editing = i;
    this.draft = { text: q.text, type: q.type, optionsText: q.options.join('\n'), required: q.required };
    this.formError = '';
  }

  cancelEdit() { this.editing = null; this.formError = ''; }

  /** Options typed one per line (choice questions). */
  optionsOf(text: string): string[] {
    return [...new Set(text.split('\n').map(o => o.trim()).filter(Boolean))];
  }

  applyDraft() {
    const text = this.draft.text.trim();
    if (text.length < 2 || text.length > 300) { this.formError = 'Question: 2 to 300 characters.'; return; }
    const options = this.draft.type === 'choice' ? this.optionsOf(this.draft.optionsText) : [];
    if (this.draft.type === 'choice' && (options.length < 2 || options.length > 20)) { this.formError = 'A choice question needs 2 to 20 options, one per line.'; return; }
    if (options.some(o => o.length > 60)) { this.formError = 'Each option: up to 60 characters.'; return; }
    const q: InterviewQuestion = { text, type: this.draft.type, options, required: this.draft.required, hidden: false };
    if (this.editing === -1) this.questions = [...this.questions, q];
    else if (this.editing !== null) {
      const old = this.questions[this.editing];
      this.questions = this.questions.map((x, i) => (i === this.editing ? { ...q, _id: old._id, hidden: old.hidden, answers: old.answers } : x));
    }
    this.editing = null;
    this.dirty = true;
  }

  move(i: number, by: -1 | 1) {
    const j = i + by;
    if (j < 0 || j >= this.questions.length) return;
    const list = [...this.questions];
    [list[i], list[j]] = [list[j], list[i]];
    this.questions = list;
    this.dirty = true;
  }

  /** With answers: hide (answers kept). Without: take it out. */
  remove(i: number) {
    const q = this.questions[i];
    if (q.answers) this.questions = this.questions.map((x, k) => (k === i ? { ...x, hidden: true } : x));
    else this.questions = this.questions.filter((_, k) => k !== i);
    this.dirty = true;
  }

  restore(i: number) {
    this.questions = this.questions.map((x, k) => (k === i ? { ...x, hidden: false } : x));
    this.dirty = true;
  }

  get shownCount(): number { return this.questions.filter(q => !q.hidden).length; }

  async save() {
    if (!this.canEdit || this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await this.applicants.saveQuestions(this.eventId, this.questions.map(q => ({
        _id: q._id, text: q.text, type: q.type, options: q.options, required: q.required, hidden: q.hidden
      })));
      this.notify.openSucessSnackBar('Interview questions saved');
      await this.load();
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not save the interview questions.';
    } finally {
      this.busy = false;
    }
  }

  trackQ = (i: number, q: InterviewQuestion) => q._id || 'new-' + i;
  trackType = (_: number, t: { key: string }) => t.key;
}
