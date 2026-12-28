import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NotificationService } from '../../../core/notification.service';
import { ApplicantsService } from '../applicants.service';
import { DecisionKind, DEFER_REASONS, HistoryEntry, NOTE_MAX, REJECT_REASONS, reasonLabel } from '../applicants.model';

/**
 * Volunteers › Applicants › Reject / Defer (Volunteer Intake VR3): a reason from
 * a fixed list (required), "Other" needs a note. The person stays on the list
 * and the decision can change later, except once Selected (the server checks).
 */
@Component({
  selector: 'app-decide-panel',
  templateUrl: './decide-panel.component.html'
})
export class DecidePanelComponent implements OnChanges {
  @Input() applicantId = '';
  @Input() name = '';
  @Input() kind: DecisionKind = 'rejected';
  @Input() history: HistoryEntry[] = [];
  @Output() done = new EventEmitter<DecisionKind>();
  @Output() cancel = new EventEmitter<void>();

  reason = '';
  note = '';
  error = '';
  busy = false;
  readonly noteMax = NOTE_MAX;
  readonly label = reasonLabel;

  get reasons() { return this.kind === 'rejected' ? REJECT_REASONS : DEFER_REASONS; }

  constructor(private applicants: ApplicantsService, private notify: NotificationService) {}

  ngOnChanges() { this.reason = ''; this.note = ''; this.error = ''; }

  async save() {
    if (this.busy) return;
    if (!this.reason) { this.error = 'Pick a reason.'; return; }
    if (this.reason === 'other' && !this.note.trim()) { this.error = 'Write a note for "Other".'; return; }
    this.busy = true;
    this.error = '';
    try {
      await this.applicants.decide(this.applicantId, this.kind, this.reason, this.note.trim());
      this.notify.openSucessSnackBar(`${this.kind === 'rejected' ? 'Rejected' : 'Deferred'}: ${this.name}`);
      this.done.emit(this.kind);
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not save the decision.';
    } finally {
      this.busy = false;
    }
  }

  trackKey = (_: number, r: { key: string }) => r.key;
  trackIndex = (i: number) => i;
}
