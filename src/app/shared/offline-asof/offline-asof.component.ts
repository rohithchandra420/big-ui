import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Cached } from '../../core/offline/offline-cache.service';

export type AsOfMode = 'offline' | 'updating' | 'failed';

/** Which bar a page should show for what it got from OfflineCacheService (null = live, no bar). */
export function asOfMode(c: Pick<Cached<unknown>, 'fromCache' | 'updating' | 'updateFailed'> | null | undefined,
                         offline: boolean): AsOfMode | null {
  if (!c || !c.fromCache) return null;
  if (offline) return 'offline';
  if (c.updating) return 'updating';
  return 'failed';
}

/**
 * PWA Phase 3 (P3-2): the bar on a page showing a saved copy
 * (mock `mocks/mock-pwa-offline-read.html`, user 2026-12-01):
 *  - offline  (red):    "Offline copy · as of 10:42. Updates when you're back online. Changes need a connection."
 *  - updating (yellow): "Showing the copy from 10:42 while the latest loads."
 *  - failed   (yellow): "Couldn't update — showing 10:42. Trying again in a minute."
 * Also exports the "Not available offline yet" panel (<app-offline-none>).
 */
@Component({
  selector: 'app-offline-asof',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="asof" *ngIf="mode" [ngClass]="mode" role="status">
      <ng-container [ngSwitch]="mode">
        <ng-container *ngSwitchCase="'offline'">
          <mat-icon class="asof-ic">cloud_off</mat-icon>
          <span class="asof-text"><b>Offline copy · as of {{ asOf | date:timeFormat }}.</b> Updates when you're back online. Changes need a connection.</span>
        </ng-container>
        <ng-container *ngSwitchCase="'updating'">
          <span class="asof-spin" aria-hidden="true"></span>
          <span class="asof-text"><b>Showing the copy from {{ asOf | date:timeFormat }}</b> while the latest loads.</span>
        </ng-container>
        <ng-container *ngSwitchCase="'failed'">
          <mat-icon class="asof-ic">sync_problem</mat-icon>
          <span class="asof-text"><b>Couldn't update — showing {{ asOf | date:timeFormat }}.</b> {{ retryText }}</span>
        </ng-container>
      </ng-container>
    </div>
  `
})
export class OfflineAsofComponent {
  @Input() mode: AsOfMode | null = null;
  @Input() asOf: Date | string | null = null;
  @Input() retryText = 'Trying again in a minute.';

  /** Time only for today's copies; date and time for older ones. */
  get timeFormat(): string {
    const d = this.asOf ? new Date(this.asOf) : null;
    return d && d.toDateString() !== new Date().toDateString() ? 'd MMM, HH:mm' : 'HH:mm';
  }
}

/** Offline, and this phone never saved this page. */
@Component({
  selector: 'app-offline-none',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="asof-none" role="status">
      <mat-icon>cloud_off</mat-icon>
      <b>Not available offline yet</b>
      <span>Open this page once while online and it will be saved on this phone.</span>
    </div>
  `
})
export class OfflineNoneComponent { }
