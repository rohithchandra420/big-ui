import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA, SimpleChange } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { ProfileEditComponent, ProfileEditValues } from './profile-edit.component';
import { ProfileService } from '../profile.service';
import { NotificationService } from '../../core/notification.service';
import { AuthService } from '../../core/auth.service';
import { SlidePanelComponent } from '../../shared/slide-panel/slide-panel.component';
import { FieldErrorComponent } from '../../shared/field-error/field-error.component';

describe('ProfileEditComponent', () => {
  let component: ProfileEditComponent;
  let fixture: ComponentFixture<ProfileEditComponent>;
  let profileSpy: jasmine.SpyObj<ProfileService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let authSpy: jasmine.SpyObj<AuthService>;

  const values: ProfileEditValues = { name: 'Tamsin Reed', phone: '+919000000001', gender: null, foodPreference: 'veg' };
  const el = () => fixture.nativeElement as HTMLElement;
  const openWith = (v: ProfileEditValues) => {
    component.values = v;
    component.open = true;
    component.ngOnChanges({ open: new SimpleChange(false, true, false) });
    fixture.detectChanges();
  };

  beforeEach(async () => {
    profileSpy = jasmine.createSpyObj('ProfileService', ['setName', 'setPhone', 'setGender', 'setFoodPreference']);
    notificationSpy = jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']);
    authSpy = jasmine.createSpyObj('AuthService', ['updateOwnName']);
    await TestBed.configureTestingModule({
      declarations: [ProfileEditComponent, SlidePanelComponent, FieldErrorComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: ProfileService, useValue: profileSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: AuthService, useValue: authSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileEditComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts from the saved profile; Save is off until something changes', () => {
    openWith(values);
    expect((el().querySelector('#pf-name') as HTMLInputElement).value).toBe('Tamsin Reed');
    expect(component.canSave).toBeFalse();
    expect(el().textContent).toContain('Your email, role and department are changed by an admin.');
  });

  it('saves only what changed, through the self routes, and updates the sidebar name', () => {
    profileSpy.setName.and.returnValue(of({ name: 'Tamsin R. Reed' }));
    profileSpy.setFoodPreference.and.returnValue(of({ foodPreference: 'non-veg' }));
    const saved = jasmine.createSpy('saved');
    const closed = jasmine.createSpy('closed');
    component.saved.subscribe(saved);
    component.closed.subscribe(closed);
    openWith(values);
    component.form.controls.name.setValue('  Tamsin R. Reed ');
    component.food = 'non-veg';
    expect(component.canSave).toBeTrue();
    component.save();
    expect(profileSpy.setName).toHaveBeenCalledWith('Tamsin R. Reed');
    expect(profileSpy.setFoodPreference).toHaveBeenCalledWith('non-veg');
    expect(profileSpy.setPhone).not.toHaveBeenCalled();
    expect(profileSpy.setGender).not.toHaveBeenCalled();
    expect(authSpy.updateOwnName).toHaveBeenCalledWith('Tamsin R. Reed');
    expect(saved).toHaveBeenCalledWith({ name: 'Tamsin R. Reed', foodPreference: 'non-veg' });
    expect(closed).toHaveBeenCalled();
  });

  it('can clear the phone and pick a gender', () => {
    profileSpy.setPhone.and.returnValue(of({ phone: '' }));
    profileSpy.setGender.and.returnValue(of({ gender: 'Female' }));
    openWith(values);
    component.form.controls.phone.setValue('');
    component.gender = 'Female';
    component.save();
    expect(profileSpy.setPhone).toHaveBeenCalledWith('');
    expect(profileSpy.setGender).toHaveBeenCalledWith('Female');
  });

  it('refuses a too-short name or a bad phone', () => {
    openWith(values);
    component.form.controls.name.setValue('A');
    expect(component.canSave).toBeFalse();
    component.form.controls.name.setValue('Tamsin Reed');
    component.form.controls.phone.setValue('12ab');
    expect(component.canSave).toBeFalse();
  });

  it('shows the server refusal in the panel and stays open', () => {
    profileSpy.setName.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: [{ msg: 'Name must be 2 to 60 characters' }] } })));
    const closed = jasmine.createSpy('closed');
    component.closed.subscribe(closed);
    openWith(values);
    component.form.controls.name.setValue('Someone Else');
    component.save();
    fixture.detectChanges();
    expect(el().querySelector('.pf-edit-err')?.textContent).toContain('Name must be 2 to 60 characters');
    expect(closed).not.toHaveBeenCalled();
  });
});
