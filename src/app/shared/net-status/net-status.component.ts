import { ChangeDetectionStrategy, Component } from '@angular/core';
import { combineLatest, map } from 'rxjs';
import { ConnectionService } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { OfflineNoticesService } from '../../core/offline/offline-notices.service';

const LABELS = { online: 'Online', weak: 'Slow', offline: 'Offline' } as const;

/**
 * PWA Phase 3 (P3-1): the always-visible connection pill —
 * 🟢 Online / 🟡 Slow / 🔴 Offline, plus the number of changes waiting to
 * send and (red) the number that couldn't be sent. Tapping it opens the
 * closed notes again. Desktop: sidebar footer (user, option A, 2026-12-01);
 * phone: right end of the top bar.
 */
@Component({
  selector: 'app-net-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./net-status.component.css'],
  template: `
    <button type="button" class="net" *ngIf="vm$ | async as vm" [ngClass]="vm.state"
            (click)="notices.reopenAll()" [attr.aria-label]="vm.aria" [title]="vm.aria">
      <span class="net-dot" aria-hidden="true"></span>
      <span class="net-label">{{ vm.label }}</span>
      <span class="net-n" *ngIf="vm.pending" aria-hidden="true">{{ vm.pending }}</span>
      <span class="net-n bad" *ngIf="vm.failed" aria-hidden="true">{{ vm.failed }}</span>
    </button>
  `
})
export class NetStatusComponent {
  readonly vm$ = combineLatest([this.connection.state$, this.queue.pending$, this.queue.failed$]).pipe(
    map(([state, pending, failed]) => {
      const parts = [`Connection: ${LABELS[state]}`];
      if (pending.length) parts.push(`${pending.length} waiting to send`);
      if (failed.length) parts.push(`${failed.length} couldn't be sent`);
      return {
        state, label: LABELS[state], pending: pending.length, failed: failed.length,
        aria: parts.join(' · ') + (pending.length || failed.length ? ' — tap to show' : '')
      };
    })
  );

  constructor(private connection: ConnectionService, private queue: OfflineQueueService,
              public notices: OfflineNoticesService) { }
}
