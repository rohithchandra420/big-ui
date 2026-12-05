import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';

import { Ticket } from '../../models/ticket.model';
import { BoxOfficeService } from '../box-office.service';
import { BoxOfficeQrscannerPopupComponent, OfflineQrResult } from './qrscanner-popup/qrscanner-popup.component';
import { isSpotRegistration, lookupErrorMessage, passChipsTyped as buildPassChips, PassChip } from '../box-office.utils';
import { EventService } from '../../core/event.service';
import { AuthService } from '../../core/auth.service';
import { GateFeedbackService } from '../../core/gate-feedback.service';
import { ConnectionService } from '../../core/offline/connection.service';
import { isOfflineNoCopy } from '../../core/offline/offline-cache.service';
import { searchTicketsOffline, ticketForQr } from '../lookup-offline';
import { Subscription, distinctUntilChanged, skip } from 'rxjs';
import { BackupGateService } from '../backup-gate.service';

@Component({
  selector: 'app-registration',
  templateUrl: './registration.component.html',
  styleUrls: ['./registration.component.css']
})
export class RegistrationComponent implements OnInit, OnDestroy {

  bookings: Ticket[] = [];
  /** PWA P3-6: the bookings shown are the copy saved on this device (time it was read). */
  bookingsAsOf: Date | null = null;
  /** PWA P3-6: offline, and this device never saved this event's bookings. */
  offlineNoCopy = false;
  private sub = new Subscription();

  searchTerm = '';
  searching = false;
  searched = false;
  searchResults: Ticket[] = [];
  /** Why the last Look Up failed (network/server/access) — distinct from "no booking found". */
  searchError = '';
  /** PWA P3-6: the last Look Up searched the copy on this device (offline / no answer). */
  searchedCopy = false;

  showSpotRegistration = false;

  /**
   * passChips() is called from *ngFor on every change-detection cycle — it must
   * return the SAME array/object references across calls for the same ticket,
   * or *ngFor (which diffs list items by identity) tears down and rebuilds every
   * chip's DOM on every tick, including on things as frequent as mousemove.
   */
  private chipCache = new Map<string, PassChip[]>();

  constructor(
    private boxOfficeService: BoxOfficeService,
    private router: Router,
    private dialog: MatDialog,
    private eventService: EventService,
    public gateFeedback: GateFeedbackService,
    private auth: AuthService,
    private connection: ConnectionService,
    private backupGate: BackupGateService
  ) { }

  /** PWA P3-6: no connection — look-ups use the saved copy, Spot Registration is off. */
  get offline(): boolean { return this.connection.state === 'offline'; }

  /** View-only people (Helpdesk, a "box-office:read" grant alone): look bookings up, no Spot Registration. */
  get readOnly(): boolean {
    return !!this.auth.boxOfficeReadOnly?.(this.auth.currentUser);
  }

  ngOnInit() {
    this.sub.add(this.eventService.activeEvent.subscribe(event => {
      if (!event) { this.bookings = []; this.bookingsAsOf = null; return; }
      this.loadBookings(event._id);
    }));
    // Back online after showing the saved copy: load the live bookings.
    this.sub.add(this.connection.state$.pipe(distinctUntilChanged()).subscribe(state => {
      const ev = this.eventService.currentActiveEvent;
      if (state !== 'offline' && ev && (this.bookingsAsOf || this.offlineNoCopy)) this.loadBookings(ev._id);
    }));
    // PWA Phase 4: a backup phone saved an offline admit, or refreshed its copy — show it.
    this.sub.add(this.backupGate.changed$.pipe(skip(1)).subscribe(() => this.loadSavedCopy()));
  }

  /** PWA Phase 4: re-read the bookings saved on this phone (counts and offline look-ups). */
  private async loadSavedCopy() {
    const ev = this.eventService.currentActiveEvent;
    if (!ev) return;
    const saved = await this.boxOfficeService.savedTickets(ev._id);
    if (!saved) return;
    this.bookings = saved.data || [];
    this.chipCache.clear();
    if (this.offline) this.bookingsAsOf = saved.asOf;
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  /** PWA P3-6: the event's bookings — live, and saved on this device for offline look-ups. */
  private loadBookings(eventId: string) {
    this.boxOfficeService.getAllTicketsSaved(eventId).subscribe({
      next: (c) => {
        this.bookings = c.data || [];
        this.bookingsAsOf = c.fromCache ? c.asOf : null;
        this.offlineNoCopy = false;
      },
      error: (err) => {
        if (isOfflineNoCopy(err)) { this.bookings = []; this.offlineNoCopy = true; }
      }
    });
  }

  /** PWA P3-6: search the saved copy (same rules as the server). */
  private lookUpOffline(term: string) {
    this.searching = false;
    this.searched = true;
    if (this.offlineNoCopy || (!this.bookings.length && !this.bookingsAsOf)) {
      this.searchResults = [];
      this.searchError = 'Bookings are not saved on this device yet. Open Registration once while online.';
      this.gateFeedback.error();
      return;
    }
    this.searchedCopy = true;
    this.showResults(searchTicketsOffline(this.bookings, term));
  }

  lookUp() {
    const term = this.searchTerm.trim();
    const activeEvent = this.eventService.currentActiveEvent;
    if (!term || !activeEvent) {
      return;
    }

    this.gateFeedback.unlock();
    this.searching = true;
    this.searched = false;
    this.searchResults = [];
    this.searchError = '';
    this.searchedCopy = false;

    if (this.offline) return this.lookUpOffline(term);

    this.boxOfficeService.searchTickets(term, activeEvent._id).subscribe({
      next: (res) => {
        this.searching = false;
        this.searched = true;
        this.showResults(res);
      },
      error: (err) => {
        // P3-6: no answer at all — search the saved copy instead.
        if (err?.status === 0 && this.bookings.length) return this.lookUpOffline(term);
        this.searching = false;
        this.searched = true;
        this.searchResults = [];
        this.searchError = lookupErrorMessage(err, 'The search could not be completed. Please try again.');
        this.gateFeedback.error();
      }
    });
  }

  private showResults(res: Ticket[]) {
    // Sound/vibration only for a clear result — several matches isn't one yet.
    if (res.length === 1) {
      this.gateFeedback.found();
      this.goToBooking(res[0]._id!);
    } else {
      res.forEach(b => {
        if (b._id && !this.chipCache.has(b._id)) {
          this.chipCache.set(b._id, buildPassChips(b.shopcart));
        }
      });
      this.searchResults = res;
      if (res.length === 0) {
        this.gateFeedback.notFound();
      }
    }
  }

  /** Returns cached chips so *ngFor sees the same references across change-detection cycles. */
  passChips(booking: Ticket): PassChip[] {
    return this.chipCache.get(booking._id!) ?? buildPassChips(booking.shopcart);
  }

  goToBooking(ticketId: string, qrUnchecked = false) {
    // P3-6: a ticket QR read offline — the booking page says "QR not checked offline".
    if (qrUnchecked) this.router.navigate(['/box-office/registration', ticketId], { queryParams: { qr: 'unchecked' } });
    else this.router.navigate(['/box-office/registration', ticketId]);
  }

  openSpotRegistration() {
    this.showSpotRegistration = true;
  }

  onSpotRegistrationRegistered(ticket: Ticket) {
    this.showSpotRegistration = false;
    this.goToBooking(ticket._id!);
  }

  onSpotRegistrationCancelled() {
    this.showSpotRegistration = false;
  }

  openScanner() {
    this.gateFeedback.unlock();
    const dialogRef = this.dialog.open(BoxOfficeQrscannerPopupComponent, {
      width: '90%',
      maxWidth: '480px'
    });

    dialogRef.afterClosed().subscribe((res: string | OfflineQrResult | null) => {
      if (!res) return;
      if (typeof res === 'string') return this.goToBooking(res);
      // P3-6: read offline — must be a booking in the saved copy, with a matching order number.
      const t = ticketForQr(this.bookings, res.raw);
      if (t?._id) return this.goToBooking(t._id, true);
      this.searched = true;
      this.searchResults = [];
      this.searchError = "This QR's booking is not in the copy saved on this device. Search by name, email or phone.";
      this.gateFeedback.notFound();
    });
  }

  toggleSound() {
    this.gateFeedback.setMuted(!this.gateFeedback.muted);
    if (!this.gateFeedback.muted) {
      this.gateFeedback.unlock();
    }
  }

  get totalAttendees(): number {
    return this.bookings.reduce((sum, b) => sum + (b.shopcart?.length ?? 0), 0);
  }

  get admittedCount(): number {
    return this.bookings.reduce(
      (sum, b) => sum + (b.shopcart?.filter(item => item.isAdmitted).length ?? 0), 0
    );
  }

  get pendingAdmitsCount(): number {
    return this.bookings.reduce(
      (sum, b) => sum + (b.shopcart?.filter(item => !item.isAdmitted).length ?? 0), 0
    );
  }

  get incompleteDetailsCount(): number {
    return this.bookings.reduce(
      (sum, b) => sum + (b.shopcart?.filter(item => !item.name || !item.phone_no || !item.email).length ?? 0), 0
    );
  }

  get spotRegistrationsCount(): number {
    return this.bookings.filter(b => isSpotRegistration(b)).length;
  }
}
