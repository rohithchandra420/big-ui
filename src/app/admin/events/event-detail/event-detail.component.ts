import { Component, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { EventService } from '../../../core/event.service';
import { NotificationService } from '../../../core/notification.service';
import { EventDetail, EventStatus, PassType, PassTypeCategory } from '../../../models/event.model';
import { ConfirmationService } from '../../../shared/confirm-dialog/confirmation.service';
import { LocationService } from '../../../venue-map/location.service';
import { AdminService, EventOverview, PassTypeCounts } from '../../admin.service';
import { FESTIVAL, STAY, ADDON, PASS_CATEGORY_LABELS } from '../../../core/pass-categories';

const EMPTY_COUNTS: PassTypeCounts = { sold: 0, cancelled: 0, admitted: 0, banded: 0, allocated: 0, units: 0 };


/** Beds per pass from the form: a whole number 1–20 (1 when empty). */
const bedsOf = (v: number | null | undefined): number => Math.min(20, Math.max(1, Math.round(Number(v) || 1)));
/** Sales system code: no spaces inside (spaces around it are trimmed on save). */
const SALES_CODE_PATTERN = /^\s*\S*\s*$/;
@Component({
  selector: 'app-event-detail',
  templateUrl: './event-detail.component.html',
  styleUrls: ['./event-detail.component.css']
})
export class EventDetailComponent implements OnInit {
  detail: EventDetail | null = null;
  loading = false;
  editMode = false;
  saving = false;

  readonly statuses: EventStatus[] = ['draft', 'active', 'archived'];
  readonly categories: PassTypeCategory[] = [FESTIVAL, STAY, ADDON];
  readonly categoryLabels = PASS_CATEGORY_LABELS;

  editForm = new FormGroup({
    name: new FormControl('', Validators.required),
    description: new FormControl(''),
    startDate: new FormControl(''),
    endDate: new FormControl(''),
    status: new FormControl<EventStatus>('draft'),
    // Email epic — this edition's Ticket Email wording (empty = default).
    emailSubject: new FormControl('', Validators.maxLength(200)),
    emailIntro: new FormControl('', Validators.maxLength(2000)),
    // Early Check-In EC2 — the email with the one-time link (empty = default).
    checkinSubject: new FormControl('', Validators.maxLength(200)),
    checkinIntro: new FormControl('', Validators.maxLength(2000)),
    // PWA Phase 4: backup gate phones allowed at once (1–10, default 3).
    backupGateLimit: new FormControl<number | null>(3, [Validators.required, Validators.min(1), Validators.max(10), Validators.pattern(/^\d+$/)])
  });

  // New pass type form, shown in the pass type slide panel (ui 1.69.0; was
  // inline). `code` and `beds` are only meaningful for category 'stay_pass' (see
  // ACCOMMODATION_CONTEXT.md decision #11) and only shown for it.
  addingPassType = false;
  passTypeForm = new FormGroup({
    name: new FormControl('', Validators.required),
    category: new FormControl<PassTypeCategory>(FESTIVAL, Validators.required),
    code: new FormControl('', Validators.maxLength(4)),
    beds: new FormControl<number>(1, [Validators.min(1), Validators.max(20)]),
    // External Booking Import (I1): the sales system's item_code; any category.
    externalCode: new FormControl('', [Validators.maxLength(64), Validators.pattern(SALES_CODE_PATTERN)])
  });
  savingPassType = false;

  editingPassTypeId: string | null = null;
  /** The pass type being edited in the slide panel. */
  private editingPassType: PassType | null = null;
  editPassTypeForm = new FormGroup({
    name: new FormControl('', Validators.required),
    category: new FormControl<PassTypeCategory>(FESTIVAL, Validators.required),
    code: new FormControl('', Validators.maxLength(4)),
    beds: new FormControl<number>(1, [Validators.min(1), Validators.max(20)]),
    // External Booking Import (I1): the sales system's item_code; any category.
    externalCode: new FormControl('', [Validators.maxLength(64), Validators.pattern(SALES_CODE_PATTERN)])
  });

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private eventService: EventService,
    private notificationService: NotificationService,
    private confirmationService: ConfirmationService,
    private locationService: LocationService,
    private adminService: AdminService
  ) {}

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.loadDetail(id);
  }

  loadDetail(id: string) {
    this.loading = true;
    this.eventService.getEventDetail(id).subscribe({
      next: (d) => { this.detail = d; this.loading = false; this.loadBoundaryStatus(d._id); this.loadStaffCount(d._id); this.loadOverview(d._id); },
      error: () => { this.notificationService.openErrorSnackBar('Error loading event'); this.loading = false; }
    });
  }

  // ── Overview (2026-12-06): counts only — bookings, pass types, staff, setup, record ──
  readonly FESTIVAL = FESTIVAL;
  readonly STAY = STAY;
  readonly ADDON = ADDON;
  /** null = not loaded (or couldn't load: the page still works without it). */
  overview: EventOverview | null = null;

  private loadOverview(eventId: string) {
    this.adminService.getEventOverview(eventId).subscribe({
      next: (o) => { if (this.detail?._id === eventId) this.overview = o; },
      error: () => { /* the tiles show … */ }
    });
  }

  /** Numbers for one pass type row (zeros until loaded). */
  countsOf(passTypeId: string): PassTypeCounts {
    return this.overview?.passTypes?.[passTypeId] || EMPTY_COUNTS;
  }

  get admittedPct(): number {
    const b = this.overview?.bookings;
    return b && b.total ? Math.round((b.admitted / b.total) * 100) : 0;
  }

  /** "In 5 days" / "Day 2 of 4" / "Ended 3 days ago" (by calendar day, local time). */
  get whenLabel(): string {
    const s = this.detail?.startDate, e = this.detail?.endDate || this.detail?.startDate;
    if (!s || !e) return '';
    const day = (iso: string) => { const [y, m, d] = iso.substring(0, 10).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const DAY = 86400000;
    const start = day(s), end = day(e);
    if (today < start) { const n = Math.round((start - today) / DAY); return n === 1 ? 'Starts tomorrow' : `In ${n} days`; }
    if (today > end) { const n = Math.round((today - end) / DAY); return n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`; }
    return `Day ${Math.round((today - start) / DAY) + 1} of ${Math.round((end - start) / DAY) + 1}`;
  }

  // ── Pass type filter (2026-12-06): search + kind ──
  ptSearch = '';
  ptKind: '' | PassTypeCategory = '';
  /** A stored list: stable identities for *ngFor. */
  readonly ptKinds: { value: '' | PassTypeCategory; label: string }[] = [
    { value: '', label: 'All' },
    { value: FESTIVAL, label: PASS_CATEGORY_LABELS[FESTIVAL] },
    { value: STAY, label: PASS_CATEGORY_LABELS[STAY] },
    { value: ADDON, label: PASS_CATEGORY_LABELS[ADDON] },
  ];

  /** Pass types after the search box and the kind chips (same objects, so rows keep their identity). */
  get shownPassTypes(): PassType[] {
    const all = this.detail?.passTypes || [];
    const s = this.ptSearch.trim().toLowerCase();
    return all.filter(pt => (!this.ptKind || pt.category === this.ptKind)
      && (!s || pt.name.toLowerCase().includes(s) || (pt.code || '').toLowerCase().includes(s) || (pt.externalCode || '').toLowerCase().includes(s)));
  }

  kindCount(kind: '' | PassTypeCategory): number {
    const all = this.detail?.passTypes || [];
    return kind ? all.filter(pt => pt.category === kind).length : all.length;
  }

  clearPtFilter() {
    this.ptSearch = '';
    this.ptKind = '';
  }

  trackKind(_: number, k: { value: string }): string {
    return k.value;
  }

  trackPassType(_: number, pt: PassType): string {
    return pt._id;
  }

  /** A setup page for this event: pick the event in the sidebar first. */
  goTo(path: string) {
    if (!this.detail) return;
    this.eventService.setActiveEvent(this.detail);
    this.router.navigate([path]);
  }

  // ── Venue boundary (Venue Map, story A2): drawn on the Venue Map, linked from here ──
  /** null = not known yet (or couldn't load). */
  hasBoundary: boolean | null = null;

  private async loadBoundaryStatus(eventId: string) {
    try {
      const res = await this.locationService.listAreas(eventId);
      this.hasBoundary = res.areas.some(a => a.kind === 'boundary');
    } catch {
      this.hasBoundary = null;
    }
  }

  // ── Staff list (STAFF_LIST_CONTEXT.md): managed on the Users page ──
  /** Everyone who works this event, incl. DEV/DIR/ADMIN; null = not known. */
  staffCount: number | null = null;

  private loadStaffCount(eventId: string) {
    this.adminService.getEventStaff(eventId).subscribe({
      next: (r) => this.staffCount = r.count,
      error: () => this.staffCount = null
    });
  }

  /** Users page, with this event picked, where people are added / removed. */
  openStaff() {
    if (!this.detail) return;
    this.eventService.setActiveEvent(this.detail);
    this.router.navigate(['/admin/user']);
  }

  /** Opens the Venue Map on this event, ready to draw (or show) the festival boundary. */
  openVenueMap() {
    if (!this.detail) return;
    this.eventService.setActiveEvent(this.detail);
    this.router.navigate(['/venue-map'], { queryParams: { draw: 'boundary' } });
  }

  // ── Sales system switch (I3 / I4): one event at a time, top roles ──
  savingSync = false;

  /** Asks first; switching on here switches it off on the other event (the server does that). */
  toggleSalesSync() {
    if (!this.detail || this.savingSync) return;
    const turnOn = !this.detail.salesSync;
    const current = turnOn ? this.eventService.events.value.find(e => e.salesSync && e._id !== this.detail!._id) : undefined;
    this.confirmationService.confirm(turnOn ? {
      title: 'Take sales system bookings into this event?',
      message: current
        ? `New and changed bookings from the sales system will come into "${this.detail.name}" instead of "${current.name}".`
        : `New and changed bookings from the sales system will come into "${this.detail.name}".`,
      confirmText: 'Switch on'
    } : {
      title: 'Stop sales system bookings?',
      message: `Bookings from the sales system will not be stored anywhere until another event is switched on. Bookings already here stay.`,
      confirmText: 'Switch off',
      danger: true
    }).subscribe(ok => {
      if (!ok || !this.detail) return;
      this.savingSync = true;
      this.eventService.updateEvent(this.detail._id, { salesSync: turnOn }).subscribe({
        next: () => {
          this.savingSync = false;
          this.detail!.salesSync = turnOn;
          this.notificationService.openSucessSnackBar(turnOn ? 'Sales system switched on for this event' : 'Sales system switched off');
          this.eventService.loadEvents();
        },
        error: (err) => {
          this.savingSync = false;
          this.notificationService.openErrorSnackBar(err?.error?.message || 'Could not change the sales system switch');
        }
      });
    });
  }

  enterEditMode() {
    if (!this.detail) return;
    this.editForm.setValue({
      name: this.detail.name,
      description: this.detail.description || '',
      startDate: this.detail.startDate ? this.detail.startDate.substring(0, 10) : '',
      endDate: this.detail.endDate ? this.detail.endDate.substring(0, 10) : '',
      status: this.detail.status,
      emailSubject: this.detail.ticketEmail?.subject || '',
      emailIntro: this.detail.ticketEmail?.intro || '',
      checkinSubject: this.detail.checkinEmail?.subject || '',
      checkinIntro: this.detail.checkinEmail?.intro || '',
      backupGateLimit: this.detail.backupGateLimit ?? 3
    });
    this.editMode = true;
  }

  // ── Ticket email wording (Email epic) — mirrors big-api's defaults ──

  get defaultEmailSubject(): string {
    const name = this.editForm.value.name || this.detail?.name || 'Bloom in Green';
    return `${name} Tickets - Order #{order_id}`;
  }

  get defaultEmailIntro(): string {
    const name = this.editForm.value.name || this.detail?.name || 'the festival';
    return `Here are your tickets to ${name}! We're thrilled to have you join us and to welcome you to the BiG community. `
      + 'If you have any questions, feel free to reach out. Enjoy the festival!';
  }

  get defaultCheckinSubject(): string {
    const name = this.editForm.value.name || this.detail?.name || 'Bloom in Green';
    return `${name}: fill in your festival details`;
  }

  get defaultCheckinIntro(): string {
    const name = this.editForm.value.name || this.detail?.name || 'the festival';
    return `Help us get you through the gate faster at ${name}! `
      + 'Please fill in the details for everyone on your booking before you arrive.';
  }

  get hasCustomCheckinWording(): boolean {
    return !!(this.detail?.checkinEmail?.subject || this.detail?.checkinEmail?.intro);
  }

  get hasCustomEmailWording(): boolean {
    return !!(this.detail?.ticketEmail?.subject || this.detail?.ticketEmail?.intro);
  }

  cancelEdit() {
    this.editMode = false;
  }

  /** B-052: an active event set to Draft / Archived asks first (Team Leads and Volunteers lose it). */
  save() {
    if (!this.detail || this.editForm.invalid || this.saving) return;
    const next = this.editForm.value.status;
    if (this.detail.status === 'active' && next && next !== 'active') {
      this.confirmationService.confirm({
        title: next === 'archived' ? 'Archive the active event?' : 'Move the active event back to Draft?',
        message: `"${this.detail.name}" is active. Team Leads and Volunteers lose access to it, and it leaves their event picker.`,
        confirmText: next === 'archived' ? 'Archive' : 'Set to Draft',
        danger: true
      }).subscribe(ok => { if (ok) this.doSave(); });
      return;
    }
    this.doSave();
  }

  private doSave() {
    if (!this.detail || this.saving) return;
    this.saving = true;
    const { name, description, startDate, endDate, status, emailSubject, emailIntro, checkinSubject, checkinIntro, backupGateLimit } = this.editForm.value;
    this.eventService.updateEvent(this.detail._id, {
      name: name!.trim(),
      description: description || '',
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      status: status || undefined,
      ticketEmail: { subject: (emailSubject || '').trim(), intro: (emailIntro || '').trim() },
      checkinEmail: { subject: (checkinSubject || '').trim(), intro: (checkinIntro || '').trim() },
      backupGateLimit: Number(backupGateLimit) || 3
    }).subscribe({
      next: () => {
        this.saving = false;
        this.editMode = false;
        this.notificationService.openSucessSnackBar('Event updated');
        this.loadDetail(this.detail!._id);
        this.eventService.loadEvents(); // refresh the shared selector list too — status may have changed
      },
      error: (err) => {
        this.saving = false;
        this.notificationService.openErrorSnackBar(err?.error?.message || 'Error saving event');
      }
    });
  }

  deleteEvent() {
    if (!this.detail) return;
    this.confirmationService.confirm({
      title: 'Delete event',
      message: `Delete "${this.detail.name}"? This cannot be undone.`,
      confirmText: 'Delete',
      danger: true,
    }).subscribe(confirmed => {
      if (!confirmed || !this.detail) return;
      this.eventService.deleteEvent(this.detail._id).subscribe({
        next: () => {
          this.notificationService.openSucessSnackBar('Event deleted');
          this.eventService.loadEvents();
          this.router.navigate(['/admin/events']);
        },
        error: (err) => this.notificationService.openErrorSnackBar(err?.error?.message || 'Error deleting event')
      });
    });
  }

  goBack() {
    this.router.navigate(['/admin/events']);
  }

  // ── Pass types ────────────────────────────────────────────

  /** The add / edit slide panel is open. */
  get passTypePanelOpen(): boolean {
    return this.addingPassType || this.editingPassTypeId !== null;
  }

  get passTypePanelTitle(): string {
    return this.addingPassType ? 'Add pass type' : 'Edit pass type';
  }

  /** The form the panel shows: the add form or the edit form. */
  get passTypePanelForm(): FormGroup {
    return this.addingPassType ? this.passTypeForm : this.editPassTypeForm;
  }

  closePassTypePanel() {
    this.cancelAddPassType();
    this.cancelEditPassType();
  }

  savePassTypePanel() {
    if (this.addingPassType) this.savePassType();
    else if (this.editingPassType) this.saveEditPassType(this.editingPassType);
  }

  startAddPassType() {
    this.cancelEditPassType();
    this.passTypeForm.reset({ name: '', category: FESTIVAL, code: '', beds: 1, externalCode: '' });
    this.addingPassType = true;
  }

  cancelAddPassType() {
    this.addingPassType = false;
  }

  savePassType() {
    if (!this.detail || this.passTypeForm.invalid || this.savingPassType) return;
    this.savingPassType = true;
    const { name, category, code, beds, externalCode } = this.passTypeForm.value;
    this.eventService.createPassType(this.detail._id, { name: name!.trim(), category: category!, code: code?.trim() || undefined, ...(externalCode?.trim() ? { externalCode: externalCode.trim() } : {}), ...(category === STAY ? { beds: bedsOf(beds) } : {}) }).subscribe({
      next: () => {
        this.savingPassType = false;
        this.addingPassType = false;
        this.notificationService.openSucessSnackBar('Pass type added');
        this.loadDetail(this.detail!._id);
      },
      error: (err) => {
        this.savingPassType = false;
        this.notificationService.openErrorSnackBar(err?.error?.message || 'Error adding pass type');
      }
    });
  }

  startEditPassType(pt: PassType) {
    this.cancelAddPassType();
    this.editingPassTypeId = pt._id;
    this.editingPassType = pt;
    this.editPassTypeForm.setValue({ name: pt.name, category: pt.category, code: pt.code || '', beds: pt.beds || 1, externalCode: pt.externalCode || '' });
  }

  cancelEditPassType() {
    this.editingPassTypeId = null;
    this.editingPassType = null;
  }

  saveEditPassType(pt: PassType) {
    if (!this.detail || this.editPassTypeForm.invalid || this.savingPassType) return;
    this.savingPassType = true;
    const { name, category, code, beds, externalCode } = this.editPassTypeForm.value;
    this.eventService.updatePassType(this.detail._id, pt._id, { name: name!.trim(), category: category!, code: code?.trim() || '', externalCode: externalCode?.trim() || '', ...(category === STAY ? { beds: bedsOf(beds) } : {}) }).subscribe({
      next: () => {
        this.savingPassType = false;
        this.cancelEditPassType();
        this.notificationService.openSucessSnackBar('Pass type updated');
        this.loadDetail(this.detail!._id);
      },
      error: (err) => {
        this.savingPassType = false;
        this.notificationService.openErrorSnackBar(err?.error?.message || 'Error updating pass type');
      }
    });
  }

  deletePassType(pt: PassType) {
    if (!this.detail) return;
    this.confirmationService.confirm({
      title: 'Delete pass type',
      message: `Delete pass type "${pt.name}"?`,
      confirmText: 'Delete',
      danger: true,
    }).subscribe(confirmed => {
      if (!confirmed || !this.detail) return;
      this.eventService.deletePassType(this.detail._id, pt._id).subscribe({
        next: () => {
          this.notificationService.openSucessSnackBar('Pass type deleted');
          this.loadDetail(this.detail!._id);
        },
        error: (err) => this.notificationService.openErrorSnackBar(err?.error?.message || 'Error deleting pass type')
      });
    });
  }
}
