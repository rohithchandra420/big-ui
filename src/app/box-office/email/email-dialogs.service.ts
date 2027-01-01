import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';

import { Ticket } from '../../models/ticket.model';
import { EmailBatch } from '../../models/email.model';
import { EmailService } from '../../core/email.service';
import { EmailBatchTrackerService } from '../../core/email-batch-tracker.service';
import { TicketEmailDialogComponent, TicketEmailDialogData } from './ticket-email-dialog/ticket-email-dialog.component';
import { CustomEmailDialogComponent, CustomEmailDialogData } from './custom-email-dialog/custom-email-dialog.component';
import { EmailPerson, UserEmailDialogComponent, UserEmailDialogData, UserEmailOptions } from './user-email-dialog/user-email-dialog.component';
import { CheckinEmailDialogComponent, CheckinEmailDialogData } from './checkin-email-dialog/checkin-email-dialog.component';

/**
 * One way to send emails from anywhere in Box Office (Email epic): reads a
 * fresh email config (who can send, test mode, today's allowance), opens the
 * right dialog, and hands the started batch to the app-wide progress tracker.
 * Emits the batch, or undefined if cancelled / not allowed.
 */
@Injectable({ providedIn: 'root' })
export class EmailDialogsService {

  constructor(
    private dialog: MatDialog,
    private emailService: EmailService,
    private tracker: EmailBatchTrackerService
  ) { }

  openTicketEmail(tickets: Ticket[]): Observable<EmailBatch | undefined> {
    return this.emailService.getConfig(true).pipe(
      switchMap(config => {
        if (!config.canSendTicket || !tickets.length) return of(undefined);
        return this.dialog.open<TicketEmailDialogComponent, TicketEmailDialogData, EmailBatch>(TicketEmailDialogComponent, {
          width: '560px', maxWidth: '95vw', autoFocus: false, data: { tickets, config }
        }).afterClosed();
      }),
      tap(batch => {
        if (batch) this.tracker.track(batch, this.label('ticket', batch, tickets));
      })
    );
  }

  openCustomEmail(tickets: Ticket[]): Observable<EmailBatch | undefined> {
    return this.emailService.getConfig(true).pipe(
      switchMap(config => {
        if (!config.canSendCustom || !tickets.length) return of(undefined);
        return this.dialog.open<CustomEmailDialogComponent, CustomEmailDialogData, EmailBatch>(CustomEmailDialogComponent, {
          width: '720px', maxWidth: '95vw', autoFocus: false, data: { tickets, config }
        }).afterClosed();
      }),
      tap(batch => {
        if (batch) this.tracker.track(batch, this.label('custom', batch, tickets));
      })
    );
  }

  /** Early Check-In (EC2): DEV/DIR/ADMIN or a Box Office TL only (the server checks again). */
  openCheckinEmail(tickets: Ticket[]): Observable<EmailBatch | undefined> {
    return this.emailService.getConfig(true).pipe(
      switchMap(config => {
        if (!config.canSendCheckin || !tickets.length) return of(undefined);
        return this.dialog.open<CheckinEmailDialogComponent, CheckinEmailDialogData, EmailBatch>(CheckinEmailDialogComponent, {
          width: '600px', maxWidth: '95vw', autoFocus: false, data: { tickets, config }
        }).afterClosed();
      }),
      tap(batch => {
        if (batch) this.tracker.track(batch, this.label('checkin', batch, tickets));
      })
    );
  }

  /** An email to BiG users (Admin › Users), or to people selected from Applicants (the server checks again). */
  openUserEmail(people: EmailPerson[], options: UserEmailOptions = {}): Observable<EmailBatch | undefined> {
    return this.emailService.getConfig(true).pipe(
      switchMap(config => {
        const allowed = options.forApplicant ? config.canSendApplicants : config.canSendUsers;
        if (!allowed || !people.length) return of(undefined);
        return this.dialog.open<UserEmailDialogComponent, UserEmailDialogData, EmailBatch>(UserEmailDialogComponent, {
          width: '720px', maxWidth: '95vw', autoFocus: false, data: { ...options, people, config }
        }).afterClosed();
      }),
      tap(batch => {
        if (batch) this.tracker.track(batch, people.length === 1 ? `User email · ${people[0].name}` : `User emails · ${batch.total} people`);
      })
    );
  }

  private label(type: 'ticket' | 'custom' | 'checkin', batch: EmailBatch, tickets: Ticket[]): string {
    const what = { ticket: 'Ticket email', custom: 'Custom email', checkin: 'Early Check-In email' }[type];
    if (tickets.length === 1) return `${what} · ${tickets[0].first_name} ${tickets[0].last_name}`.trim();
    return `${what}s · ${batch.total} booking${batch.total === 1 ? '' : 's'}`;
  }
}
