import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { BehaviorSubject, filter } from "rxjs";
import { EVENT_COPY_PREFIXES, OfflineCacheService } from "./offline/offline-cache.service";
import { ConnectionService } from "./offline/connection.service";
import { environment } from "src/environments/environment.development";
import { EventItem, EventDetail, PassType, PassTypeCategory } from "../models/event.model";
import { AuthService } from "./auth.service";

const ACTIVE_EVENT_KEY = 'activeEventId';

// Mirrors AuthService's BehaviorSubject pattern. GET /admin/events is
// already role-filtered server-side (decision #8 in
// INTRODUCING_EVENTS_CONTEXT.md) — DEV/DIR/ADMIN get every event
// regardless of status, TL/VOL only get 'active' ones — so this service
// doesn't need its own role check, it just renders whatever comes back.
//
// Reacts to AuthService.currentUser$ rather than requiring call sites to
// remember to invoke loadEvents() themselves — covers autoLogin() (page
// refresh), a fresh login, logout, AND handleSessionExpired() all from one
// subscription instead of three-plus separate call sites.
@Injectable({ providedIn: 'root' })
export class EventService {

  url = environment.URL;

  // The full list of events visible to the current user (role-filtered by
  // the backend already).
  events = new BehaviorSubject<EventItem[]>([]);

  // Which one is "currently being worked in" — drives Box Office,
  // Dashboard, Bookings, Ticket Registry.
  activeEvent = new BehaviorSubject<EventItem | null>(null);

  /** True once the event list has been loaded for the signed-in user. */
  eventsLoaded = new BehaviorSubject<boolean>(false);

  // Guards against a startup race: currentUser$ is a BehaviorSubject seeded
  // with null, so subscribing here always replays that initial null first —
  // typically before AppComponent.ngOnInit() has even called autoLogin() to
  // restore the session (child component constructors, which is what gets
  // this service injected and constructed, run before the parent's ngOnInit
  // in Angular's lifecycle). Without this flag, that spurious startup null
  // was read as "logged out" on every single page refresh, wiping the
  // persisted active-event id moments before autoLogin() restored the real
  // user. Only treat null as a real logout once we've actually seen a user.
  private sawUser = false;
  /** The current list came from the saved copy (offline). */
  private eventsFromCopy = false;

  constructor(private http: HttpClient, private authService: AuthService,
              private cache: OfflineCacheService, connection: ConnectionService) {
    this.authService.currentUser$.subscribe(user => {
      if (user) {
        this.sawUser = true;
        this.loadEvents();
      } else if (this.sawUser) {
        this.clearActiveEvent();
      }
    });
    connection.state$.pipe(filter(s => s === 'online')).subscribe(() => {
      if (this.eventsFromCopy && this.authService.user?.value) this.loadEvents();
    });
  }

  get currentEvents(): EventItem[] { return this.events.value; }
  get currentActiveEvent(): EventItem | null { return this.activeEvent.value; }

  // Fetches the visible event list and (re)resolves the active event —
  // call on app init / login, same spot AuthService.autoLogin() is called.
  // Falls back gracefully if the previously-stored active event is no
  // longer visible (e.g. it was archived, or the user's role no longer
  // sees it) — picks the first available event instead of holding onto a
  // dead reference, and clears the stored id if there's nothing to fall
  // back to.
  loadEvents() {
    // PWA Phase 3 (P3-2): saved per user, so offline the app still knows the
    // active event; a list read from the saved copy is refreshed once back online.
    this.cache.cachedGet('events', this.http.get<EventItem[]>(this.url + '/admin/events')).subscribe({
      next: ({ data: events, fromCache }) => {
        this.eventsFromCopy = fromCache;
        // P3-3: per-event offline copies (Workshop door list) go 3 days after the event.
        if (!fromCache) this.cache.expireEventCopies?.(events, EVENT_COPY_PREFIXES).catch(() => undefined);
        this.events.next(events);
        this.eventsLoaded.next(true);

        const storedId = localStorage.getItem(ACTIVE_EVENT_KEY);
        const stored = storedId && events.find(e => e._id === storedId);

        if (stored) {
          this.activeEvent.next(stored);
        } else if (events.length) {
          // Top roles also see draft / archived events (newest first): prefer the active one.
          this.setActiveEvent(events.find(e => e.status === 'active') ?? events[0]);
        } else {
          localStorage.removeItem(ACTIVE_EVENT_KEY);
          this.activeEvent.next(null);
        }
      },
      error: () => {} // non-critical on most pages — fail silently rather than alarm the user
    });
  }

  setActiveEvent(event: EventItem) {
    localStorage.setItem(ACTIVE_EVENT_KEY, event._id);
    this.activeEvent.next(event);
  }

  clearActiveEvent() {
    localStorage.removeItem(ACTIVE_EVENT_KEY);
    this.activeEvent.next(null);
    this.events.next([]);
    this.eventsLoaded.next(false);
  }

  getEventDetail(id: string) {
    return this.http.get<EventDetail>(this.url + '/admin/events/' + id);
  }

  createEvent(data: { name: string; description?: string; startDate?: string; endDate?: string }) {
    return this.http.post<EventItem>(this.url + '/admin/events', data);
  }

  updateEvent(id: string, data: Partial<{ name: string; description: string; startDate: string; endDate: string; status: string; ticketEmail: { subject: string; intro: string }; checkinEmail: { subject: string; intro: string }; salesSync: boolean; backupGateLimit: number }>) {
    return this.http.patch<EventItem>(this.url + '/admin/events/' + id, data);
  }

  deleteEvent(id: string) {
    return this.http.delete<{ message: string; count?: number }>(this.url + '/admin/events/' + id);
  }

  createPassType(eventId: string, data: { name: string; category: PassTypeCategory; code?: string; beds?: number; externalCode?: string }) {
    return this.http.post<PassType>(this.url + '/admin/events/' + eventId + '/pass-types', data);
  }

  updatePassType(eventId: string, passTypeId: string, data: Partial<{ name: string; category: PassTypeCategory; code: string; beds: number; externalCode: string }>) {
    return this.http.patch<PassType>(this.url + '/admin/events/' + eventId + '/pass-types/' + passTypeId, data);
  }

  deletePassType(eventId: string, passTypeId: string) {
    return this.http.delete<{ message: string; count?: number }>(this.url + '/admin/events/' + eventId + '/pass-types/' + passTypeId);
  }
}
