import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';

import { NewPasswordComponent } from './new-password.component';
import { ProfileService } from '../../profile/profile.service';

describe('NewPasswordComponent', () => {
  let component: NewPasswordComponent;
  let fixture: ComponentFixture<NewPasswordComponent>;
  let profileSpy: jasmine.SpyObj<ProfileService>;
  const fill = (next: string, confirm = next) => { component.form.setValue({ next, confirm }); fixture.detectChanges(); };

  beforeEach(async () => {
    profileSpy = jasmine.createSpyObj('ProfileService', ['changePassword']);
    await TestBed.configureTestingModule({
      declarations: [NewPasswordComponent],
      imports: [ReactiveFormsModule],
      providers: [{ provide: ProfileService, useValue: profileSpy }],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(NewPasswordComponent);
    component = fixture.componentInstance;
    component.current = 'Abcd-Efg2-Hijk';
    fixture.detectChanges();
  });

  it('sends the password they signed in with and the new one', () => {
    profileSpy.changePassword.and.returnValue(of({ message: 'Password changed' }));
    const done = jasmine.createSpy('changed');
    component.changed.subscribe(done);
    fill('Better#456');
    component.save();
    expect(profileSpy.changePassword).toHaveBeenCalledOnceWith('Abcd-Efg2-Hijk', 'Better#456');
    expect(done).toHaveBeenCalled();
  });

  it('does not save a weak, repeated or mismatched password', () => {
    fill('short');
    expect(component.canSave).toBeFalse();
    fill('Abcd-Efg2-Hijk');
    expect(component.canSave).toBeFalse();
    fill('Better#456', 'Better#457');
    expect(component.canSave).toBeFalse();
    component.save();
    expect(profileSpy.changePassword).not.toHaveBeenCalled();
  });

  it('says to sign in again when the session has ended', () => {
    profileSpy.changePassword.and.returnValue(throwError(() => ({ status: 401, error: 'Error: Please Login' })));
    fill('Better#456');
    component.save();
    expect(component.serverError).toContain('sign in again');
    expect(component.saving).toBeFalse();
  });
});
