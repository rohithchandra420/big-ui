import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { environment } from "src/environments/environment.development";

export interface DeptSummary {
  _id: string;
  name: string;
  key?: string;
  description: string;
  tls: { _id: string; name: string; avatarVersion?: number }[];
  volunteerCount: number;
  /** Members not on the event asked for (staff list R2). */
  notOnEvent?: number;
}

export interface PassTypeCounts { sold: number; cancelled: number; admitted: number; banded: number; allocated: number; units: number; }

export interface EventOverview {
  createdBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  bookings: { total: number; cancelled: number; admitted: number; byKind: { [kind: string]: number } };
  /** By pass type id. */
  passTypes: { [passTypeId: string]: PassTypeCounts };
  staff: { count: number; departments: number };
  setup: {
    boundary: boolean; messPlan: boolean; workshops: number; musicStages: number; washFacilities: number;
    stayUnits: number; publicPage: boolean; salesSync: boolean; backupGate: { limit: number; on: number };
    ticketEmailCustom: boolean; checkinEmailCustom: boolean;
  };
}

/** A department member as the panel shows them (2026-12-06: role, Reported, today's marks). */
export interface DeptMember {
  _id: string;
  name: string;
  avatarVersion?: number;
  role?: string;
  reportedAt?: string | null;
  /** Slots marked today under this department ('morning' | 'afternoon' | 'night'). */
  markedToday?: string[];
}

export interface DeptDetail {
  _id: string;
  name: string;
  key?: string;
  description: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  tls: DeptMember[];
  volunteers: (DeptMember & { departments: any[] })[];
  notOnEvent?: number;
  /** People outside the department with a grant on its key (on the event's staff list). */
  grants?: { _id: string; name: string; avatarVersion?: number; role: string; home: string; tier: 'read' | 'write' | 'manage' }[];
  /** Open Tasks sent to the department (BiG-wide or for the event). */
  openTasks?: number;
  /** Venue Map pins / areas it owns for the event. */
  mapItems?: { pins: number; areas: number };
}

/** One spreadsheet row for Bulk Add users. `row` = its row number in the sheet. */
export interface BulkUserRow {
  row: number;
  name: string;
  email: string;
  password: string;
  role: string;
  home_department: string;
  food_preference?: string;
  gender?: string;
  date_of_joining?: string;
  phone?: string;
}

export type BulkUserStatus = 'ready' | 'created' | 'problem' | 'duplicate';

/** What the server sends back per row — never the password. */
export interface BulkUserResult {
  row: number;
  name: string;
  email: string;
  role: string;
  home_department: string;
  status: BulkUserStatus;
  reason?: string;
}

export interface BulkUsersResponse {
  results: BulkUserResult[];
  counts: { [status in BulkUserStatus]?: number };
}

export interface BulkDeleteResponse {
  results: { _id: string; name: string; result: 'delete' | 'deactivate' | 'deleted' | 'deactivated' | 'refused'; reason?: string }[];
  counts: { [result: string]: number };
}

export interface UserDeleteCheck {
  action: 'delete' | 'deactivate';
  hasHistory: boolean;
  attendanceCount: number;
  attendanceMarkedCount: number;
  eventsCreatedCount: number;
}

/** They still have a starting password (only top roles are told). No dates = Applicant Select's default one. */
export interface PasswordPending { resetAt?: string; resetBy?: string; expiresAt?: string; }

@Injectable({ providedIn: 'root' })
export class AdminService {

    url = environment.URL;
    constructor( private http: HttpClient) {}

    getRoles() {
        return this.http.get<{ _id: string; name: string }[]>(this.url + '/admin/roles');
    }

    getDepartments() {
        return this.http.get<{ _id: string; name: string }[]>(this.url + '/admin/departments');
    }

    /** eventId (staff list R2): count only that event's staff; the rest come back as notOnEvent. */
    getDepartmentsSummary(eventId = '') {
        return this.http.get<DeptSummary[]>(this.url + '/admin/departments/summary', { params: eventId ? { event: eventId } : {} });
    }

    /** Admin › Events page overview: counts only (2026-12-06). */
    getEventOverview(eventId: string) {
        return this.http.get<EventOverview>(this.url + '/admin/events/' + eventId + '/overview');
    }

    getDepartmentDetail(id: string, eventId = '') {
        return this.http.get<DeptDetail>(this.url + '/admin/departments/' + id, { params: eventId ? { event: eventId } : {} });
    }

    createDepartment(data: { name: string; key?: string; description: string }) {
        return this.http.post<any>(this.url + '/admin/departments', data);
    }

    updateDepartment(id: string, data: { name?: string; description?: string; addUserIds?: string[]; removeUserIds?: string[] }) {
        return this.http.patch<any>(this.url + '/admin/departments/' + id, data);
    }

    deleteDepartment(id: string, force = false) {
        return this.http.delete<any>(this.url + '/admin/departments/' + id, { body: { force } });
    }

    createUser(userDetails: any) {
        return this.http.post<any>(this.url + "/createUser", userDetails);
    }

    /** Bulk Add users (v1.42.0). dryRun only checks the rows (the preview). */
    bulkUsers(rows: BulkUserRow[], dryRun: boolean, eventId = '') {
        // eventId: also put the new users on that event's staff list.
        return this.http.post<BulkUsersResponse>(this.url + '/admin/users/bulk', { rows, dryRun, ...(eventId ? { event: eventId } : {}) });
    }

    /** includeInactive is only honoured server-side for DEV/DIR — it's how the
     *  Users page shows deactivated users to them. Every other caller wants
     *  live users only, so it defaults to false. */
    getAllUsers(includeInactive = false, eventId = '') {
        const params: string[] = [];
        if (includeInactive) params.push('includeInactive=true');
        // Staff list: DEV/DIR/ADMIN get `onEvent` per user for this event.
        if (eventId) params.push('event=' + encodeURIComponent(eventId));
        return this.http.get<any[]>(this.url + '/getAllUsers' + (params.length ? '?' + params.join('&') : ''));
    }

    /** Bulk delete (v1.43.0): deleted when no history, deactivated when there is; dryRun only reports. */
    bulkDeleteUsers(userIds: string[], dryRun: boolean) {
        return this.http.post<BulkDeleteResponse>(this.url + '/users/bulk-delete', { userIds, dryRun });
    }

    // ── Event staff list (STAFF_LIST_CONTEXT.md) ──
    getEventStaff(eventId: string) {
        return this.http.get<{ userIds: string[]; count: number }>(this.url + '/admin/events/' + eventId + '/staff');
    }

    addEventStaff(eventId: string, userIds: string[]) {
        return this.http.post<{ added: number }>(this.url + '/admin/events/' + eventId + '/staff', { userIds });
    }

    removeEventStaff(eventId: string, userIds: string[]) {
        return this.http.delete<{ removed: number }>(this.url + '/admin/events/' + eventId + '/staff', { body: { userIds } });
    }

    updateUser(updatedUser: any) {
        return this.http.patch<any>(this.url + '/updateUser', updatedUser);
    }

    updateDepartmentAccess(payload: { userId: string; departmentId: string; access: string[] }) {
        return this.http.patch<any>(this.url + '/updateDepartmentAccess', payload);
    }

    /** Tells the confirm prompt whether Delete will hard-delete or deactivate. */
    checkDeleteUser(userId: string) {
        return this.http.get<UserDeleteCheck>(this.url + '/deleteUser/' + userId + '/check');
    }

    /** Hard-deletes a user with no history; deactivates one who has history. */
    deleteUser(userId: string) {
        return this.http.delete<{ result: 'deleted' | 'deactivated' }>(this.url + '/deleteUser/' + userId);
    }

    reactivateUser(userId: string) {
        return this.http.patch<any>(this.url + '/reactivateUser/' + userId, {});
    }

    /** Forgotten password: the one-time password comes back once and is never shown again. */
    resetPassword(userId: string) {
        return this.http.post<{ password: string; passwordPending: PasswordPending }>(this.url + '/users/' + userId + '/reset-password', {});
    }

    // Admin › Public Page (PUBLIC_HOME_CONTEXT.md, PH1)
    getPublicPage() {
        return this.http.get<PublicPageSettings>(this.url + '/admin/public-page');
    }

    savePublicPage(data: PublicPageSave) {
        return this.http.put<PublicPageSettings>(this.url + '/admin/public-page', data);
    }

    // Admin › Public Page › Photos (PH6)
    listPublicPhotos(eventId: string) {
        return this.http.get<{ enabled: boolean; max: number; photos: PublicPhoto[] }>(this.url + '/admin/public-photos', { params: { event: eventId } });
    }

    publicPhotoUploadUrls(eventId: string, type: string) {
        return this.http.post<{ key: string; thumbKey: string; url: string; thumbUrl: string }>(this.url + '/admin/public-photos/upload-urls', { event: eventId, type });
    }

    savePublicPhoto(data: { event: string; key: string; thumbKey: string; caption: string }) {
        return this.http.post<PublicPhoto>(this.url + '/admin/public-photos', data);
    }

    updatePublicPhoto(id: string, data: Partial<Pick<PublicPhoto, 'caption' | 'sub' | 'layout' | 'order' | 'shown' | 'hero'>>) {
        return this.http.patch<PublicPhoto>(this.url + '/admin/public-photos/' + id, data);
    }

    deletePublicPhoto(id: string) {
        return this.http.delete<{ ok: true }>(this.url + '/admin/public-photos/' + id);
    }
}

export interface PublicPageSettings {
  enabled: boolean;
  event: { _id: string; name: string; active: boolean } | null;
  showBeforeDays: number;
  showAfterDays: number;
  updatedAt: string | null;
  updatedBy: string | null;
  /** Active events with dates — the only ones that can be picked. */
  events: { _id: string; name: string; startDate: string; endDate: string }[];
  /** PH4a: the first contact is the main line. */
  emergency: PublicEmergency;
  helpTiles: PublicHelpTile[];
  /** The icons a help tile may use. */
  helpIcons: string[];
  /** PH6: "through the years". */
  stats: PublicEdition[];
  statIcons: string[];
  /** PH4b: SOS to staff (off by default) and who gets it besides DEV/DIR/ADMIN. */
  sosEnabled: boolean;
  sosDepartments: string[];
  departments: { _id: string; name: string }[];
}

export interface PublicEmergency { contacts: { label: string; phone: string }[]; note: string; }
export interface PublicStat { value: string; label: string; icon: string; }
export interface PublicEdition { edition: string; items: PublicStat[]; }
export interface PublicPhoto {
  _id: string; caption: string; sub: string; layout: 'normal' | 'tall' | 'wide'; order: number; shown: boolean;
  /** Behind the public page's hero (one per event). */
  hero?: boolean;
  url: string; thumbUrl: string; createdAt: string;
}
export interface PublicHelpTile { icon: string; title: string; text: string; }

export interface PublicPageSave {
  enabled: boolean;
  event: string | null;
  showBeforeDays: number;
  showAfterDays: number;
  emergency?: PublicEmergency;
  helpTiles?: PublicHelpTile[];
  sosEnabled?: boolean;
  sosDepartments?: string[];
  stats?: PublicEdition[];
}
