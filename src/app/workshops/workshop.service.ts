import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { Cached, OfflineCacheService } from '../core/offline/offline-cache.service';
import { OfflineQueueService } from '../core/offline/offline-queue.service';
import { QueuedOp } from '../core/offline/offline-store.service';
import { EventService } from '../core/event.service';
import { DoorList } from './door-offline';
import { environment } from '../../environments/environment';
import { DoorAnswer, EntryAdded, LiveSession, ReportPerson, WorkshopReports, EntryCounts, EntryPass, PersonRef, SessionInput, SessionLists, SessionSaved, Workshop, WorkshopCategory, WorkshopSchedule, WorkshopSession, WorkshopSetup, WorkshopVenue } from './workshops.model';

/** Workshops setup (release 2): venues, workshops and categories. */
@Injectable({ providedIn: 'root' })
export class WorkshopService {
  private url = environment.URL + '/workshops';

  constructor(private http: HttpClient, private cache: OfflineCacheService, private queue: OfflineQueueService,
              private events: EventService) {}

  getSetup(eventId: string): Promise<WorkshopSetup> {
    return firstValueFrom(this.http.get<WorkshopSetup>(this.url + '/setup', { params: { event: eventId } }));
  }

  addVenue(data: Partial<WorkshopVenue> & { event: string; area?: string | null }): Promise<WorkshopVenue> {
    return firstValueFrom(this.http.post<WorkshopVenue>(this.url + '/venues', data));
  }
  updateVenue(id: string, data: any): Promise<WorkshopVenue> {
    return firstValueFrom(this.http.patch<WorkshopVenue>(`${this.url}/venues/${id}`, data));
  }
  deleteVenue(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/venues/${id}`));
  }

  addWorkshop(data: any): Promise<Workshop> {
    return firstValueFrom(this.http.post<Workshop>(this.url + '/workshops', data));
  }
  updateWorkshop(id: string, data: any): Promise<Workshop> {
    return firstValueFrom(this.http.patch<Workshop>(`${this.url}/workshops/${id}`, data));
  }
  deleteWorkshop(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/workshops/${id}`));
  }

  addCategory(data: Partial<WorkshopCategory>): Promise<WorkshopCategory> {
    return firstValueFrom(this.http.post<WorkshopCategory>(this.url + '/categories', data));
  }
  updateCategory(id: string, data: Partial<WorkshopCategory>): Promise<WorkshopCategory> {
    return firstValueFrom(this.http.patch<WorkshopCategory>(`${this.url}/categories/${id}`, data));
  }
  deleteCategory(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/categories/${id}`));
  }

  // ── Planner (W4) ─────────────────────────────────────────

  /** PWA P3-7: the schedule saved on the device for the Venue Map offline (network-first). */
  getScheduleSaved(eventId: string): Promise<Cached<WorkshopSchedule>> {
    return firstValueFrom(this.cache.cachedGet(`workshop:schedule:${eventId}`,
      this.http.get<WorkshopSchedule>(this.url + '/schedule', { params: { event: eventId } })));
  }

  getSchedule(eventId: string): Promise<WorkshopSchedule> {
    return firstValueFrom(this.http.get<WorkshopSchedule>(this.url + '/schedule', { params: { event: eventId } }));
  }
  addSession(eventId: string, data: SessionInput): Promise<SessionSaved> {
    return firstValueFrom(this.http.post<SessionSaved>(this.url + '/sessions', { ...data, event: eventId }));
  }
  updateSession(id: string, data: Partial<SessionInput>): Promise<SessionSaved> {
    return firstValueFrom(this.http.patch<SessionSaved>(`${this.url}/sessions/${id}`, data));
  }
  deleteSession(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url}/sessions/${id}`));
  }
  /** open: true / false = by hand at the door; null = follow the times again. */
  setRegistration(id: string, open: boolean | null): Promise<{ session: WorkshopSession }> {
    return firstValueFrom(this.http.patch<{ session: WorkshopSession }>(`${this.url}/sessions/${id}/registration`, { open }));
  }
  /** The door: open: true / false = by hand (closed = nobody is let in); null = follow the times. Also "show places left". */
  setDoor(id: string, change: { open?: boolean | null; showPlacesLeft?: boolean }): Promise<{ session: WorkshopSession }> {
    return firstValueFrom(this.http.patch<{ session: WorkshopSession }>(`${this.url}/sessions/${id}/door`, change));
  }

  // ── Lists and the door (release 3) ───────────────────────

  getLists(sessionId: string): Promise<SessionLists> {
    return firstValueFrom(this.http.get<SessionLists>(`${this.url}/sessions/${sessionId}/entries`));
  }
  /** Festival Pass holders by name, email, phone or Booking ID or order number (when scanning is down). */
  searchPasses(eventId: string, q: string): Promise<{ passes: EntryPass[] }> {
    return firstValueFrom(this.http.get<{ passes: EntryPass[] }>(this.url + '/passes', { params: { event: eventId, q } }));
  }
  addToList(sessionId: string, who: PersonRef): Promise<EntryAdded> {
    return firstValueFrom(this.http.post<EntryAdded>(`${this.url}/sessions/${sessionId}/entries`, who));
  }
  removeFromList(sessionId: string, entryId: string): Promise<{ promoted: string[]; counts: EntryCounts }> {
    return firstValueFrom(this.http.delete<{ promoted: string[]; counts: EntryCounts }>(`${this.url}/sessions/${sessionId}/entries/${entryId}`));
  }
  door(sessionId: string, who: PersonRef): Promise<DoorAnswer> {
    return firstValueFrom(this.http.post<DoorAnswer>(`${this.url}/sessions/${sessionId}/door`, who));
  }
  // ── Reports and live (release 4) ─────────────────────────

  getReports(eventId: string): Promise<WorkshopReports> {
    return firstValueFrom(this.http.get<WorkshopReports>(this.url + '/reports', { params: { event: eventId } }));
  }
  /** People on the lists: one session, or the whole event (for the export). */
  getReportPeople(eventId: string, sessionId?: string): Promise<{ people: ReportPerson[] }> {
    const params: Record<string, string> = { event: eventId };
    if (sessionId) params['session'] = sessionId;
    return firstValueFrom(this.http.get<{ people: ReportPerson[] }>(this.url + '/reports/people', { params }));
  }
  /** Sessions running now (numbers only — everyone signed in). */
  getLive(eventId: string): Promise<{ now: string; live: LiveSession[] }> {
    return firstValueFrom(this.http.get<{ now: string; live: LiveSession[] }>(this.url + '/live', { params: { event: eventId } }));
  }

  /** Let in now (walk-in) / Let in anyway (waitlisted). */
  letIn(sessionId: string, entryId: string): Promise<DoorAnswer> {
    return firstValueFrom(this.http.post<DoorAnswer>(`${this.url}/sessions/${sessionId}/entries/${entryId}/admit`, {}));
  }

  // ── PWA Phase 3 (P3-3): the door offline ──────────────────

  /** The session's lists, saved per user + event (network-first: the live lists when online). */
  getListsSaved(sessionId: string): Observable<Cached<SessionLists>> {
    const ev = this.events.currentActiveEvent?._id || 'none';
    return this.cache.cachedGet(`workshop:lists:${ev}:${sessionId}`,
      this.http.get<SessionLists>(`${this.url}/sessions/${sessionId}/entries`));
  }

  /** The event's door list (Workshop team only), saved on this phone; removed 3 days after the event. */
  doorList(eventId: string): Observable<Cached<DoorList>> {
    return this.cache.cachedGet(`workshop:door-list:${eventId}`,
      this.http.get<DoorList>(`${this.url}/door-list`, { params: { event: eventId } }));
  }

  /** Save a door action to send when online (sent with the scan's time; never twice). */
  queueDoor(sessionId: string, body: { passId: string; confirmReplaced?: boolean; letIn?: boolean }, label: string): Promise<QueuedOp> {
    return this.queue.enqueue({ kind: DOOR_KIND, label, method: 'POST', url: `${this.url}/sessions/${sessionId}/door`, body });
  }

  /** Door actions for this session still waiting to be sent, oldest first. */
  pendingDoor(sessionId: string): QueuedOp[] {
    return this.queue.pending$.value.filter(o => o.kind === DOOR_KIND && o.url.endsWith(`/sessions/${sessionId}/door`));
  }
}

/** OfflineQueueService kind for Workshop door actions. */
export const DOOR_KIND = 'workshop-door';
