import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

import { UserEmailsComponent } from './user-emails.component';
import { EmailService } from '../../../core/email.service';
import { EmailDialogsService } from '../email-dialogs.service';

describe('UserEmailsComponent', () => {
  let fixture: ComponentFixture<UserEmailsComponent>;
  let dialogs: jasmine.SpyObj<EmailDialogsService>;
  const el = () => fixture.nativeElement as HTMLElement;

  const setup = (config: any, inputs: Partial<UserEmailsComponent> = {}) => {
    dialogs = jasmine.createSpyObj('EmailDialogsService', ['openUserEmail']);
    dialogs.openUserEmail.and.returnValue(of(undefined));
    TestBed.configureTestingModule({
      declarations: [UserEmailsComponent],
      providers: [
        { provide: EmailService, useValue: { getConfig: () => of(config) } },
        { provide: EmailDialogsService, useValue: dialogs }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(UserEmailsComponent);
    Object.assign(fixture.componentInstance, { userId: 'u1', name: 'Mirel Voss', eventId: 'e7', ...inputs });
    fixture.detectChanges();
  };

  it('Volunteer TL: an applicant gets the confirmation text, without the report link', () => {
    setup({ canSendUsers: false, canSendApplicants: true }, { forApplicant: true });
    expect(el().querySelector('.ue-report')).toBeNull();
    (el().querySelector('.pill-btn') as HTMLButtonElement).click();
    expect(dialogs.openUserEmail).toHaveBeenCalledWith([{ _id: 'u1', name: 'Mirel Voss' }],
      { eventId: 'e7', forApplicant: true, startWith: 'volunteer-confirmed' });
  });

  it('shows nothing to people who may not email this person', () => {
    setup({ canSendUsers: false, canSendApplicants: true });
    expect(el().textContent!.trim()).toBe('');
  });

  it('a deactivated user has history only', () => {
    setup({ canSendUsers: true, canSendApplicants: true, canViewReport: true }, { canEmail: false });
    expect(el().querySelector('.pill-btn')).toBeNull();
    expect(el().querySelector('app-email-history')).not.toBeNull();
    expect(el().querySelector('.ue-report')).not.toBeNull();
  });
});
