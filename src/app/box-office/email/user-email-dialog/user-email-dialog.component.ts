import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { Observable } from 'rxjs';

import { EmailBatch, EmailConfig, EmailPreview, EmailTemplate, UserEmailContent } from '../../../models/email.model';
import { EmailService } from '../../../core/email.service';
import { NotificationService } from '../../../core/notification.service';
import { ConfirmationService } from '../../../shared/confirm-dialog/confirmation.service';
import { EmailComposeBase } from '../email-compose.base';

export interface EmailPerson {
  _id: string;
  name: string;
}

export interface UserEmailOptions {
  /** The event {event} stands for. */
  eventId?: string;
  /** About their volunteer application (the Volunteer TL may send and see only these). */
  forApplicant?: boolean;
  /** Template to start with (its id). */
  startWith?: string;
}

export interface UserEmailDialogData extends UserEmailOptions {
  people: EmailPerson[];
  config: EmailConfig;
}

const DEFAULT_PLACEHOLDERS = ['name', 'first_name', 'last_name', 'event'];
const NAME_MAX = 60;

/**
 * Write and send an email to BiG users (ui 1.101.0): Admin › Users, and people
 * selected from Applicants. Starts from a blank page, a ready-made text or a
 * saved template; DEV/DIR/ADMIN can save what they wrote as a template.
 * Closes with the started batch.
 */
@Component({
  selector: 'app-user-email-dialog',
  templateUrl: './user-email-dialog.component.html',
  styleUrls: ['../email-dialog.css', '../custom-email-dialog/custom-email-dialog.component.css', './user-email-dialog.component.css']
})
export class UserEmailDialogComponent extends EmailComposeBase implements OnInit {

  readonly placeholders: string[];
  readonly nameMax = NAME_MAX;

  /** Stored list (rebuilt only when it changes), never a getter. */
  templates: EmailTemplate[] = [];
  /** '' = blank. */
  templateId = '';
  /** The text as it was picked or last saved: tells whether anything would be lost. */
  private picked = { subject: '', bodyHtml: '' };

  naming = false;
  templateName = '';
  templateBusy = false;
  templateError = '';

  constructor(
    public dialogRef: MatDialogRef<UserEmailDialogComponent, EmailBatch>,
    @Inject(MAT_DIALOG_DATA) public data: UserEmailDialogData,
    private emailService: EmailService,
    private confirmation: ConfirmationService,
    notificationService: NotificationService,
    sanitizer: DomSanitizer
  ) {
    super(data.config, notificationService, sanitizer);
    this.placeholders = data.config.userPlaceholders?.length ? data.config.userPlaceholders : DEFAULT_PLACEHOLDERS;
  }

  ngOnInit() {
    this.emailService.getTemplates().subscribe({
      next: list => {
        this.templates = list;
        const start = list.find(t => t._id === this.data.startWith);
        if (start && !this.changed) this.use(start);
      },
      error: () => this.templateError = 'Could not load the templates. You can still write the email.'
    });
  }

  get recipientCount(): number {
    return this.data.people.length;
  }

  get toLine(): string {
    const p = this.data.people;
    return p.length === 1 ? p[0].name : `${p.length} people`;
  }

  // ── Templates ─────────────────────────────────────────

  get canManageTemplates(): boolean {
    return !!this.data.config.canSendUsers;
  }

  /** The picked template when it is a saved one (ready-made ones can't be changed). */
  get saved(): EmailTemplate | undefined {
    return this.templates.find(t => t._id === this.templateId && !t.builtIn);
  }

  get changed(): boolean {
    return this.subject !== this.picked.subject || this.bodyHtml !== this.picked.bodyHtml;
  }

  pickTemplate(id: string) {
    const before = this.templateId;
    if (id === before) return;
    this.templateId = id;
    const apply = () => this.use(this.templates.find(t => t._id === id));
    if (!this.changed || (!this.subject.trim() && !this.hasMessage)) { apply(); return; }
    this.confirmation.confirm({
      title: 'Replace your text?', message: 'The subject and message you wrote will be replaced.', confirmText: 'Replace'
    }).subscribe(ok => { if (ok) apply(); else this.templateId = before; });
  }

  private use(t: EmailTemplate | undefined) {
    this.templateId = t?._id || '';
    this.subject = t?.subject || '';
    this.bodyHtml = t?.bodyHtml || '';
    this.picked = { subject: this.subject, bodyHtml: this.bodyHtml };
    this.naming = false;
    this.templateError = '';
  }

  startNaming() {
    this.naming = true;
    this.templateName = '';
    this.templateError = '';
  }

  get nameValid(): boolean {
    return this.templateName.trim().length >= 2;
  }

  saveAsNew() {
    if (this.nameValid) this.save(this.templateName.trim());
  }

  saveChanges() {
    const t = this.saved;
    if (t && this.changed) this.save(t.name, t._id);
  }

  private save(name: string, id?: string) {
    if (!this.contentValid || this.templateBusy) return;
    this.templateBusy = true;
    this.templateError = '';
    const content = { subject: this.subject.trim(), bodyHtml: this.bodyHtml };
    this.emailService.saveTemplate({ name, ...content }, id).subscribe({
      next: t => {
        this.templateBusy = false;
        this.naming = false;
        this.templates = [...this.templates.filter(x => x._id !== t._id), t]
          .sort((a, b) => Number(b.builtIn) - Number(a.builtIn) || (a.builtIn ? 0 : a.name.localeCompare(b.name)));
        this.templateId = t._id;
        this.picked = { subject: this.subject, bodyHtml: this.bodyHtml };
        this.notificationService.openSucessSnackBar(`Template saved: ${t.name}`);
      },
      error: err => {
        this.templateBusy = false;
        this.templateError = err?.error?.message || 'Could not save the template';
      }
    });
  }

  deleteSaved() {
    const t = this.saved;
    if (!t || this.templateBusy) return;
    this.confirmation.confirm({
      title: 'Delete template', message: `Delete "${t.name}" for everyone? Emails already sent stay in the report.`, confirmText: 'Delete', danger: true
    }).subscribe(ok => {
      if (!ok) return;
      this.templateBusy = true;
      this.emailService.deleteTemplate(t._id).subscribe({
        next: () => {
          this.templateBusy = false;
          this.templates = this.templates.filter(x => x._id !== t._id);
          this.templateId = '';   // what is written stays
          this.notificationService.openSucessSnackBar(`Template deleted: ${t.name}`);
        },
        error: err => {
          this.templateBusy = false;
          this.templateError = err?.error?.message || 'Could not delete the template';
        }
      });
    });
  }

  trackTemplate = (_: number, t: EmailTemplate) => t._id;

  // ── Server calls ──────────────────────────────────────

  private content(): UserEmailContent {
    return { subject: this.subject.trim(), bodyHtml: this.bodyHtml, eventId: this.data.eventId || undefined };
  }

  protected previewCall(): Observable<EmailPreview> | null {
    return this.emailService.previewUser(this.data.people[0]._id, this.content());
  }

  protected testCall(): Observable<{ to: string }> | null {
    return this.emailService.sendUserTest(this.data.people[0]._id, this.content());
  }

  protected sendCall(tester?: string): Observable<EmailBatch> {
    return this.emailService.sendUserEmails(this.data.people.map(p => p._id), this.content(), !!this.data.forApplicant, tester);
  }

  protected close(batch?: EmailBatch) {
    this.dialogRef.close(batch);
  }
}
