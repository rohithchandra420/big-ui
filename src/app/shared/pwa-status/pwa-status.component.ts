import { Component, OnDestroy, OnInit } from '@angular/core';
import { BehaviorSubject, Subscription, combineLatest, map } from 'rxjs';
import { PwaService } from '../../core/pwa.service';
import { PushService } from '../../core/push.service';
import { AuthService } from '../../core/auth.service';
import { ConnectionService } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { QueuedOp } from '../../core/offline/offline-store.service';
import { OfflineNoticesService } from '../../core/offline/offline-notices.service';

/**
 * PWA notices, on every page: Offline, "New version available", Install
 * (Android/desktop Chrome), the iPhone "Add to Home Screen" hint, and (Phase 2)
 * a one-time "Turn on notifications" prompt for signed-in users.
 * PWA Phase 3: "Slow connection", "n changes waiting to send" (Send now) and
 * "Couldn't send" (the server refused a saved change; Dismiss each line).
 * Always on screen, so it also starts OfflineQueueService at app start.
 * Every note has ✕ (OfflineNoticesService; the status pill opens them again).
 * Sits in the shared bottom corner (.corner-stack, app.component.html):
 * bottom-right on desktop, bottom of the screen on phones (user, 2026-12-01).
 */
@Component({
  selector: 'app-pwa-status',
  templateUrl: './pwa-status.component.html',
  styleUrls: ['./pwa-status.component.css']
})
export class PwaStatusComponent implements OnInit, OnDestroy {
  /** "New version available" closed for this visit. */
  updateClosed = false;

  private signedIn$ = new BehaviorSubject<boolean>(false);
  private dismissed$ = new BehaviorSubject<boolean>(false);
  private subs = new Subscription();
  pushBusy = false;

  /** Signed in, push possible on this device but off, server ready, and not dismissed before. */
  readonly showPushPrompt$ = combineLatest([this.signedIn$, this.push.state$, this.push.config$, this.dismissed$]).pipe(
    map(([signedIn, state, config, dismissed]) => signedIn && state === 'off' && !!config?.enabled && !dismissed)
  );

  /** More refused changes than this → only the first shows until "Show all". */
  readonly FAILED_COLLAPSED = 2;
  showAllFailed = false;

  constructor(public pwa: PwaService, public push: PushService, private auth: AuthService,
              public connection: ConnectionService, public queue: OfflineQueueService,
              public notices: OfflineNoticesService) { }

  /** "1 change" / "3 changes" */
  changes(n: number): string {
    return `${n} change${n === 1 ? '' : 's'}`;
  }

  shownFailed(failed: QueuedOp[]): QueuedOp[] {
    return failed.length > this.FAILED_COLLAPSED && !this.showAllFailed ? failed.slice(0, 1) : failed;
  }

  trackOp(_: number, op: QueuedOp): string {
    return op.opId;
  }

  sendNow(): void {
    this.queue.sendNow();
  }

  dismissFailed(opId: string): void {
    this.queue.dismissFailed(opId);
  }

  ngOnInit(): void {
    this.dismissed$.next(this.push.promptDismissed());
    this.subs.add(this.auth.user.subscribe(user => {
      const signedIn = !!user;
      if (signedIn && !this.signedIn$.value) this.push.load();
      this.signedIn$.next(signedIn);
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  async turnOnPush(): Promise<void> {
    this.pushBusy = true;
    try {
      await this.push.enable();
    } finally {
      // Asked once — whatever they chose, it's in My Profile from now on.
      this.dismissPushPrompt();
      this.pushBusy = false;
    }
  }

  dismissPushPrompt(): void {
    this.push.dismissPrompt();
    this.dismissed$.next(true);
  }
}
