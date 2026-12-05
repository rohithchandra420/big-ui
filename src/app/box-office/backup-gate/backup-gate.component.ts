import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';

import { ConnectionService } from '../../core/offline/connection.service';
import { NotificationService } from '../../core/notification.service';
import { ConfirmationService } from '../../shared/confirm-dialog/confirmation.service';
import { BackupDeviceRow, BackupGateService, BackupIssue, BackupIssueSide, BackupState } from '../backup-gate.service';

const KIND_LABELS: Record<BackupIssue['kind'], { label: string; icon: string; band: boolean }> = {
  admitted_twice: { label: 'Admitted twice', icon: 'group', band: false },
  band_used: { label: 'Band used by someone else', icon: 'watch', band: true },
  has_band: { label: 'Band linked twice', icon: 'watch', band: true },
  band_changed: { label: 'Band replaced twice', icon: 'watch', band: true }
};

/**
 * PWA Phase 4 — backup gate phones on Registration and Booking Found
 * (mock: mocks/mock-pwa-backup-gate.html).
 * - Banner "This phone is the backup gate" (+ offline variant) on a backup phone.
 * - "Backup gate" switch card for the Box Office Manage group (Registration only).
 * - Other phones offline: "Gate offline — admit on a backup phone: …".
 * - "Possible duplicate entries" count + panel for the Manage group.
 */
@Component({
  selector: 'app-backup-gate',
  templateUrl: './backup-gate.component.html',
  styleUrls: ['./backup-gate.component.css']
})
export class BackupGateComponent implements OnInit, OnDestroy {
  /** Registration: switch card + duplicate entries. Booking Found: banner / note only. */
  @Input() showSwitch = true;

  state: BackupState | null = null;
  busy = false;
  /** All backup phones in use: pick one to switch off in this phone's place. */
  full: BackupState | null = null;

  panelOpen = false;
  tab: 'open' | 'resolved' = 'open';
  issues: BackupIssue[] = [];
  counts = { open: 0, resolved: 0 };
  loadingIssues = false;

  private sub = new Subscription();

  constructor(public gate: BackupGateService, private connection: ConnectionService,
              private notify: NotificationService, private confirmation: ConfirmationService,
              private router: Router) { }

  ngOnInit(): void {
    this.sub.add(this.gate.state$.subscribe(s => this.state = s));
    this.gate.load();
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }

  get offline(): boolean { return this.connection.state === 'offline'; }

  /** When this phone's band codes were saved, and how many people the copy covers. */
  get copyAsOf(): Date | null { return this.gate.bands$.value?.asOf ?? null; }
  get bandCount(): number { return this.gate.bandRows?.length ?? 0; }

  get otherNames(): string {
    return (this.state?.devices ?? []).filter(d => !d.thisDevice).map(d => d.name).filter(Boolean).join(' or ');
  }

  trackDevice = (_: number, d: BackupDeviceRow) => d._id;
  trackIssue = (_: number, i: BackupIssue) => i._id;

  toggle(): void {
    if (!this.state || this.busy || this.offline) return;
    if (this.state.thisDevice) {
      this.confirmation.confirm({
        title: 'Switch off the backup gate?',
        message: 'This phone will no longer admit with no connection. Admits already saved on it are still sent.',
        confirmText: 'Switch off'
      }).pipe(filter(Boolean)).subscribe(() => this.set(false));
      return;
    }
    this.set(true);
  }

  /** Switch this phone on in place of another one (all in use). */
  useInstead(d: BackupDeviceRow): void { this.set(true, d._id); }

  private set(on: boolean, replace?: string): void {
    this.busy = true;
    this.gate.setThisPhone(on, replace).subscribe({
      next: () => {
        this.busy = false;
        this.full = null;
        this.notify.openSucessSnackBar(on ? 'This phone is now a backup gate' : 'Backup gate switched off');
      },
      error: (err: HttpErrorResponse) => {
        this.busy = false;
        if (err.status === 409 && err.error?.devices) { this.full = err.error as BackupState; return; }
        this.notify.openErrorSnackBar(err?.error?.message || 'Could not change the backup gate');
      }
    });
  }

  switchOffOther(d: BackupDeviceRow): void {
    this.confirmation.confirm({
      title: `Switch off ${d.name || 'this'}'s phone?`,
      message: 'It will no longer admit with no connection. Admits already saved on it are still sent.',
      confirmText: 'Switch off'
    }).pipe(filter(Boolean)).subscribe(() => {
      this.gate.switchOff(d._id).subscribe({
        error: (err) => this.notify.openErrorSnackBar(err?.error?.message || 'Could not switch it off')
      });
    });
  }

  // ── Possible duplicate entries ────────────────────────────────────────
  openIssues(): void {
    this.panelOpen = true;
    this.tab = 'open';
    this.loadIssues();
  }

  closeIssues(): void {
    this.panelOpen = false;
    this.gate.load();
  }

  setTab(tab: 'open' | 'resolved'): void {
    if (this.tab === tab) return;
    this.tab = tab;
    this.loadIssues();
  }

  loadIssues(): void {
    this.loadingIssues = true;
    this.gate.issues(this.tab).subscribe({
      next: (r) => {
        this.loadingIssues = false;
        this.issues = r.issues;
        this.counts = { open: r.open, resolved: r.resolved };
      },
      error: (err) => {
        this.loadingIssues = false;
        this.notify.openErrorSnackBar(err?.error?.message || 'Could not load the duplicate entries');
      }
    });
  }

  resolve(i: BackupIssue): void {
    this.gate.resolve(i._id).subscribe({
      next: () => {
        this.issues = this.issues.filter(x => x._id !== i._id);
        this.counts = { open: Math.max(0, this.counts.open - 1), resolved: this.counts.resolved + 1 };
      },
      error: (err) => this.notify.openErrorSnackBar(err?.error?.message || 'Could not mark it resolved')
    });
  }

  /** Go to the person's booking (Booking Found) to check them or replace the band. */
  openBooking(i: BackupIssue): void {
    const ticketId = i.pass?.ticketId;
    if (!ticketId) return;
    this.panelOpen = false;
    this.router.navigate(['/box-office/registration', ticketId]);
  }

  kindOf(i: BackupIssue) { return KIND_LABELS[i.kind]; }

  /** "Backup · Priyam's phone" / "Desk" for one side. */
  where(s: BackupIssueSide): string {
    return s.backup ? `Backup · ${s.phone ? s.phone + "'s phone" : 'phone'}` : 'Desk';
  }

  /** Band line: "band 7710 → Rhea Quint" when the band belongs to someone else. */
  bandLine(i: BackupIssue, s: BackupIssueSide, kept: boolean): string {
    if (!s.code) return '';
    const short = s.code.includes(':') ? s.code.split(':').pop() : s.code;
    if (kept && i.kind === 'band_used') {
      const who = s.ownerStaff ? `${s.ownerName || 'staff'} (staff)` : s.ownerName;
      return `band ${short}${who ? ' → ' + who : ''}${s.replaced ? ' (replaced)' : ''}`;
    }
    return `band ${short}`;
  }
}
