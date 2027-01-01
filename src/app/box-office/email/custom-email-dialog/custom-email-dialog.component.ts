import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { Observable } from 'rxjs';

import { Ticket } from '../../../models/ticket.model';
import { CustomEmailContent, EmailBatch, EmailConfig, EmailPreview } from '../../../models/email.model';
import { EmailService } from '../../../core/email.service';
import { NotificationService } from '../../../core/notification.service';
import { EmailComposeBase } from '../email-compose.base';
import { isValidEmail } from '../email-tester';

export interface CustomEmailDialogData {
  tickets: Ticket[];
  config: EmailConfig;
}

const DEFAULT_PLACEHOLDERS = ['name', 'first_name', 'last_name', 'order_id', 'event'];

/**
 * Write and send a custom email to the selected bookings (Email epic).
 * Banner and footer are added by the server; {placeholders} are filled per
 * recipient; optionally the booking's ticket details + QR are appended.
 * Doesn't touch the Ticket Email status. Closes with the started batch.
 */
@Component({
  selector: 'app-custom-email-dialog',
  templateUrl: './custom-email-dialog.component.html',
  styleUrls: ['../email-dialog.css', './custom-email-dialog.component.css']
})
export class CustomEmailDialogComponent extends EmailComposeBase {

  includeTicket = false;

  readonly recipients: Ticket[];
  readonly noEmail: Ticket[];
  readonly placeholders: string[];

  constructor(
    public dialogRef: MatDialogRef<CustomEmailDialogComponent, EmailBatch>,
    @Inject(MAT_DIALOG_DATA) public data: CustomEmailDialogData,
    private emailService: EmailService,
    notificationService: NotificationService,
    sanitizer: DomSanitizer
  ) {
    super(data.config, notificationService, sanitizer);
    this.recipients = data.tickets.filter(t => isValidEmail(t.email));
    this.noEmail = data.tickets.filter(t => !isValidEmail(t.email));
    this.placeholders = data.config.placeholders?.length ? data.config.placeholders : DEFAULT_PLACEHOLDERS;
  }

  get recipientCount(): number {
    return this.recipients.length;
  }

  get sampleTicket(): Ticket | undefined {
    return this.recipients[0] || this.data.tickets[0];
  }

  private content(): CustomEmailContent {
    return { subject: this.subject.trim(), bodyHtml: this.bodyHtml, includeTicket: this.includeTicket };
  }

  protected previewCall(): Observable<EmailPreview> | null {
    const id = this.sampleTicket?._id;
    return id ? this.emailService.preview('custom', id, this.content()) : null;
  }

  protected testCall(): Observable<{ to: string }> | null {
    const id = this.sampleTicket?._id;
    return id ? this.emailService.sendTest('custom', id, this.content()) : null;
  }

  protected sendCall(tester?: string): Observable<EmailBatch> {
    const ids = this.data.tickets.map(t => t._id!).filter(Boolean);
    return this.emailService.sendCustomEmails(ids, this.content(), tester);
  }

  protected close(batch?: EmailBatch) {
    this.dialogRef.close(batch);
  }
}
