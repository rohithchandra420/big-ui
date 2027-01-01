import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';

import { AdminService } from '../../admin.service';
import { NotificationService } from '../../../core/notification.service';
import { AuthService } from '../../../core/auth.service';
import { Observable, Subscription, from } from 'rxjs';
import { VolunteersService } from '../../../volunteers/volunteers.service';
import { ACCESS_KEYS, AccessKey, AccessKeyTier, grantTier } from '../../../core/access-keys';
import { PHONE_PATTERN } from '../../../core/phone';
import { joinIso, localDateTime } from '../../../core/join-time';

/** B-034 / B-040: same limits as the server (User.NAME_MIN / NAME_MAX). */
export const NAME_MIN = 2;
export const NAME_MAX = 60;
/** The server needs a dot in the domain part; Angular's email check does not. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Same rule as the server: 8+ characters with upper and lower case, a number and a symbol. */
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const notBlank = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.length && !c.value.trim() ? { whitespace: true } : null;
/** Name length counted without the spaces at either end (the server trims). */
const nameLength = (c: AbstractControl): ValidationErrors | null => {
  const n = typeof c.value === 'string' ? c.value.trim().length : 0;
  if (!n) return null;
  if (n < NAME_MIN) return { minlength: { requiredLength: NAME_MIN, actualLength: n } };
  if (n > NAME_MAX) return { maxlength: { requiredLength: NAME_MAX, actualLength: n } };
  return null;
};

export type PermLevel = 'none' | 'read' | 'write' | 'manage';
export type UserFormMode = 'create' | 'edit';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password');
  const confirm = group.get('confirmPassword');
  if (!password || !confirm || password.disabled) return null;
  return password.value && confirm.value && password.value !== confirm.value
    ? { passwordMismatch: true }
    : null;
};

/**
 * Create/Edit user form, shown inside the Users page's side panel. Same
 * fields and rules the page's old inline form had — DEV/DIR/ADMIN can set
 * everything; a TL (edit only) can only change their own department's
 * permission chip, with role/home department/date of joining locked.
 */
@Component({
  selector: 'app-user-form',
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.css']
})
export class UserFormComponent implements OnInit, OnChanges, OnDestroy {

  @Input() mode: UserFormMode = 'create';
  /** The user being edited (edit mode only). */
  @Input() user: any = null;
  @Input() roles: { _id: string; name: string }[] = [];
  /** DEV/DIR/ADMIN: every department. TL: only their own. */
  @Input() departments: { _id: string; name: string; key?: string }[] = [];
  @Input() isTopLevel = false;
  /** Staff list: a new user is also put on this event (the one picked in the sidebar). */
  @Input() eventId = '';
  /**
   * Volunteers page (1.60.0): the form adds a volunteer through the Volunteers
   * routes. The role is fixed to Volunteer, there are no access chips (the new
   * user gets Read on the home department's key only) and the parent leaves
   * Medical out of `departments`. Create only. The server enforces all of it.
   */
  @Input() volunteersMode = false;
  /** The home department picked when the form opens (Volunteers page: the Unassigned pool). */
  @Input() defaultDepartment = '';

  /** Emits the created/updated user as returned by the backend. */
  @Output() saved = new EventEmitter<any>();
  @Output() cancelled = new EventEmitter<void>();

  readonly genders = ['Male', 'Female', 'Prefer not to say'];
  /**
   * Built-in access keys (2026-11-14): one row per key that gives something
   * (core/access-keys.ts) — always shown, even before any department uses the
   * key — with only the tiers that key really has. `names` = the departments
   * carrying the key (the tooltip). A TL sees only their own department's key.
   * Stored list (stable identities for *ngFor).
   */
  accessKeys: (AccessKey & { names: string })[] = [];
  keySelections: { [key: string]: PermLevel } = {};
  saving = false;

  form = new FormGroup({
    userName: new FormControl<string | null>(null, [Validators.required, notBlank, nameLength]),
    email: new FormControl<string | null>(null, [Validators.required, Validators.email, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(254)]),
    password: new FormControl<string | null>(null, [Validators.required, Validators.pattern(STRONG_PASSWORD), Validators.maxLength(128)]),
    confirmPassword: new FormControl<string | null>(null, Validators.required),
    role: new FormControl<string>('', Validators.required),
    homeDepartment: new FormControl<string>('', Validators.required),
    // Joining Time: Expected Join Time, one field ('YYYY-MM-DDTHH:mm', local; a day alone = 11:00).
    dateOfJoining: new FormControl<string | null>(null, Validators.required),
    // Hospitality: what the kitchen counts them as (missing = Veg on the server).
    foodPreference: new FormControl<'veg' | 'non-veg'>('veg', { nonNullable: true }),
    // Hospitality H6: needed before giving them a bed (optional here).
    gender: new FormControl<string>('', { nonNullable: true }),
    // Contact number (optional): 7 to 15 digits, spaces and a leading + allowed.
    phone: new FormControl<string>('', { nonNullable: true, validators: Validators.pattern(PHONE_PATTERN) })
  }, { validators: passwordsMatch });

  constructor(
    private adminService: AdminService,
    private notificationService: NotificationService,
    private authService: AuthService,
    private volunteersService: VolunteersService
  ) { }

  get isEdit(): boolean {
    return this.mode === 'edit';
  }

  /** A TL doesn't get the roles list (no /admin/roles access) — fall back to
   *  the edited user's own role so the locked dropdown still shows it.
   *  Bug fix (v1.14.1): the fallback is cached, not rebuilt on every read — a
   *  fresh array/object each change-detection pass made *ngFor re-create the
   *  <app-option> every pass, the same freeze as the Users page filters. */
  get roleOptions(): { _id: string; name: string }[] {
    if (this.volunteersMode) return this.volunteerRoleOptions;   // stored list, never rebuilt
    if (this.roles.length) return this.roles;
    const own = this.user?.role?.name || this.user?.role || '';
    if (own !== this.fallbackRoleName) {
      this.fallbackRoleName = own;
      this.fallbackRoleOptions = own ? [{ _id: '', name: own }] : [];
    }
    return this.fallbackRoleOptions;
  }
  private fallbackRoleName = '';
  private fallbackRoleOptions: { _id: string; name: string }[] = [];
  private readonly volunteerRoleOptions: { _id: string; name: string }[] = [{ _id: '', name: 'VOL' }];

  trackDept(_: number, d: { _id: string }): string {
    return d._id;
  }

  trackRole(_: number, r: { name: string }): string {
    return r.name;
  }

  trackKey(_: number, k: { key: string }): string {
    return k.key;
  }

  trackTier(_: number, t: AccessKeyTier): string {
    return t.tier;
  }

  /** What the picked tier of this key gives (the line under the chips). */
  givesOf(k: AccessKey): string {
    return k.tiers.find(t => t.tier === this.keySelections[k.key])?.gives || '';
  }

  /** The department list can arrive after the form opens: rebuild the rows, keeping picks. */
  ngOnChanges(changes: SimpleChanges) {
    if (changes['departments'] && !changes['departments'].firstChange) {
      const kept = { ...this.keySelections };
      this.buildAccessKeys();
      Object.keys(kept).forEach(k => { if (k in this.keySelections) this.keySelections[k] = kept[k]; });
      if (this.isEdit && this.user) this.populateFromUser();
      // Create: the department may have been picked before its list arrived.
      else if (!this.defaultedKey) this.defaultHomeRead(this.form.controls.homeDepartment.value);
    }
  }

  /** One row per built-in key that has tiers, with the names of the departments carrying it. */
  private buildAccessKeys() {
    const byKey = new Map<string, string[]>();
    this.departments.forEach(d => {
      const key = this.authService.deptKeyOf(d);
      if (!key) return;
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key)!.push(d.name);
    });
    this.accessKeys = ACCESS_KEYS
      .filter(k => k.tiers.length > 0)
      // A TL only gets their own department(s) in `departments`, so only that key.
      .filter(k => this.isTopLevel || byKey.has(k.key))
      .map(k => ({ ...k, names: (byKey.get(k.key) || []).sort((a, b) => a.localeCompare(b)).join(', ') }));
    this.keySelections = {};
    this.accessKeys.forEach(k => { this.keySelections[k.key] = 'none'; });
  }

  /** The key whose Read was picked by default for the current home department (see defaultHomeRead). */
  private defaultedKey = '';
  private homeSub?: Subscription;

  /**
   * Picking a home department picks Read on that department's key by default
   * (user, 2026-11-14) — the rest is extra access. Only when the key has a Read
   * tier and nothing is picked on it yet. Changing the department takes that
   * default back off the old key, unless it was raised or was there before.
   */
  private defaultHomeRead(deptId: string | null) {
    if (this.defaultedKey && this.keySelections[this.defaultedKey] === 'read') this.keySelections[this.defaultedKey] = 'none';
    this.defaultedKey = '';
    const dept = this.departments.find(d => d._id === deptId);
    const row = dept && this.accessKeys.find(k => k.key === this.authService.deptKeyOf(dept));
    // Not for a key where membership gives nothing (Volunteers — the Unassigned pool).
    if (!row || row.noHomeRead || !row.tiers.some(t => t.tier === 'read') || this.keySelections[row.key] !== 'none') return;
    this.keySelections[row.key] = 'read';
    this.defaultedKey = row.key;
  }

  ngOnDestroy() {
    this.homeSub?.unsubscribe();
  }

  ngOnInit() {
    this.buildAccessKeys();
    this.homeSub = this.form.controls.homeDepartment.valueChanges.subscribe(id => this.defaultHomeRead(id));

    if (this.isEdit) {
      this.form.controls.password.disable();
      this.form.controls.confirmPassword.disable();
      this.populateFromUser();
    }

    if (this.volunteersMode) {
      // Always a Volunteer; the department and the date stay open to whoever may add.
      this.form.controls.role.setValue('VOL');
      this.form.controls.role.disable();
      if (this.defaultDepartment) this.form.controls.homeDepartment.setValue(this.defaultDepartment);
    } else if (!this.isTopLevel) {
      this.form.controls.role.disable();
      this.form.controls.homeDepartment.disable();
      this.form.controls.dateOfJoining.disable();
    }
  }

  private populateFromUser() {
    const u = this.user;
    const homeDept = u.departments?.[0]?.department;
    const homeDeptId = homeDept && typeof homeDept !== 'string' ? homeDept._id : homeDept;

    // Loading the user is not "picking" a department: no default Read on top of their saved grants.
    this.form.patchValue({
      userName: u.name,
      email: u.email,
      role: u.role?.name || u.role || '',
      homeDepartment: homeDeptId || '',
      dateOfJoining: u.dateOfJoining ? localDateTime(new Date(u.dateOfJoining)) : null,
      foodPreference: u.foodPreference === 'non-veg' ? 'non-veg' : 'veg',
      gender: u.gender || '',
      phone: u.phone || ''
    }, { emitEvent: false });

    // Only grants that do something (built-in key, a tier it uses) show as picked.
    (u.permissions || []).forEach((perm: string) => {
      const g = grantTier(perm);
      if (g && g.key in this.keySelections) this.keySelections[g.key] = g.tier;
    });
  }

  setKeyLevel(key: string, level: PermLevel) {
    // Clicking the active level clears the key
    this.keySelections[key] = this.keySelections[key] === level ? 'none' : level;
  }

  buildPermissions(): string[] {
    return Object.entries(this.keySelections)
      .filter(([, level]) => level !== 'none')
      .map(([key, level]) => `${key}:${level}`);
  }

  readonly NAME_MAX = NAME_MAX;
  /** B-080: our own show / hide button (Edge's built-in eye disappears after the first entry). */
  showPassword = false;
  /** B-041: pattern errors in plain words. */
  readonly emailMessages = { pattern: 'Enter a valid email address, like name@example.com' };
  readonly passwordMessages = { pattern: 'Use 8+ characters with upper and lower case, a number and a symbol' };
  readonly phoneMessages = { pattern: '7 to 15 digits. A leading + is allowed.' };

  /** B-041: Save stays clickable; an invalid form shows every field's message instead of doing nothing. */
  submit() {
    if (this.saving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isEdit ? this.update() : this.create();
  }

  private create() {
    const raw = this.form.getRawValue();
    const userDetails = {
      name: raw.userName,
      email: raw.email,
      password: raw.password,
      roleName: raw.role,
      departmentIds: raw.homeDepartment ? [raw.homeDepartment] : [],
      // Volunteers page: no grants are sent — the server gives Read on the home key only.
      ...(this.volunteersMode ? {} : { permissions: this.buildPermissions() }),
      dateOfJoining: this.joinTimeIso(raw.dateOfJoining),
      foodPreference: raw.foodPreference,
      ...(raw.gender ? { gender: raw.gender } : {}),
      ...(raw.phone.trim() ? { phone: raw.phone.trim() } : {}),
      ...(this.eventId ? { eventId: this.eventId } : {})
    };

    const call: Observable<any> = this.volunteersMode
      ? from(this.volunteersService.createUser(this.eventId, userDetails))
      : this.adminService.createUser(userDetails);

    this.saving = true;
    call.subscribe({
      next: res => {
        this.saving = false;
        this.notificationService.openSucessSnackBar('User ' + res.name + ' created successfully');
        this.saved.emit(res);
      },
      error: err => {
        this.saving = false;
        // The Volunteers routes say why (email taken, weak password…).
        this.notificationService.openErrorSnackBar((this.volunteersMode && err?.error?.msg) || 'Could not create user');
      }
    });
  }

  /** The picker's 'YYYY-MM-DDTHH:mm' (or a date alone = 11:00) as an ISO time for the server. */
  private joinTimeIso(v: string | null | undefined): string {
    return v ? joinIso(v.slice(0, 10), v.slice(11, 16)) : '';
  }

  private update() {
    const raw = this.form.getRawValue();
    const updateDetails: any = {
      _id: this.user._id,
      name: raw.userName,
      email: raw.email,
      roleName: raw.role,
      permissions: this.buildPermissions(),
      foodPreference: raw.foodPreference,
      ...(raw.gender ? { gender: raw.gender } : {}),
      phone: raw.phone.trim()   // empty clears it
    };

    if (this.isTopLevel) {
      updateDetails.departments = raw.homeDepartment ? [{ departmentId: raw.homeDepartment, access: ['read'] }] : [];
      updateDetails.dateOfJoining = this.joinTimeIso(raw.dateOfJoining) || undefined;
    }

    this.saving = true;
    this.adminService.updateUser(updateDetails).subscribe({
      next: res => {
        this.saving = false;
        this.notificationService.openSucessSnackBar('User updated successfully');
        this.saved.emit(res);
      },
      error: error => {
        this.saving = false;
        this.notificationService.openErrorSnackBar('Failed to update: ' + (error?.error?.message || error?.error?.msg || error?.error || 'unknown error'));
      }
    });
  }
}
