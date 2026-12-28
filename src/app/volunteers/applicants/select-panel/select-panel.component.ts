import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { NotificationService } from '../../../core/notification.service';
import { ApplicantsService } from '../applicants.service';
import { ApplicantDetail, LoginCheck, PickDept, SelectResult } from '../applicants.model';

/**
 * Volunteers › Applicants › Select (Volunteer Intake VR3). Checks the email
 * first: no login → create a Volunteer (form filled from the application);
 * an active Volunteer login → link it; anything else → refused, handled on
 * Admin › Users. Either way they go on the round's event staff list.
 */
@Component({
  selector: 'app-select-panel',
  templateUrl: './select-panel.component.html'
})
export class SelectPanelComponent implements OnChanges {
  @Input() applicant: ApplicantDetail | null = null;
  @Output() done = new EventEmitter<SelectResult>();
  @Output() cancel = new EventEmitter<void>();

  check: LoginCheck | null = null;
  departments: PickDept[] = [];
  form = { name: '', email: '', phone: '', departmentId: '', dateOfJoining: '', password: '', foodPreference: '', gender: '' };
  showPassword = false;
  /** Use the server's default starting password (hotfix 1.98.1; Select only). */
  useDefault = false;
  loading = false;
  busy = false;
  error = '';

  readonly foods = [{ key: 'veg', label: 'Veg' }, { key: 'non-veg', label: 'Non-veg' }];
  readonly genders = ['Male', 'Female', 'Prefer not to say'];

  constructor(private applicants: ApplicantsService, private notify: NotificationService) {}

  async ngOnChanges() {
    const a = this.applicant;
    if (!a) return;
    this.form = { name: a.name, email: a.email, phone: a.phone, departmentId: '', dateOfJoining: '', password: '', foodPreference: '', gender: '' };
    this.loading = true;
    this.error = '';
    try {
      this.check = await this.applicants.loginCheck(a._id);
      this.departments = this.check.departments;
      this.form.departmentId = this.departments.find(d => d.pool)?._id || '';
      this.form.dateOfJoining = this.check.joiningDate;
      this.useDefault = !!this.check.defaultPassword;
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not check the email.';
    } finally {
      this.loading = false;
    }
  }

  get creating(): boolean { return this.check?.state === 'none'; }

  async save() {
    const a = this.applicant;
    if (!a || !this.check || this.busy || this.check.state === 'refused') return;
    if (this.creating) {
      if (this.form.name.trim().length < 2) { this.error = 'Name: at least 2 characters.'; return; }
      if (!this.form.email.trim()) { this.error = 'An email is needed for the login.'; return; }
      if (!this.form.dateOfJoining) { this.error = 'Pick the joining date.'; return; }
      if (!this.useDefault && this.form.password.length < 8) { this.error = 'Starting password: at least 8 characters, with upper and lower case, a number and a symbol.'; return; }
    }
    this.busy = true;
    this.error = '';
    try {
      const r = await this.applicants.select(a._id, this.creating ? {
        name: this.form.name.trim(), email: this.form.email.trim(), phone: this.form.phone.trim(),
        departmentId: this.form.departmentId || null, dateOfJoining: this.form.dateOfJoining,
        ...(this.useDefault ? { useDefault: true } : { password: this.form.password }),
        foodPreference: this.form.foodPreference || undefined, gender: this.form.gender || undefined
      } : {});
      this.notify.openSucessSnackBar(r.linked ? `Selected and linked: ${r.userName}` : `Selected: ${r.userName} can now log in`);
      this.done.emit(r);
    } catch (err: any) {
      this.error = err?.error?.message || 'Could not select this person.';
    } finally {
      this.busy = false;
    }
  }

  trackDept = (_: number, d: PickDept) => d._id;
  trackKey = (_: number, k: { key: string } | string) => (typeof k === 'string' ? k : k.key);
}
