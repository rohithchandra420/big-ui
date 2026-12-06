import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../core/notification.service';
import { AuthService } from '../../core/auth.service';
import { PHONE_PATTERN } from '../../core/phone';

export interface ProfileEditValues {
  name: string;
  phone: string;
  gender: string | null;
  foodPreference: 'veg' | 'non-veg';
}

/**
 * Edit profile (My Profile slide panel). Each field is saved through its own
 * "self only" route: name, phone, gender, food. Email, role and departments
 * stay with Admin › Users.
 */
@Component({
  selector: 'app-profile-edit',
  templateUrl: './profile-edit.component.html'
})
export class ProfileEditComponent implements OnChanges {
  @Input() open = false;
  @Input() values: ProfileEditValues | null = null;
  @Output() closed = new EventEmitter<void>();
  /** The fields that were saved, as stored. */
  @Output() saved = new EventEmitter<Partial<ProfileEditValues>>();

  readonly genders = ['Male', 'Female', 'Prefer not to say'];
  readonly nameMessages = { minlength: 'Name must be at least 2 characters', maxlength: 'Name must be at most 60 characters' };
  readonly phoneMessages = { pattern: '7 to 15 digits. A leading + is allowed.' };

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    phone: ['', [Validators.pattern(PHONE_PATTERN)]],
  });
  gender: string | null = null;
  food: 'veg' | 'non-veg' = 'veg';
  saving = false;
  error = '';

  constructor(
    private fb: FormBuilder,
    private profileService: ProfileService,
    private notificationService: NotificationService,
    private authService: AuthService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) this.reset();
  }

  /** Only what differs from the saved profile. */
  get changes(): Partial<ProfileEditValues> {
    const v = this.values;
    if (!v) return {};
    const out: Partial<ProfileEditValues> = {};
    const name = this.form.controls.name.value.trim();
    const phone = this.form.controls.phone.value.trim();
    if (name !== v.name) out.name = name;
    if (phone !== (v.phone || '')) out.phone = phone;
    if (this.gender && this.gender !== v.gender) out.gender = this.gender;
    if (this.food !== v.foodPreference) out.foodPreference = this.food;
    return out;
  }

  get canSave(): boolean {
    return this.form.valid && Object.keys(this.changes).length > 0 && !this.saving;
  }

  save(): void {
    if (!this.canSave) { this.form.markAllAsTouched(); return; }
    const c = this.changes;
    const calls: { [k: string]: Observable<any> } = {};
    if (c.name !== undefined) calls['name'] = this.profileService.setName(c.name);
    if (c.phone !== undefined) calls['phone'] = this.profileService.setPhone(c.phone);
    if (c.gender) calls['gender'] = this.profileService.setGender(c.gender);
    if (c.foodPreference) calls['food'] = this.profileService.setFoodPreference(c.foodPreference);
    this.saving = true;
    this.error = '';
    forkJoin(calls).subscribe({
      next: (r: any) => {
        this.saving = false;
        const stored: Partial<ProfileEditValues> = { ...c };
        if (r['name']) { stored.name = r['name'].name; this.authService.updateOwnName(r['name'].name); }
        if (r['phone']) stored.phone = r['phone'].phone;
        this.saved.emit(stored);
        this.notificationService.openSucessSnackBar('Profile saved');
        this.closed.emit();
      },
      error: err => {
        this.saving = false;
        this.error = err?.status === 0 ? 'No connection. Try again when you are back online.'
          : err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not save your profile';
      }
    });
  }

  close(): void {
    this.closed.emit();
  }

  private reset(): void {
    const v = this.values;
    this.form.reset({ name: v?.name || '', phone: v?.phone || '' });
    this.gender = v?.gender || null;
    this.food = v?.foodPreference || 'veg';
    this.saving = false;
    this.error = '';
  }
}
