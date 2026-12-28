import { Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth.service';
import { ApplicantsService } from '../applicants.service';
import { LIST_LABEL, reasonLabel, STATUS_LABEL, StoryApplication } from '../applicants.model';

/**
 * "Volunteer story" on a user (Volunteer Intake VR4): every application this
 * login was selected or linked from, all rounds (linked, not copied — user,
 * 2026-12-28). Shown only to top roles and the Volunteer TL (the server checks
 * too); renders nothing for anyone else or when the user has no application.
 * Opens in place (inline) so it works inside any profile panel.
 */
@Component({
  selector: 'app-volunteer-story',
  templateUrl: './volunteer-story.component.html'
})
export class VolunteerStoryComponent implements OnInit, OnChanges, OnDestroy {
  @Input() userId = '';

  apps: StoryApplication[] = [];
  open = false;
  pick = 0;
  showForm = false;
  showHistory = false;
  private allowed = false;
  private sub = new Subscription();
  private seq = 0;

  readonly statusLabel = STATUS_LABEL;
  readonly listLabel = LIST_LABEL;
  readonly reason = reasonLabel;

  constructor(private auth: AuthService, private applicants: ApplicantsService) {}

  ngOnInit() {
    this.sub.add(this.auth.user.subscribe(u => {
      const was = this.allowed;
      this.allowed = this.auth.canUseApplicants(u);
      if (this.allowed !== was) this.load();
    }));
  }

  ngOnChanges() { this.load(); }
  ngOnDestroy() { this.sub.unsubscribe(); }

  get current(): StoryApplication | null { return this.apps[this.pick] || null; }

  private async load() {
    const mine = ++this.seq;
    this.apps = [];
    this.open = false;
    this.pick = 0;
    if (!this.allowed || !this.userId) return;
    try {
      const r = await this.applicants.story(this.userId);
      if (mine === this.seq) this.apps = r.applications;
    } catch {
      if (mine === this.seq) this.apps = [];
    }
  }

  choose(i: number) { this.pick = i; this.showForm = false; this.showHistory = false; }

  trackApp = (_: number, a: StoryApplication) => a._id;
  trackIndex = (i: number) => i;
}
