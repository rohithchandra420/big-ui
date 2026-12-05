import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Ticket } from '../../../models/ticket.model';
import { BoxOfficeService } from '../../box-office.service';
import { bookingIdOf, passSummary as buildPassSummary } from '../../box-office.utils';
import { NotificationService } from '../../../core/notification.service';
import { ConnectionService } from '../../../core/offline/connection.service';
import { EventService } from '../../../core/event.service';
import { searchTicketsOffline } from '../../lookup-offline';
import { BackupGateService } from '../../backup-gate.service';

@Component({
  selector: 'app-booking-found',
  templateUrl: './booking-found.component.html',
  styleUrls: ['./booking-found.component.css']
})
export class BookingFoundComponent implements OnInit, OnDestroy {

  ticket: Ticket | null = null;
  loading = false;
  notFound = false;
  private sub?: Subscription;
  /** PWA P3-6: the booking is from the copy saved on this device (time it was read). */
  asOf: Date | null = null;
  /** PWA P3-6: opened from a ticket QR read offline — its signature is not checked. */
  qrUnchecked = false;
  /** PWA P3-6: offline and the booking isn't in the saved copy. */
  notSavedOffline = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private boxOfficeService: BoxOfficeService,
    private notify: NotificationService,
    private connection: ConnectionService,
    private events: EventService,
    private backupGate: BackupGateService
  ) { }

  /** PWA P3-6: no connection — read-only from the saved copy. */
  get offline(): boolean { return this.connection.state === 'offline'; }

  /** PWA Phase 4: this phone is a backup gate (Admit works offline here). */
  get isBackup(): boolean { return !!this.backupGate?.isBackup; }

  ngOnInit() {
    // Follows the address, not just the first one: a linked booking opened
    // from Allocate Tent reuses this page with another id.
    this.sub = this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      this.qrUnchecked = this.route.snapshot?.queryParamMap?.get('qr') === 'unchecked';
      if (id) {
        this.loadTicket(id);
      }
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  /** Allocate Tent: a linked pass's Booking ID was tapped — open that booking on this page. */
  openBooking(bookingId: string) {
    const eventId = this.ticket?.event;
    if (!bookingId || !eventId) return;
    if (this.offline) {
      this.openSavedBooking(bookingId, eventId);
      return;
    }
    this.boxOfficeService.searchTickets(bookingId, eventId).subscribe({
      next: (found) => {
        const target = (found || []).find(t => bookingIdOf(t) === bookingId);
        if (target?._id) {
          this.router.navigate(['/box-office/registration', target._id]);
        } else {
          this.notify.openErrorSnackBar(`Booking ${bookingId} is not in BiG yet.`);
        }
      },
      error: () => this.notify.openErrorSnackBar('Could not open that booking. Try again.')
    });
  }

  loadTicket(id: string) {
    this.loading = true;
    this.notFound = false;
    this.notSavedOffline = false;
    this.asOf = null;
    if (this.offline) {
      this.loadSaved(id);
      return;
    }
    this.boxOfficeService.getTicketById(id).subscribe({
      next: (res) => {
        this.ticket = res;
        this.loading = false;
      },
      error: (err) => {
        // P3-6: no answer at all — the saved copy instead.
        if (err?.status === 0) {
          this.loadSaved(id);
          return;
        }
        this.loading = false;
        this.notFound = true;
      }
    });
  }

  /** PWA P3-6: the booking from the copy saved on this device (read-only). */
  private async loadSaved(id: string) {
    const eventId = this.events.currentActiveEvent?._id;
    const saved = eventId ? await this.boxOfficeService.savedTickets(eventId) : null;
    const t = saved?.data?.find(x => String(x._id) === id) ?? null;
    this.loading = false;
    this.ticket = t;
    this.asOf = t ? saved!.asOf : null;
    this.notFound = !t;
    this.notSavedOffline = !t;
  }

  /** PWA P3-6: a linked booking, from the saved copy. */
  private async openSavedBooking(bookingId: string, eventId: string) {
    const saved = await this.boxOfficeService.savedTickets(eventId);
    const target = searchTicketsOffline(saved?.data, bookingId).find(t => bookingIdOf(t) === bookingId);
    if (target?._id) {
      this.router.navigate(['/box-office/registration', target._id]);
    } else {
      this.notify.openErrorSnackBar(`Booking ${bookingId} is not in the copy saved on this device.`);
    }
  }

  get passSummary(): string {
    return buildPassSummary(this.ticket?.shopcart);
  }

  get admittedCount(): number {
    return this.ticket?.shopcart?.filter(item => item.isAdmitted).length ?? 0;
  }

  get totalCount(): number {
    return this.ticket?.shopcart?.length ?? 0;
  }

  goBack() {
    this.router.navigate(['/box-office/registration']);
  }
}
