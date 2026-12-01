import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subscription, debounceTime, distinctUntilChanged, filter, firstValueFrom } from 'rxjs';
import { ConnectionService } from '../../core/offline/connection.service';
import { OfflineQueueService } from '../../core/offline/offline-queue.service';
import { DESK_KIND } from '../hospitality.service';
import { DeskList, decideStaff, deskStateOf, expectedOf, guestOutcomeOf, openMealOf, resolveDeskQr } from '../desk-offline';
import { EventService } from '../../core/event.service';
import { NotificationService } from '../../core/notification.service';
import { GateFeedbackService } from '../../core/gate-feedback.service';
import { EventItem } from '../../models/event.model';
import { BoxOfficeQrscannerPopupComponent, QrScannerData } from '../../box-office/registration/qrscanner-popup/qrscanner-popup.component';
import { localDate, localTime } from '../../workshops/planner.utils';
import { HospitalityService } from '../hospitality.service';
import { StaffBandService } from '../../core/staff-band.service';
import { DeskDecision, DeskExpected, DeskState, GuestOutcome, MealKey, MEALS, ScanOutcome, SLOT_LABELS } from '../hospitality.model';
import { ExpectedPick } from '../expected-list/expected-list.component';

const REFRESH_MS = 30 * 1000;
const REASONS = ['Arrived late', 'TL confirmed by phone', 'Off-site duty', 'New joiner'];
const DECISION_LABELS: Record<DeskDecision, string> = {
  served: 'Marked', served_flagged: 'Served', refused: 'Refused', blocked: 'Blocked', extra: 'Extra plate'
};

/**
 * Hospitality › Serving desk (H2, layout as mocks/mock-hospitality.html):
 * scan a staff meal QR, or tap a name in the Expected list (B-009 / B-014,
 * 1.62.0 — the old search box is gone), then serve in the slide panel. Marked →
 * served at once; not marked → serve with a reason or refuse; already ate →
 * block or allow an extra plate. Only while a meal is open. HospitalityGuard;
 * the server checks too.
 */
@Component({
  selector: 'app-hospitality-desk',
  templateUrl: './hospitality-desk.component.html',
  styleUrls: ['./hospitality-desk.component.css']
})
export class HospitalityDeskComponent implements OnInit, OnDestroy {
  event: EventItem | null = null;
  desk: DeskState | null = null;
  loading = false;
  loadError = '';
  busy = false;

  outcome: ScanOutcome | null = null;
  /** The last decision made on the current card (shown on it after Serve / Refuse / Block / Extra). */
  done: string = '';
  reason = '';
  otherReason = '';
  /** Guest card (H3): plates to hand out now. */
  gVeg = 0;
  gNonVeg = 0;
  /** "Guest pass" for a walk-in. */
  walkOpen = false;
  walk = { name: '', note: '', veg: 1, nonVeg: 0 };
  /** H5: Replace band needs a reason first. */
  bandReasonOpen = false;
  bandReason = '';
  /** "Expected for <meal>" list (1.47.0). */
  expected: DeskExpected | null = null;
  expDate = '';
  expMeal: MealKey | null = null;
  readonly expMeals = MEALS.map(m => ({ key: m.key, label: m.label }));
  private expSeq = 0;
  readonly reasons = REASONS;
  readonly decisionLabels = DECISION_LABELS;

  private sub = new Subscription();
  private timer: any;

  // ── PWA Phase 3 (P3-4): the desk offline ──
  /** The desk list saved on this phone (Hospitality desk team). */
  deskList: DeskList | null = null;
  /** The desk on screen is built from the saved list (offline), as of this time. */
  deskAsOf: Date | null = null;
  /** The card's action was saved on this phone (sent when back online). */
  saved = false;

  constructor(
    private events: EventService,
    private hospitality: HospitalityService,
    private notify: NotificationService,
    private gate: GateFeedbackService,
    private dialog: MatDialog,
    private staffBands: StaffBandService,
    private connection: ConnectionService,
    private queue: OfflineQueueService
  ) {}

  get offline(): boolean { return this.connection.state === 'offline'; }

  /** Meal Passes valid for the open meal on the saved desk list. */
  get guestCount(): number {
    const m = this.deskList && openMealOf(this.deskList);
    return m ? m.guests.length : 0;
  }

  ngOnInit() {
    this.sub.add(this.events.activeEvent.subscribe(ev => {
      const changed = ev?._id !== this.event?._id;
      this.event = ev;
      if (changed) { this.outcome = null; this.load(); }
    }));
    this.timer = setInterval(() => { if (!this.busy) this.load(); }, REFRESH_MS);
    // Offline: the desk follows this phone's saved actions; once sent, the server's desk.
    this.sub.add(this.queue.pending$.subscribe(() => { if (this.deskAsOf) this.useDeskList(); }));
    this.sub.add(this.queue.results$.pipe(filter(r => r.op.kind === DESK_KIND), debounceTime(500)).subscribe(() => this.load()));
    this.sub.add(this.connection.state$.pipe(distinctUntilChanged()).subscribe(s => {
      if (s === 'offline') { if (this.desk) this.useDeskList(); } else if (this.deskAsOf) this.load();
    }));
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
    clearInterval(this.timer);
  }

  async load() {
    if (!this.event) { this.desk = null; return; }
    if (this.offline) { await this.useDeskList(); return; }
    this.loading = !this.desk;
    this.loadError = '';
    try {
      const [desk] = await Promise.all([this.hospitality.getDesk(this.event._id), this.loadExpected()]);
      this.desk = desk;
      this.deskAsOf = null;
      this.loadDeskList();
    } catch (err: any) {
      // No answer: the desk from the list saved on this phone (P3-4).
      if (!err?.status && await this.useDeskList()) return;
      this.loadError = err?.error?.message || 'Could not load the serving desk.';
    } finally {
      this.loading = false;
    }
  }

  /** P3-4: the desk list for offline serving (saved; refreshed with each online load). */
  private async loadDeskList(): Promise<void> {
    if (!this.event) return;
    try {
      this.deskList = (await firstValueFrom(this.hospitality.deskList(this.event._id))).data;
    } catch { /* keep what we have */ }
  }

  /** P3-4: build the desk + Expected list from the saved desk list. False = nothing saved. */
  private async useDeskList(): Promise<boolean> {
    if (!this.event) return false;
    if (!this.deskList) await this.loadDeskList();
    const list = this.deskList;
    if (!list) {
      this.desk = null;
      this.loadError = 'Serving desk not available offline yet. Open it once while online and it will be saved on this phone.';
      return false;
    }
    const now = new Date();
    const pending = this.hospitality.pendingDesk(this.event._id);
    this.loadError = '';
    this.desk = deskStateOf(list, now, pending);
    const meal = openMealOf(list, now) || list.meals.find(m => new Date(m.end) > now) || null;
    this.expected = meal ? expectedOf(list, meal, now, pending) : { meal: null, next: this.desk.next };
    this.deskAsOf = new Date(list.asOf);
    return true;
  }

  time(iso: string): string { return localTime(new Date(iso)); }

  // ── Expected list (1.47.0) ─────────────────────────────────
  /** A picked day + meal; null = the desk's own meal (open, else next today). */
  get expPicked(): boolean { return !!this.expMeal; }
  pickExpected() {
    if (!this.expMeal) this.expMeal = this.desk?.open?.meal || 'lunch';
    this.loadExpected();
  }
  resetExpected() { this.expMeal = null; this.expDate = ''; this.loadExpected(); }
  /** The day the list is for: the picked one, else the desk's meal day, else today. */
  get expDay(): string { return this.expDate || this.expected?.meal?.date || localDate(new Date()); }
  get expIsToday(): boolean { return this.expDay === localDate(new Date()); }
  get expDayLabel(): string {
    return new Date(this.expDay + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }
  /** ‹ / › on the day stepper (same as Report): picks that day, keeping the meal. */
  shiftExpDay(n: number) {
    const d = new Date(this.expDay + 'T00:00:00');
    d.setDate(d.getDate() + n);
    this.expDate = localDate(d);
    this.pickExpected();
  }
  async loadExpected() {
    if (!this.event) return;
    const seq = ++this.expSeq;
    const r = await this.hospitality.getDeskExpected(this.event._id, this.expMeal ? (this.expDate || undefined) : undefined, this.expMeal || undefined).catch(() => null);
    if (seq === this.expSeq) this.expected = r;
  }
  trackMealChip = (_: number, m: { key: string }) => m.key;
  trackLog = (_: number, r: { _id: string }) => r._id;

  /** B-015: the meal on show — the picked one, else the desk's own meal. */
  get shownMeal(): MealKey | null { return this.expMeal || this.expected?.meal?.meal || null; }

  /** B-014: names can be tapped only while the list shows the meal that is open now. */
  get listPickable(): boolean {
    const o = this.desk?.open, m = this.expected?.meal;
    return !!o && !!m && m.status === 'open' && m.meal === o.meal && m.date === o.date;
  }

  /**
   * A tapped row opens the person's card only (user, 2026-11-18: a tap must
   * never serve by mistake). A marked person comes back "ready" with a Serve
   * button; a guest's Meal Pass already waits for Serve. Scanning still serves at once.
   */
  onPicked(p: ExpectedPick) {
    if (!this.listPickable) return;
    this.walkOpen = false;
    this.check(p.kind === 'guest' ? { pass: p.id } : { user: p.id, preview: true });
  }

  /** "Serve" on a ready card: the real check — the server looks at attendance and plates again. */
  serveReady() {
    const o = this.outcome;
    if (o?.result !== 'ready') return;
    this.check({ user: o.person._id });
  }

  get closesIn(): string {
    const o = this.desk?.open;
    if (!o) return '';
    const min = Math.max(0, Math.round((new Date(o.end).getTime() - Date.now()) / 60000));
    return min >= 60 ? `closes in ${Math.floor(min / 60)} h ${min % 60} min` : `closes in ${min} min`;
  }
  get slotText(): string {
    return this.outcome?.result === 'flag' ? SLOT_LABELS[this.outcome.slot].toLowerCase() : '';
  }
  get chosenReason(): string {
    return this.reason === 'Other' ? this.otherReason.trim() : this.reason;
  }

  /** H5: link the scanned band to the staff member on the card (or replace theirs). */
  async linkBand(replace = false) {
    const o = this.staffOutcome;
    if (!o || !this.event || this.busy) return;
    if (replace && !this.bandReason.trim()) { this.bandReasonOpen = true; return; }
    this.gate.unlock();
    const raw = await this.staffBands.scan(replace ? `Replace band: ${o.person.name}` : `Link band: ${o.person.name}`);
    if (!raw) return;
    this.busy = true;
    try {
      const r = replace
        ? await this.staffBands.replace(o.person._id, this.event._id, raw, this.bandReason.trim())
        : await this.staffBands.link(o.person._id, this.event._id, raw);
      o.person.band = r.band.code;
      this.bandReasonOpen = false;
      this.bandReason = '';
      this.gate.found();
      this.notify.openSucessSnackBar(replace ? 'Band replaced' : 'Band linked — they can scan it at the desk now');
    } catch (err: any) {
      this.gate.notFound();
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not save the band.');
    } finally {
      this.busy = false;
    }
  }

  scanQr() {
    if (!this.desk?.open) return;
    this.gate.unlock();
    const data: QrScannerData = { mode: 'raw', title: 'Serving desk: Scan staff QR' };
    this.dialog.open(BoxOfficeQrscannerPopupComponent, { width: '90%', maxWidth: '480px', data })
      .afterClosed().pipe(filter((raw): raw is string => typeof raw === 'string' && !!raw))
      .subscribe(raw => this.check({ qr: raw }));
  }

  /** Scan or pick → the server says served / flag / duplicate. */
  async check(who: { qr?: string; user?: string; pass?: string; preview?: boolean }) {
    if (!this.event || this.busy) return;
    if (this.offline) return this.offlineCheck(who);
    this.saved = false;
    this.gate.unlock();
    this.busy = true;
    this.bandReasonOpen = false;
    this.bandReason = '';
    this.done = '';
    this.reason = '';
    this.otherReason = '';
    this.notStaff = '';
    try {
      this.outcome = await this.hospitality.scan(this.event._id, who);
      if (this.outcome.result === 'guest') this.prepareGuest(this.outcome);
      // A tapped name that is ready makes no sound — the sound comes with Serve
      if (this.outcome.result === 'ready') { /* no sound */ }
      else if (this.outcome.result === 'served' || (this.outcome.result === 'guest' && this.guestHasPlates)) this.gate.found(); else this.gate.notFound();
      await this.load();
    } catch (err: any) {
      this.outcome = null;
      // No answer: decide on this phone and save it (P3-4).
      if (!err?.status && this.deskList) { this.busy = false; return this.offlineCheck(who); }
      // Staff list (R2): someone not on the event's staff is refused — a clear card, not an error.
      if (err?.error?.state === 'not_staff') {
        this.notStaff = err.error.message;
        this.gate.notFound();
        return;
      }
      if (err?.status === 404 || err?.status === 409) this.gate.notFound(); else this.gate.error();
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not check this person.');
    } finally {
      this.busy = false;
    }
  }

  async decide(decision: 'serve' | 'refuse' | 'block' | 'extra') {
    const o = this.staffOutcome;
    if (!o || !this.event || this.busy) return;
    if (decision === 'serve' && !this.chosenReason) return;
    if (this.offline) {
      const reason = decision === 'serve' || decision === 'refuse' ? this.chosenReason : '';
      if (await this.saveDesk('decide', { user: o.person._id, decision, ...(reason ? { reason } : {}) }, `Desk: ${o.person.name} — ${DECISION_LABELS[decision === 'serve' ? 'served_flagged' : decision === 'refuse' ? 'refused' : decision === 'block' ? 'blocked' : 'extra']}`)) {
        this.done = DECISION_LABELS[decision === 'serve' ? 'served_flagged' : decision === 'refuse' ? 'refused' : decision === 'block' ? 'blocked' : 'extra'];
        if (decision === 'serve' || decision === 'extra') this.gate.found();
      }
      return;
    }
    this.busy = true;
    try {
      const r = await this.hospitality.decide(this.event._id, o.person._id, decision, decision === 'serve' || decision === 'refuse' ? this.chosenReason : undefined);
      this.done = DECISION_LABELS[r.decision];
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not save that.');
    } finally {
      this.busy = false;
    }
  }

  /** Staff list (R2): "<name> is not on the staff list for <event>" — the desk refuses them. */
  notStaff = '';

  clear() {
    this.saved = false;
    this.outcome = null;
    this.notStaff = '';
    this.done = '';
    this.bandReasonOpen = false;
    this.bandReason = '';
  }

  // ── the slide panel (B-014) ──
  get panelOpen(): boolean { return !!this.outcome || !!this.notStaff || this.walkOpen; }
  get panelTitle(): string {
    const o = this.outcome;
    if (o) return o.result === 'guest' ? o.guest.name : o.person.name;
    return this.notStaff ? 'No meal' : this.walkOpen ? 'Walk-in guest' : '';
  }
  get panelSubtitle(): string {
    const o = this.outcome;
    if (o) return o.result === 'guest' ? 'Guest · Meal Pass' : `${o.person.role} · ${o.person.department?.name || 'No department'}`;
    return this.notStaff ? 'Not on the staff list' : this.walkOpen ? `Guest pass for ${this.desk?.open?.label || 'this meal'}` : '';
  }
  get panelIcon(): string {
    if (this.outcome?.result === 'guest' || (!this.outcome && this.walkOpen)) return 'confirmation_number';
    return this.notStaff ? 'block' : 'restaurant';
  }

  /** Closing the panel = ready for the next person. */
  closePanel() {
    this.clear();
    this.walkOpen = false;
  }

  /** At a busy desk: close this card and open the scanner straight away. */
  nextPerson() {
    this.closePanel();
    this.scanQr();
  }

  /** The staff result card (served / flag / duplicate), or null for a guest. */
  get staffOutcome(): Exclude<ScanOutcome, GuestOutcome> | null {
    return this.outcome && this.outcome.result !== 'guest' ? this.outcome : null;
  }

  // ── guests (H3) ──
  get guest(): GuestOutcome | null { return this.outcome?.result === 'guest' ? this.outcome : null; }
  get guestHasPlates(): boolean { const g = this.guest; return !!g && g.left.veg + g.left.nonVeg > 0; }

  /** Suggest all the plates left for this meal. */
  private prepareGuest(g: GuestOutcome) {
    this.gVeg = g.left.veg;
    this.gNonVeg = g.left.nonVeg;
  }
  stepGuest(field: 'gVeg' | 'gNonVeg', by: number) { this[field] = Math.max(0, Math.min(50, this[field] + by)); }

  /** Serve the chosen plates; past the pass's plates only with extra (the "Allow" answer). */
  async serveGuest(extra = false) {
    const g = this.guest;
    if (!g || !this.event || this.busy || this.gVeg + this.gNonVeg < 1) return;
    if (this.offline) {
      const plates = this.gVeg + this.gNonVeg;
      if (await this.saveDesk('serve-pass', { pass: g.pass._id, veg: this.gVeg, nonVeg: this.gNonVeg, ...(extra ? { extra: true } : {}) }, `Desk: ${g.guest.name} — ${plates} plate${plates === 1 ? '' : 's'}`)) {
        this.refreshGuest(g.pass._id);
        this.done = extra ? 'Extra plates' : `${plates} plate${plates === 1 ? '' : 's'} served`;
        this.gate.found();
      }
      return;
    }
    this.busy = true;
    try {
      const r = await this.hospitality.servePass(this.event._id, g.pass._id, { veg: this.gVeg, nonVeg: this.gNonVeg, extra });
      this.outcome = r;
      this.done = r.decision === 'extra' ? 'Extra plates' : `${this.gVeg + this.gNonVeg} plate${this.gVeg + this.gNonVeg === 1 ? '' : 's'} served`;
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not serve this guest.');
    } finally {
      this.busy = false;
    }
  }

  async blockGuest() {
    const g = this.guest;
    if (!g || !this.event || this.busy) return;
    if (this.offline) {
      if (await this.saveDesk('serve-pass', { pass: g.pass._id, block: true }, `Desk: ${g.guest.name} — blocked`)) { this.refreshGuest(g.pass._id); this.done = 'Blocked'; }
      return;
    }
    this.busy = true;
    try {
      this.outcome = await this.hospitality.servePass(this.event._id, g.pass._id, { block: true });
      this.done = 'Blocked';
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not save that.');
    } finally {
      this.busy = false;
    }
  }

  // ── PWA Phase 3 (P3-4): offline ────────────────────────────

  /** Same checks as the server, on this phone's desk list; a plate handed out is saved to send later. */
  private async offlineCheck(who: { qr?: string; user?: string; pass?: string; preview?: boolean }) {
    this.gate.unlock();
    this.done = ''; this.reason = ''; this.otherReason = ''; this.notStaff = ''; this.saved = false;
    this.bandReasonOpen = false; this.bandReason = '';
    const list = this.deskList;
    const meal = list && openMealOf(list);
    if (!list || !this.event) { this.gate.error(); this.notify.openErrorSnackBar('Serving desk not available offline yet. Open it once while online.'); return; }
    if (!meal) { this.gate.notFound(); this.notify.openErrorSnackBar('The Mess Hall is closed — serving only works while a meal is open'); return; }
    const pending = this.hospitality.pendingDesk(this.event._id);
    let staff = null;
    if (who.pass) {
      const g = meal.guests.find(x => x.passId === who.pass);
      if (!g) { this.gate.notFound(); this.notify.openErrorSnackBar('This Meal Pass is not valid for this meal'); return; }
      this.outcome = guestOutcomeOf(meal, g, pending);
      this.prepareGuest(this.outcome);
      if (this.guestHasPlates) this.gate.found(); else this.gate.notFound();
      return;
    }
    if (who.qr) {
      const r = resolveDeskQr(who.qr, list, meal);
      if (r.error) { this.outcome = null; this.gate.notFound(); this.notify.openErrorSnackBar(r.error); return; }
      if (r.guest) {
        this.outcome = guestOutcomeOf(meal, r.guest, pending);
        this.prepareGuest(this.outcome);
        if (this.guestHasPlates) this.gate.found(); else this.gate.notFound();
        return;
      }
      staff = r.staff!;
    } else {
      staff = list.staff.find(s => s._id === who.user) || null;
      if (!staff) { this.outcome = null; this.notStaff = 'Not on the staff list on this phone'; this.gate.notFound(); return; }
    }
    const out = decideStaff(list, meal, staff, pending, !!who.preview && !!who.user && !who.qr);
    if (out.result === 'served') {
      // The meal QR / band goes too, so the server checks it when this arrives.
      if (!await this.saveDesk('scan', { user: staff._id, ...(who.qr ? { qr: who.qr } : {}) }, `Desk: ${staff.name} — served`)) return;
      this.gate.found();
    } else if (out.result !== 'ready') {
      this.gate.notFound();
    }
    this.outcome = out;
  }

  /** Save a desk action on this phone; true when saved. */
  private async saveDesk(route: 'scan' | 'decide' | 'serve-pass', body: Record<string, unknown>, label: string): Promise<boolean> {
    if (!this.event) return false;
    this.busy = true;
    try {
      await this.hospitality.queueDesk(route, { event: this.event._id, ...body }, label);
      this.saved = true;
      await this.useDeskList();
      return true;
    } catch {
      this.gate.error();
      this.notify.openErrorSnackBar('Could not save this on the phone. Try again when online.');
      return false;
    } finally {
      this.busy = false;
    }
  }

  /** The guest card again, with the plates just saved. */
  private refreshGuest(passId: string) {
    const list = this.deskList, meal = list && openMealOf(list);
    const g = meal?.guests.find(x => x.passId === passId);
    if (meal && g && this.event) this.outcome = guestOutcomeOf(meal, g, this.hospitality.pendingDesk(this.event._id));
  }

  openWalkIn() {
    if (!this.desk?.open) return;
    this.clear();
    this.walk = { name: '', note: '', veg: 1, nonVeg: 0 };
    this.walkOpen = true;
  }
  stepWalk(field: 'veg' | 'nonVeg', by: number) { this.walk[field] = Math.max(0, Math.min(50, this.walk[field] + by)); }

  /** A One Meal pass for the open meal, then straight to the guest card. */
  async submitWalkIn() {
    const w = this.walk;
    if (!this.event || this.busy || !w.name.trim() || w.veg + w.nonVeg < 1) return;
    this.busy = true;
    try {
      const g = await this.hospitality.walkIn(this.event._id, { name: w.name.trim(), note: w.note.trim(), vegPlates: w.veg, nonVegPlates: w.nonVeg });
      // The panel stays open and swaps to the new guest's card
      this.walkOpen = false;
      this.done = '';
      this.outcome = g;
      this.prepareGuest(g);
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not issue the guest pass.');
    } finally {
      this.busy = false;
    }
  }

  async closeMess() {
    const o = this.desk?.open;
    if (!o || !this.event || this.busy) return;
    this.busy = true;
    try {
      await this.hospitality.close({ event: this.event._id, date: o.date, meal: o.meal });
      this.outcome = null;
      this.notify.openSucessSnackBar('Mess Hall closed — staff notified');
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not close the Mess Hall.');
    } finally {
      this.busy = false;
    }
  }

  async notifyTls() {
    if (!this.event || this.busy) return;
    this.busy = true;
    try {
      const r = await this.hospitality.notifyFlaggedTls(this.event._id);
      this.notify.openSucessSnackBar(r.tls
        ? `${r.people} ${r.people === 1 ? 'person' : 'people'} reported to ${r.tls} Team Lead${r.tls === 1 ? '' : 's'} (a Task on their Billboard)`
        : 'Nobody new to report');
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not notify the Team Leads.');
    } finally {
      this.busy = false;
    }
  }
}
