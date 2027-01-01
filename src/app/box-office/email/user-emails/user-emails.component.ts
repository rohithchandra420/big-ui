import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { EmailConfig } from '../../../models/email.model';
import { EmailService } from '../../../core/email.service';
import { EmailDialogsService } from '../email-dialogs.service';

/**
 * One BiG user's emails (ui 1.101.0): a button to write one, and their email
 * history. Admin › Users panel, and a selected applicant. Shows nothing to
 * people who may not email this person.
 */
@Component({
  selector: 'app-user-emails',
  templateUrl: './user-emails.component.html',
  styleUrls: ['./user-emails.component.css']
})
export class UserEmailsComponent implements OnInit, OnDestroy {

  @Input() userId = '';
  @Input() name = '';
  /** The event {event} stands for. */
  @Input() eventId = '';
  /** About their volunteer application: opens with the confirmation text. */
  @Input() forApplicant = false;
  /** Off for a deactivated user: history only. */
  @Input() canEmail = true;

  config: EmailConfig | null = null;
  private sub?: Subscription;

  constructor(private emailService: EmailService, private emailDialogs: EmailDialogsService) { }

  ngOnInit() {
    this.sub = this.emailService.getConfig().subscribe(c => this.config = c);
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  get allowed(): boolean {
    return !!(this.forApplicant ? this.config?.canSendApplicants : this.config?.canSendUsers);
  }

  write() {
    this.emailDialogs.openUserEmail([{ _id: this.userId, name: this.name }], {
      eventId: this.eventId, forApplicant: this.forApplicant,
      startWith: this.forApplicant ? 'volunteer-confirmed' : undefined
    }).subscribe();
  }
}
