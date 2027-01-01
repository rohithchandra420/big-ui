import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ProfileService } from '../../profile/profile.service';
import {
  NEW_PASSWORD_MESSAGES, PASSWORD_RULES, newPasswordsMatch, strongPassword
} from '../../profile/change-password/change-password.component';

/**
 * Login page, second step: someone who signed in with a one-time password (Reset
 * password) or the shared starting one chooses their own. The server refuses
 * everything else until then (big-api middleware/auth.js).
 */
@Component({
  selector: 'app-new-password',
  templateUrl: './new-password.component.html'
})
export class NewPasswordComponent {
  @Input() email = '';
  /** The password they just signed in with; kept in memory only. */
  @Input() current = '';
  @Output() changed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  readonly rules = PASSWORD_RULES;
  readonly nextMessages = NEW_PASSWORD_MESSAGES;

  form = this.fb.nonNullable.group({
    next: ['', [Validators.required, Validators.maxLength(128), strongPassword]],
    confirm: ['', [Validators.required]],
  }, { validators: newPasswordsMatch });

  show = false;
  saving = false;
  serverError = '';

  constructor(private fb: FormBuilder, private profileService: ProfileService) { }

  ruleMet(rule: { ok: (v: string) => boolean }): boolean {
    return rule.ok(this.form.controls.next.value);
  }

  get sameAsCurrent(): boolean {
    const next = this.form.controls.next.value;
    return !!next && next === this.current;
  }

  get canSave(): boolean {
    return this.form.valid && !this.sameAsCurrent && !this.saving;
  }

  save(): void {
    if (!this.canSave) { this.form.markAllAsTouched(); return; }
    this.saving = true;
    this.serverError = '';
    this.profileService.changePassword(this.current, this.form.controls.next.value).subscribe({
      next: () => { this.saving = false; this.changed.emit(); },
      error: err => {
        this.saving = false;
        this.serverError = err?.status === 0 ? 'No connection. Try again when you are back online.'
          : err?.status === 401 ? 'Your sign-in has ended. Go back and sign in again.'
            : err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not change your password';
      }
    });
  }
}
