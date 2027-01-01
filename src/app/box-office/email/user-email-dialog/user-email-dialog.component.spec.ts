import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { UserEmailDialogComponent, UserEmailDialogData } from './user-email-dialog.component';
import { EmailService } from '../../../core/email.service';
import { NotificationService } from '../../../core/notification.service';
import { ConfirmationService } from '../../../shared/confirm-dialog/confirmation.service';
import { AppSelectComponent } from '../../../shared/app-select/app-select.component';
import { AppOptionComponent } from '../../../shared/app-select/app-option.component';
import { RichTextEditorComponent } from '../../../shared/rich-text-editor/rich-text-editor.component';
import { EmailTemplate } from '../../../models/email.model';

const READY: EmailTemplate = { _id: 'volunteer-confirmed', name: 'Volunteer confirmed', subject: "You're in!", bodyHtml: '<p>Hi {first_name}</p>', builtIn: true };
const SAVED: EmailTemplate = { _id: 't1', name: 'Shift reminder', subject: 'Your shift', bodyHtml: '<p>See you</p>', builtIn: false };

describe('UserEmailDialogComponent', () => {
  let fixture: ComponentFixture<UserEmailDialogComponent>;
  let c: UserEmailDialogComponent;
  let email: jasmine.SpyObj<EmailService>;
  let confirm: jasmine.SpyObj<ConfirmationService>;
  let ref: jasmine.SpyObj<MatDialogRef<UserEmailDialogComponent>>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent || '';

  const setup = async (data: Partial<UserEmailDialogData> = {}, config: any = {}) => {
    email = jasmine.createSpyObj('EmailService', ['getTemplates', 'saveTemplate', 'deleteTemplate', 'previewUser', 'sendUserTest', 'sendUserEmails']);
    email.getTemplates.and.returnValue(of([READY, SAVED]));
    email.sendUserEmails.and.returnValue(of({ id: 'b1' } as any));
    email.previewUser.and.returnValue(of({ to: 'mirel@example.com', subject: 'x', html: '<p>x</p>' }));
    email.deleteTemplate.and.returnValue(of({}));
    confirm = jasmine.createSpyObj('ConfirmationService', ['confirm']);
    confirm.confirm.and.returnValue(of(true));
    ref = jasmine.createSpyObj('MatDialogRef', ['close']);
    await TestBed.configureTestingModule({
      declarations: [UserEmailDialogComponent, AppSelectComponent, AppOptionComponent, RichTextEditorComponent],
      imports: [FormsModule],
      providers: [
        {
          provide: MAT_DIALOG_DATA, useValue: {
            people: [{ _id: 'u1', name: 'Mirel Voss' }, { _id: 'u2', name: 'Silas Wren' }], eventId: 'e7',
            config: { canSend: true, canSendUsers: true, canSendApplicants: true, safeMode: false, dailyCap: 300, remainingToday: 300, ...config }, ...data
          }
        },
        { provide: MatDialogRef, useValue: ref },
        { provide: EmailService, useValue: email },
        { provide: ConfirmationService, useValue: confirm },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['openSucessSnackBar', 'openErrorSnackBar']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();
    fixture = TestBed.createComponent(UserEmailDialogComponent);
    c = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('starts blank, sends to everyone picked and closes with the batch', async () => {
    await setup();
    expect(c.canSend).toBeFalse();
    c.subject = ' Hello ';
    c.bodyHtml = '<p>Hi {first_name}</p>';
    c.send();
    expect(email.sendUserEmails).toHaveBeenCalledWith(['u1', 'u2'], { subject: 'Hello', bodyHtml: '<p>Hi {first_name}</p>', eventId: 'e7' }, false, undefined);
    expect(ref.close).toHaveBeenCalledWith({ id: 'b1' } as any);
  });

  it('opens with the confirmation text for an applicant, and never sends by itself', async () => {
    await setup({ people: [{ _id: 'u1', name: 'Mirel Voss' }], forApplicant: true, startWith: 'volunteer-confirmed' });
    expect(c.subject).toBe(READY.subject);
    expect(text()).toContain('Send to Mirel Voss');
    expect(email.sendUserEmails).not.toHaveBeenCalled();
    c.send();
    expect(email.sendUserEmails.calls.mostRecent().args[2]).toBeTrue();
  });

  it('asks before a template replaces what was written', async () => {
    await setup();
    c.pickTemplate('t1');
    expect(confirm.confirm).not.toHaveBeenCalled();
    c.subject = 'My own words';
    confirm.confirm.and.returnValue(of(false));
    c.pickTemplate('volunteer-confirmed');
    expect(c.subject).toBe('My own words');
    expect(c.templateId).toBe('t1');
    confirm.confirm.and.returnValue(of(true));
    c.pickTemplate('volunteer-confirmed');
    expect(c.subject).toBe(READY.subject);
  });

  it('saves a new template, changes a saved one, and deletes it keeping the text', async () => {
    await setup();
    c.subject = 'Gate times';
    c.bodyHtml = '<p>At 4</p>';
    c.startNaming();
    c.templateName = ' Gates ';
    email.saveTemplate.and.returnValue(of({ _id: 't2', name: 'Gates', subject: 'Gate times', bodyHtml: '<p>At 4</p>', builtIn: false }));
    c.saveAsNew();
    expect(email.saveTemplate).toHaveBeenCalledWith({ name: 'Gates', subject: 'Gate times', bodyHtml: '<p>At 4</p>' }, undefined);
    expect(c.templates.map(t => t.name)).toEqual(['Volunteer confirmed', 'Gates', 'Shift reminder']);
    expect(c.templateId).toBe('t2');
    expect(c.changed).toBeFalse();

    c.subject = 'New gate times';
    c.saveChanges();
    expect(email.saveTemplate.calls.mostRecent().args[1]).toBe('t2');

    c.deleteSaved();
    expect(email.deleteTemplate).toHaveBeenCalledWith('t2');
    expect(c.templates.length).toBe(2);
    expect(c.subject).toBe('New gate times');
  });

  it('shows why a template could not be saved', async () => {
    await setup();
    c.subject = 'S'; c.bodyHtml = '<p>x</p>'; c.templateName = 'Gates';
    email.saveTemplate.and.returnValue(throwError(() => ({ error: { message: 'A template with this name already exists' } })));
    c.saveAsNew();
    fixture.detectChanges();
    expect(text()).toContain('already exists');
  });

  it('ready-made templates cannot be changed; the Volunteer TL gets no template buttons', async () => {
    await setup();
    c.pickTemplate('volunteer-confirmed');
    c.subject = 'Changed';
    expect(c.saved).toBeUndefined();
    TestBed.resetTestingModule();
    await setup({}, { canSendUsers: false });
    expect(text()).not.toContain('Save as template');
  });

  it('warns and blocks when over today\'s limit', async () => {
    await setup({}, { remainingToday: 1 });
    c.subject = 'S'; c.bodyHtml = '<p>x</p>';
    fixture.detectChanges();
    expect(c.canSend).toBeFalse();
    expect(text()).toContain('select fewer people');
  });
});
