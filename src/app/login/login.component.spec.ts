import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Subject } from 'rxjs';

import { LoginComponent } from './login.component';
import { AuthService } from '../core/auth.service';
import { NotificationService } from '../core/notification.service';

describe('LoginComponent, choose a new password', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let auth: any;
  const res = { user: { _id: 'u1', name: 'Test', email: 'a@b.com', role: 'VOL' }, mustChangePassword: true };
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    auth = {
      loginErrorMessageEmitter: new Subject<string>(), newPasswordNeeded: new Subject<any>(),
      logIn: jasmine.createSpy('logIn'), completeLogin: jasmine.createSpy('completeLogin'), endSession: jasmine.createSpy('endSession')
    };
    await TestBed.configureTestingModule({
      declarations: [LoginComponent],
      imports: [FormsModule, HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openErrorSnackBar', 'openSucessSnackBar']) },
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.username = 'a@b.com';
    component.password = 'Abcd-Efg2-Hijk';
    auth.newPasswordNeeded.next(res);
    fixture.detectChanges();
  });

  it('replaces the sign-in form with the new password form', () => {
    expect(el().querySelector('app-new-password')).toBeTruthy();
    expect(el().querySelector('.btn-login')).toBeNull();
  });

  it('signs in once the password is changed and forgets the typed one', () => {
    component.onPasswordChanged();
    expect(auth.completeLogin).toHaveBeenCalledOnceWith(res, 'Password changed. You are signed in.');
    expect(component.password).toBe('');
  });

  it('Back to sign in ends the session and shows the form again', () => {
    component.backToSignIn();
    fixture.detectChanges();
    expect(auth.endSession).toHaveBeenCalled();
    expect(component.password).toBe('');
    expect(el().querySelector('.btn-login')).toBeTruthy();
  });
});
