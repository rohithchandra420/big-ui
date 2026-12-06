import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, SimpleChange } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { ChangePasswordComponent, PASSWORD_RULES } from './change-password.component';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../core/notification.service';
import { SlidePanelComponent } from '../../shared/slide-panel/slide-panel.component';
import { FieldErrorComponent } from '../../shared/field-error/field-error.component';

describe('ChangePasswordComponent', () => {
  let component: ChangePasswordComponent;
  let fixture: ComponentFixture<ChangePasswordComponent>;
  let profileSpy: jasmine.SpyObj<ProfileService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;

  const el = () => fixture.nativeElement as HTMLElement;
  const fill = (current: string, next: string, confirm = next) => {
    component.form.setValue({ current, next, confirm });
    fixture.detectChanges();
  };
  const openPanel = () => {
    component.open = true;
    component.ngOnChanges({ open: new SimpleChange(false, true, false) });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    profileSpy = jasmine.createSpyObj('ProfileService', ['changePassword']);
    notificationSpy = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);
    await TestBed.configureTestingModule({
      declarations: [ChangePasswordComponent, SlidePanelComponent, FieldErrorComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: ProfileService, useValue: profileSpy },
        { provide: NotificationService, useValue: notificationSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(ChangePasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows nothing while closed', () => {
    expect(el().querySelector('.cp-form')).toBeNull();
  });

  it('ticks each rule as the new password meets it', () => {
    openPanel();
    fill('Old@1234', 'abc');
    expect(el().querySelectorAll('.cp-rules li').length).toBe(PASSWORD_RULES.length);
    expect(el().querySelectorAll('.cp-rules li.met').length).toBe(1);   // lower case only
    fill('Old@1234', 'Better#456');
    expect(el().querySelectorAll('.cp-rules li.met').length).toBe(PASSWORD_RULES.length);
  });

  it('cannot save a weak password, a mismatch, the same password, or one with an edge space', () => {
    openPanel();
    fill('Old@1234', 'weakpass');
    expect(component.canSave).toBeFalse();
    fill('Old@1234', 'Better#456', 'Better#457');
    expect(component.canSave).toBeFalse();
    expect(component.form.hasError('mismatch')).toBeTrue();
    fill('Old@1234', 'Old@1234');
    expect(component.canSave).toBeFalse();
    expect(component.sameAsCurrent).toBeTrue();
    fill('Old@1234', ' Better#456');
    expect(component.form.controls.next.hasError('edgeSpace')).toBeTrue();
    expect(component.canSave).toBeFalse();
    const submit = el().querySelector('.cp-actions .btn-cta') as HTMLButtonElement;
    expect(submit.disabled).toBeTrue();
  });

  it('saves a good password, says so and closes', () => {
    profileSpy.changePassword.and.returnValue(of({ message: 'Password changed' }));
    const closed = jasmine.createSpy('closed');
    component.closed.subscribe(closed);
    openPanel();
    fill('Old@1234', 'Better#456');
    expect(component.canSave).toBeTrue();
    component.save();
    expect(profileSpy.changePassword).toHaveBeenCalledWith('Old@1234', 'Better#456');
    expect(notificationSpy.openSucessSnackBar).toHaveBeenCalledWith('Password changed. Your other devices were signed out.');
    expect(closed).toHaveBeenCalled();
    expect(component.form.getRawValue()).toEqual({ current: '', next: '', confirm: '' });
  });

  it('shows a wrong current password under that field, and clears it on typing', () => {
    profileSpy.changePassword.and.returnValue(throwError(() =>
      new HttpErrorResponse({ status: 400, error: { message: 'Current password is wrong' } })));
    openPanel();
    fill('Wrong@1234', 'Better#456');
    component.save();
    fixture.detectChanges();
    expect(component.currentWrong).toBeTrue();
    expect(el().textContent).toContain('Current password is wrong');
    expect(el().querySelector('.cp-server')).toBeNull();
    component.form.controls.current.setValue('Old@1234');
    expect(component.currentWrong).toBeFalse();
  });

  it('shows other refusals (too many tries) in the panel', () => {
    profileSpy.changePassword.and.returnValue(throwError(() =>
      new HttpErrorResponse({ status: 429, error: { message: 'Too many wrong tries, please try again after 15 minutes.' } })));
    openPanel();
    fill('Old@1234', 'Better#456');
    component.save();
    fixture.detectChanges();
    expect(el().querySelector('.cp-server')?.textContent).toContain('Too many wrong tries');
  });

  it('starts empty each time it opens', () => {
    openPanel();
    fill('Old@1234', 'Better#456');
    component.show = true;
    openPanel();
    expect(component.form.getRawValue()).toEqual({ current: '', next: '', confirm: '' });
    expect(component.show).toBeFalse();
  });
});
