import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../core/notification.service';

/**
 * The password rule, kept in step with big-api `models/user.js`
 * (`isStrongPassword`: validator.js isStrongPassword, 8+ characters, one each
 * of upper case, lower case, number and symbol). The symbol list is
 * validator.js's own.
 */
const SYMBOL = /[-#!$@£%^&*()_+|~=`{}\[\]:";'<>?,./\\ ]/;
export const PASSWORD_RULES: { key: string; label: string; ok: (v: string) => boolean }[] = [
  { key: 'length', label: 'At least 8 characters', ok: v => v.length >= 8 },
  { key: 'upper', label: 'An upper case letter', ok: v => /[A-Z]/.test(v) },
  { key: 'lower', label: 'A lower case letter', ok: v => /[a-z]/.test(v) },
  { key: 'number', label: 'A number', ok: v => /[0-9]/.test(v) },
  { key: 'symbol', label: 'A symbol, like ! @ # $', ok: v => SYMBOL.test(v) },
];

export const strongPassword = (c: AbstractControl): ValidationErrors | null => {
  const v = String(c.value ?? '');
  if (!v) return null;   // "required" covers it
  if (v !== v.trim()) return { edgeSpace: true };
  return PASSWORD_RULES.every(r => r.ok(v)) ? null : { weak: true };
};

export const newPasswordsMatch = (g: AbstractControl): ValidationErrors | null => {
  const next = g.get('next')?.value, confirm = g.get('confirm')?.value;
  return confirm && next !== confirm ? { mismatch: true } : null;
};

export const NEW_PASSWORD_MESSAGES = {
  edgeSpace: 'Password cannot start or end with a space',
  weak: 'Password does not meet every rule below',
};

/**
 * Change your own password (Profile page). Server: PATCH /user/me/password —
 * it checks the current password and signs out every other device.
 */
@Component({
  selector: 'app-change-password',
  templateUrl: './change-password.component.html'
})
export class ChangePasswordComponent implements OnChanges {
  @Input() open = false;
  @Output() closed = new EventEmitter<void>();

  readonly rules = PASSWORD_RULES;
  readonly nextMessages = NEW_PASSWORD_MESSAGES;

  form = this.fb.nonNullable.group({
    current: ['', [Validators.required, Validators.maxLength(128)]],
    next: ['', [Validators.required, Validators.maxLength(128), strongPassword]],
    confirm: ['', [Validators.required]],
  }, { validators: newPasswordsMatch });

  show = false;
  saving = false;
  /** What the server said when it refused (wrong current password, too many tries…). */
  serverError = '';
  /** The server's refusal was about the current password. */
  currentWrong = false;

  constructor(
    private fb: FormBuilder,
    private profileService: ProfileService,
    private notificationService: NotificationService
  ) {
    this.form.controls.current.valueChanges.subscribe(() => { this.currentWrong = false; this.serverError = ''; });
  }

  ngOnChanges(changes: SimpleChanges): void {
    // A fresh form every time the panel opens: no typed password stays behind.
    if (changes['open'] && this.open) this.reset();
  }

  ruleMet(rule: { ok: (v: string) => boolean }): boolean {
    return rule.ok(this.form.controls.next.value);
  }

  get sameAsCurrent(): boolean {
    const { current, next } = this.form.getRawValue();
    return !!next && next === current;
  }

  get canSave(): boolean {
    return this.form.valid && !this.sameAsCurrent && !this.saving;
  }

  save(): void {
    if (!this.canSave) { this.form.markAllAsTouched(); return; }
    const { current, next } = this.form.getRawValue();
    this.saving = true;
    this.serverError = '';
    this.profileService.changePassword(current, next).subscribe({
      next: () => {
        this.saving = false;
        this.notificationService.openSucessSnackBar('Password changed. Your other devices were signed out.');
        this.close();
      },
      error: err => {
        this.saving = false;
        const msg = err?.error?.message || err?.error?.errors?.[0]?.msg;
        this.currentWrong = err?.status === 400 && msg === 'Current password is wrong';
        this.serverError = err?.status === 0 ? 'No connection. Try again when you are back online.'
          : msg || 'Could not change your password';
      }
    });
  }

  close(): void {
    this.reset();
    this.closed.emit();
  }

  private reset(): void {
    this.form.reset();
    this.show = false;
    this.saving = false;
    this.serverError = '';
    this.currentWrong = false;
  }
}
