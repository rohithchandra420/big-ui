import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { Cached, OfflineCacheService } from '../core/offline/offline-cache.service';
import { OfflineQueueService } from '../core/offline/offline-queue.service';
import { QueuedOp } from '../core/offline/offline-store.service';
import { DeskList, PendingDeskAction } from './desk-offline';
import { environment } from '../../environments/environment';
import { DeskDecision, DeskExpected, DeskGuestHit, MealKey, DeskPerson, DeskState, Guest, GuestOutcome, GuestPass, FiguresInput, MealDay, MealRef, MessDay, MessReport, MessSetup, MessSetupInput, PassCard, PassInput, ScanOutcome, ServedRow, StayChangeInput, StayItem, StayOverview, StayPerson, StayNightTable, StayTypeItem, UnitInput, Gender } from './hospitality.model';

/** Hospitality (H1): the mess plan, the day's meals, kitchen count and alerts. */
@Injectable({ providedIn: 'root' })
export class HospitalityService {
  private url = environment.URL + '/hospitality';

  constructor(private http: HttpClient, private cache: OfflineCacheService, private queue: OfflineQueueService) {}

  getSetup(eventId: string): Promise<MessSetup> {
    return firstValueFrom(this.http.get<MessSetup>(this.url + '/setup', { params: { event: eventId } }));
  }
  saveSetup(data: MessSetupInput): Promise<{ plan: MessSetup['plan'] }> {
    return firstValueFrom(this.http.put<{ plan: MessSetup['plan'] }>(this.url + '/setup', data));
  }

  getDay(eventId: string, date?: string): Promise<MessDay> {
    const params: Record<string, string> = { event: eventId };
    if (date) params['date'] = date;
    return firstValueFrom(this.http.get<MessDay>(this.url + '/day', { params }));
  }

  setMealTime(ref: MealRef, start: string): Promise<MealDay> {
    return firstValueFrom(this.http.patch<MealDay>(this.url + '/meals', { ...ref, start }));
  }
  resetMealTime(ref: MealRef): Promise<MealDay> {
    return firstValueFrom(this.http.patch<MealDay>(this.url + '/meals', { ...ref, reset: true }));
  }
  close(ref: MealRef): Promise<MealDay> {
    return firstValueFrom(this.http.post<MealDay>(this.url + '/meals/close', ref));
  }
  reopen(ref: MealRef): Promise<MealDay> {
    return firstValueFrom(this.http.post<MealDay>(this.url + '/meals/reopen', ref));
  }
  /** B-019: `nums` = the Veg / Non-veg numbers the person settled on (the server's expected count when left out). */
  sendCount(ref: MealRef, nums?: { veg: number; nonVeg: number }): Promise<MealDay> {
    return firstValueFrom(this.http.post<MealDay>(this.url + '/meals/count', nums ? { ...ref, ...nums } : ref));
  }
  remindTls(ref: MealRef): Promise<{ tls: number; delivered: number }> {
    return firstValueFrom(this.http.post<{ tls: number; delivered: number }>(this.url + '/remind-tls', ref));
  }
  // ── Serving desk (H2) ──
  getDesk(eventId: string): Promise<DeskState> {
    return firstValueFrom(this.http.get<DeskState>(this.url + '/desk', { params: { event: eventId } }));
  }
  /** Who is behind a meal's expected number: the desk's meal (open, else next today), or a picked day + meal. */
  getDeskExpected(eventId: string, date?: string, meal?: MealKey): Promise<DeskExpected> {
    const params: Record<string, string> = { event: eventId };
    if (meal) { params['meal'] = meal; if (date) params['date'] = date; }
    return firstValueFrom(this.http.get<DeskExpected>(this.url + '/desk/expected', { params }));
  }
  /** Staff by name / email, and guests with a pass valid for the open meal. */
  searchStaff(eventId: string, q: string): Promise<{ people: DeskPerson[]; guests: DeskGuestHit[] }> {
    return firstValueFrom(this.http.get<{ people: DeskPerson[]; guests: DeskGuestHit[] }>(this.url + '/staff', { params: { event: eventId, q } }));
  }
  /** `preview` (with `user`): a tapped name — look only; a marked person comes back "ready", nothing is recorded. */
  scan(eventId: string, who: { qr?: string; user?: string; pass?: string; preview?: boolean }): Promise<ScanOutcome> {
    return firstValueFrom(this.http.post<ScanOutcome>(this.url + '/desk/scan', { event: eventId, ...who }));
  }
  decide(eventId: string, user: string, decision: 'serve' | 'refuse' | 'block' | 'extra', reason?: string): Promise<{ decision: DeskDecision; person: DeskPerson }> {
    return firstValueFrom(this.http.post<{ decision: DeskDecision; person: DeskPerson }>(this.url + '/desk/decide', { event: eventId, user, decision, ...(reason ? { reason } : {}) }));
  }
  notifyFlaggedTls(eventId: string): Promise<{ tls: number; people: number; delivered: number }> {
    return firstValueFrom(this.http.post<{ tls: number; people: number; delivered: number }>(this.url + '/desk/notify-tls', { event: eventId }));
  }

  // ── Guests and Meal Passes (H3) ──
  getGuests(eventId: string): Promise<{ today: string; guests: Guest[] }> {
    return firstValueFrom(this.http.get<{ today: string; guests: Guest[] }>(this.url + '/guests', { params: { event: eventId } }));
  }
  addGuest(eventId: string, data: { name: string; phone?: string; note?: string; gender?: string | null }): Promise<Guest> {
    return firstValueFrom(this.http.post<Guest>(this.url + '/guests', { event: eventId, ...data }));
  }
  updateGuest(id: string, data: { name?: string; phone?: string; note?: string; gender?: string | null }): Promise<Guest> {
    return firstValueFrom(this.http.patch<Guest>(`${this.url}/guests/${id}`, data));
  }
  deleteGuest(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/guests/${id}`));
  }
  issuePass(guestId: string, data: PassInput): Promise<GuestPass> {
    return firstValueFrom(this.http.post<GuestPass>(`${this.url}/guests/${guestId}/passes`, data));
  }
  revokePass(id: string): Promise<GuestPass> {
    return firstValueFrom(this.http.post<GuestPass>(`${this.url}/passes/${id}/revoke`, {}));
  }
  passCard(id: string): Promise<PassCard> {
    return firstValueFrom(this.http.get<PassCard>(`${this.url}/passes/${id}/qr`));
  }
  servePass(eventId: string, pass: string, body: { veg?: number; nonVeg?: number; extra?: boolean; block?: boolean }): Promise<GuestOutcome> {
    return firstValueFrom(this.http.post<GuestOutcome>(this.url + '/desk/serve-pass', { event: eventId, pass, ...body }));
  }
  walkIn(eventId: string, data: { name: string; note?: string; vegPlates: number; nonVegPlates: number }): Promise<GuestOutcome> {
    return firstValueFrom(this.http.post<GuestOutcome>(this.url + '/desk/walk-in', { event: eventId, ...data }));
  }

  // ── Daily report (H4) ──
  getReport(eventId: string, q: { from: string; to?: string; department?: string | null }): Promise<MessReport> {
    return firstValueFrom(this.http.get<MessReport>(this.url + '/report', { params: this.reportParams(eventId, q) }));
  }
  getServedList(eventId: string, q: { from: string; to?: string; department?: string | null }): Promise<{ rows: ServedRow[] }> {
    return firstValueFrom(this.http.get<{ rows: ServedRow[] }>(this.url + '/report/served', { params: this.reportParams(eventId, q) }));
  }
  saveFigures(ref: MealRef, data: FiguresInput): Promise<{ ok: boolean }> {
    return firstValueFrom(this.http.put<{ ok: boolean }>(this.url + '/meals/figures', { ...ref, ...data }));
  }
  private reportParams(eventId: string, q: { from: string; to?: string; department?: string | null }): Record<string, string> {
    const p: Record<string, string> = { event: eventId, from: q.from };
    if (q.to) p['to'] = q.to;
    if (q.department) p['department'] = q.department;
    return p;
  }

  // ── Stay (H6) ──
  getStay(eventId: string, from?: string, to?: string, night?: string): Promise<StayOverview> {
    const params: Record<string, string> = { event: eventId };
    if (night) params['night'] = night;
    if (from) params['from'] = from;
    if (to) params['to'] = to;
    return firstValueFrom(this.http.get<StayOverview>(this.url + '/stay', { params }));
  }
  addStayType(eventId: string, data: { name: string; icon?: string }): Promise<StayTypeItem> {
    return firstValueFrom(this.http.post<StayTypeItem>(this.url + '/stay/types', { event: eventId, ...data }));
  }
  updateStayType(id: string, data: { name?: string; icon?: string }): Promise<StayTypeItem> {
    return firstValueFrom(this.http.patch<StayTypeItem>(this.url + '/stay/types/' + id, data));
  }
  deleteStayType(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(this.url + '/stay/types/' + id));
  }
  addUnit(eventId: string, data: UnitInput): Promise<{ _id: string; name: string }> {
    return firstValueFrom(this.http.post<{ _id: string; name: string }>(this.url + '/stay/units', { event: eventId, ...data }));
  }
  addUnits(eventId: string, data: UnitInput & { prefix: string; start: number; count: number; pad?: number }): Promise<{ created: number; first: string; last: string }> {
    return firstValueFrom(this.http.post<{ created: number; first: string; last: string }>(this.url + '/stay/units/batch', { event: eventId, ...data }));
  }
  updateUnit(id: string, data: UnitInput): Promise<unknown> {
    return firstValueFrom(this.http.patch(this.url + '/stay/units/' + id, data));
  }
  deleteUnit(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(this.url + '/stay/units/' + id));
  }
  /** B-017: with `night`, staff who join after that night are left out. */
  searchStayPeople(eventId: string, q: string, night?: string): Promise<{ people: StayPerson[] }> {
    return firstValueFrom(this.http.get<{ people: StayPerson[] }>(this.url + '/stay/people', { params: { event: eventId, q, ...(night ? { night } : {}) } }));
  }
  /** B-021: everyone who may need a bed that night, with their stay status. */
  getStayNight(eventId: string, date: string): Promise<StayNightTable> {
    return firstValueFrom(this.http.get<StayNightTable>(this.url + '/stay/night', { params: { event: eventId, date } }));
  }
  addStay(eventId: string, data: { unit: string; kind: 'staff' | 'guest'; person: string; from: string; to: string; gender?: Gender | null; people?: number; confirmGender?: boolean; replace?: string[]; note?: string }): Promise<StayItem> {
    return firstValueFrom(this.http.post<StayItem>(this.url + '/stay/stays', { event: eventId, ...data }));
  }
  updateStay(id: string, data: { unit?: string; from?: string; to?: string; confirmGender?: boolean; note?: string }): Promise<StayItem> {
    return firstValueFrom(this.http.patch<StayItem>(this.url + '/stay/stays/' + id, data));
  }
  /** Change stay: another unit, other dates, or only some nights in another unit. */
  changeStay(id: string, data: StayChangeInput): Promise<StayItem> {
    return firstValueFrom(this.http.post<StayItem>(this.url + '/stay/stays/' + id + '/change', data));
  }
  cancelStay(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(this.url + '/stay/stays/' + id));
  }
  moveStay(id: string, which: 'move-in' | 'move-out', undo = false, freeBed = false): Promise<StayItem> {
    return firstValueFrom(this.http.post<StayItem>(this.url + '/stay/stays/' + id + '/' + which, { undo, ...(freeBed ? { freeBed } : {}) }));
  }

  sendAlert(eventId: string, message: string): Promise<{ recipients: number; delivered: number }> {
    return firstValueFrom(this.http.post<{ recipients: number; delivered: number }>(this.url + '/alert', { event: eventId, message }));
  }

  // ── PWA Phase 3 (P3-4): the Serving desk offline ──

  /** The desk list saved on this phone (Hospitality desk team); removed 3 days after the event. */
  deskList(eventId: string): Observable<Cached<DeskList>> {
    return this.cache.cachedGet(`hospitality:desk-list:${eventId}`,
      this.http.get<DeskList>(this.url + '/desk/offline-list', { params: { event: eventId } }));
  }

  /** Save a desk action to send when online (with its time; never twice; `offline: true` tells the server it already happened). */
  queueDesk(route: PendingDeskAction['route'], body: Record<string, unknown>, label: string): Promise<QueuedOp> {
    return this.queue.enqueue({ kind: DESK_KIND, label, method: 'POST', url: `${this.url}/desk/${route}`, body: { ...body, offline: true } });
  }

  /** This event's desk actions still waiting to be sent, oldest first. */
  pendingDesk(eventId: string): PendingDeskAction[] {
    return this.queue.pending$.value
      .filter(o => o.kind === DESK_KIND && (o.body as any)?.event === eventId)
      .map(o => {
        const b = o.body as any;
        const route = o.url.split('/desk/')[1] as PendingDeskAction['route'];
        return { route, user: b.user, pass: b.pass, decision: b.decision, reason: b.reason, veg: b.veg, nonVeg: b.nonVeg, block: b.block, at: new Date(o.createdAt) };
      });
  }
}

/** OfflineQueueService kind for Serving desk actions. */
export const DESK_KIND = 'hospitality-desk';
