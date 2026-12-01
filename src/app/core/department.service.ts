import { firstValueFrom } from 'rxjs';
import type { VolProfile } from '../volunteers/volunteers.model';
import { HttpClient } from "@angular/common/http";
import { Injectable, Injector } from "@angular/core";
import { OfflineQueueService } from "./offline/offline-queue.service";
import { ATTENDANCE_KIND } from "./offline/attendance-sync.service";
import { environment } from "src/environments/environment.development";
import { EventService } from './event.service';

export interface MyDept {
  _id: string;
  name: string;
}

export interface DeptInfo {
  _id: string;
  name: string;
  description: string;
  tls: { _id: string; name: string; avatarVersion?: number }[];
  volunteerCount: number;
  volunteers: { _id: string; name: string; avatarVersion?: number }[];
}

export interface AttendanceRosterEntry {
  userId: string;
  avatarVersion?: number;
  name: string;
  // False when this person has since transferred to a different department —
  // grandfathered in so their same-day history stays visible/editable here.
  current: boolean;
  morning: boolean;
  afternoon: boolean;
  night: boolean;
  /** B-004 (api 1.55.0): who marked each saved slot and when. */
  // Joining Time: `auto` + `note` = marked by BiG when the person was marked Reported
  marks?: Partial<Record<'morning' | 'afternoon' | 'night', { by: string; at: string; auto?: 'reported'; note?: string }>>;
}

export interface AttendanceGrid {
  date: string;
  department: { _id: string; name: string };
  roster: AttendanceRosterEntry[];
}

// A slot someone else already claimed under a different department that day —
// returned instead of silently overwritten. Resubmit with this {userId, slot}
// pair in `overrides` to confirm reassigning it to the current department.
export interface AttendanceConflict {
  userId: string;
  slot: 'morning' | 'afternoon' | 'night';
  existingDepartment: { _id: string; name: string };
}

export interface MarkAttendanceResponse {
  date: string;
  department: string;
  records: any[];
  conflicts: AttendanceConflict[];
}

export interface AttendanceReportRow {
  userId: string;
  avatarVersion?: number;
  name: string;
  morning: number;
  afternoon: number;
  night: number;
  daysMarked: number;
}

export interface AttendanceReport {
  from: string;
  to: string;
  department: { _id: string; name: string };
  volunteers: AttendanceReportRow[];
}

export interface DeptSummaryStat {
  _id: string;
  name: string;
  volunteerCount: number;
  marked: number;
  morning: number;
  afternoon: number;
  night: number;
}

export interface DeptSummaryResponse {
  date: string;
  departments: DeptSummaryStat[];
}

export interface MyAttendanceRecord {
  date: string;
  department: { _id: string; name: string };
  morning: boolean;
  afternoon: boolean;
  night: boolean;
}

export type SlotState = 'marked' | 'unmarked' | 'null';

// Per-user, per-date, per-slot state: 'marked' (a record exists), 'unmarked'
// (applicable but nothing recorded), or 'null' (before this user's
// dateOfJoining, or after their last recorded day here if they've since
// transferred out — not applicable, don't count it either way).
export interface AttendanceMatrixCell {
  morning: SlotState;
  afternoon: SlotState;
  night: SlotState;
}

export interface AttendanceMatrixRow {
  userId: string;
  avatarVersion?: number;
  name: string;
  current: boolean;
  cells: { [date: string]: AttendanceMatrixCell };
}

export interface SlotTotals {
  morning: number;
  afternoon: number;
  night: number;
}

export interface AttendanceMatrix {
  from: string;
  to: string;
  dates: string[];
  department: { _id: string; name: string };
  users: AttendanceMatrixRow[];
  totals: { [date: string]: SlotTotals };
}

export interface SlotCount {
  marked: number;
  unmarked: number;
}

// A department-level cell: `null: true` means the department didn't exist yet
// on that date (before Department.createdAt) — the per-slot counts are then
// meaningless and should render as not-applicable rather than zero.
export interface DeptSummaryMatrixCell {
  null: boolean;
  morning: SlotCount;
  afternoon: SlotCount;
  night: SlotCount;
}

export interface DeptSummaryMatrixRow {
  _id: string;
  name: string;
  cells: { [date: string]: DeptSummaryMatrixCell };
}

export interface SlotCountTotals {
  morning: SlotCount;
  afternoon: SlotCount;
  night: SlotCount;
}

export interface DeptSummaryMatrix {
  from: string;
  to: string;
  dates: string[];
  departments: DeptSummaryMatrixRow[];
  totals: { [date: string]: SlotCountTotals };
}

// Per-user-matrix cell: same three-state semantics as AttendanceMatrixCell,
// but the department a mark belongs to can vary by date (a user may move
// mid-range), so each slot carries its own department reference — null
// unless that specific slot is 'marked'.
export interface UsersMatrixSlotCell {
  state: SlotState;
  department: { _id: string; name: string } | null;
}

export interface UsersMatrixCell {
  morning: UsersMatrixSlotCell;
  afternoon: UsersMatrixSlotCell;
  night: UsersMatrixSlotCell;
}

export interface UsersMatrixRow {
  userId: string;
  avatarVersion?: number;
  name: string;
  current: boolean;
  cells: { [date: string]: UsersMatrixCell };
}

export interface UsersMatrix {
  from: string;
  to: string;
  dates: string[];
  users: UsersMatrixRow[];
  totals: { [date: string]: SlotTotals };
}

/** My Department › a member's details (2026-11-19). */
export type MemberRole = 'VOL' | 'TL';

@Injectable({ providedIn: 'root' })
export class DepartmentService {

  url = environment.URL;
  constructor(private http: HttpClient, private eventService: EventService, private injector: Injector) {}

  // ── PWA Phase 3 (P3-5): attendance saved offline ──

  /**
   * Save the CHANGED ticks only (`entries` hold just those slots) to send when
   * online; `offline: true` makes the server touch only the slots sent.
   * `names` (userId → name) is kept for the overwrite prompt if another
   * department marked a slot in the meantime.
   */
  queueAttendance(id: string, date: string, entries: { userId: string; [slot: string]: string | boolean }[],
                  names: Record<string, string>, label: string) {
    return this.injector.get(OfflineQueueService).enqueue({
      kind: ATTENDANCE_KIND, label, method: 'POST', url: this.url + '/department/' + id + '/attendance',
      body: { date, entries, overrides: [], ...this.withEvent(), offline: true, names }
    });
  }

  /** Ticks saved on this phone and not sent yet, for one department and day, oldest first. */
  pendingAttendance(id: string, date: string): { userId: string; slot: string; value: boolean }[] {
    const out: { userId: string; slot: string; value: boolean }[] = [];
    this.injector.get(OfflineQueueService).pending$.value
      .filter(o => o.kind === ATTENDANCE_KIND && o.url.endsWith('/department/' + id + '/attendance') && (o.body as any)?.date === date)
      .forEach(o => ((o.body as any).entries || []).forEach((e: any) =>
        ['morning', 'afternoon', 'night'].forEach(slot => { if (typeof e[slot] === 'boolean') out.push({ userId: e.userId, slot, value: e[slot] }); })));
    return out;
  }

  /** "Overwrite" after an offline save met another department's marks: only those slots. */
  overwriteAttendance(id: string, date: string, conflicts: { userId: string; slot: string }[]) {
    const byUser = new Map<string, Record<string, boolean>>();
    conflicts.forEach(c => byUser.set(c.userId, { ...(byUser.get(c.userId) || {}), [c.slot]: true }));
    const entries = [...byUser].map(([userId, slots]) => ({ userId, ...slots }));
    return this.http.post<MarkAttendanceResponse>(this.url + '/department/' + id + '/attendance',
      { date, entries, overrides: conflicts, ...this.withEvent(), offline: true });
  }

  /** Staff list (R2): every My Department call carries the sidebar event, so lists and marks cover only its staff. */
  private withEvent(params: { [key: string]: string } = {}): { [key: string]: string } {
    const id = this.eventService.currentActiveEvent?._id;
    return id ? { ...params, event: id } : params;
  }

  getMyDepartments() {
    return this.http.get<MyDept[]>(this.url + '/department/mine');
  }

  /** A member's profile (the Volunteers profile + `can`): this department's TL or a top role. */
  memberProfile(deptId: string, userId: string, eventId: string): Promise<VolProfile> {
    return firstValueFrom(this.http.get<VolProfile>(`${this.url}/department/${deptId}/members/${userId}/profile`, { params: { event: eventId } }));
  }

  /** VOL <-> TL for a member of this department. */
  setMemberRole(deptId: string, userId: string, eventId: string, role: MemberRole): Promise<{ _id: string; role: MemberRole }> {
    return firstValueFrom(this.http.put<{ _id: string; role: MemberRole }>(`${this.url}/department/${deptId}/members/${userId}/role`, { event: eventId, role }));
  }

  getDepartmentDetail(id: string) {
    return this.http.get<DeptInfo>(this.url + '/department/' + id, { params: this.withEvent() });
  }

  getAttendance(id: string, date: string) {
    return this.http.get<AttendanceGrid>(this.url + '/department/' + id + '/attendance', { params: this.withEvent({ date }) });
  }

  markAttendance(
    id: string,
    date: string,
    entries: { userId: string; morning: boolean; afternoon: boolean; night: boolean }[],
    overrides: { userId: string; slot: string }[] = []
  ) {
    return this.http.post<MarkAttendanceResponse>(this.url + '/department/' + id + '/attendance', { date, entries, overrides, ...this.withEvent() });
  }

  getAttendanceReport(id: string, from: string, to: string) {
    return this.http.get<AttendanceReport>(this.url + '/department/' + id + '/attendance/report', { params: this.withEvent({ from, to }) });
  }

  getSummary(date: string) {
    return this.http.get<DeptSummaryResponse>(this.url + '/department/summary', { params: this.withEvent({ date }) });
  }

  getMyAttendance(from?: string, to?: string) {
    const params: { [key: string]: string } = {};
    if (from) params['from'] = from;
    if (to) params['to'] = to;
    return this.http.get<MyAttendanceRecord[]>(this.url + '/department/attendance/me', { params });
  }

  getAttendanceMatrix(id: string, from?: string, to?: string) {
    const params: { [key: string]: string } = {};
    if (from) params['from'] = from;
    if (to) params['to'] = to;
    return this.http.get<AttendanceMatrix>(this.url + '/department/' + id + '/attendance/matrix', { params: this.withEvent(params) });
  }

  getSummaryMatrix(from?: string, to?: string) {
    const params: { [key: string]: string } = {};
    if (from) params['from'] = from;
    if (to) params['to'] = to;
    return this.http.get<DeptSummaryMatrix>(this.url + '/department/summary/matrix', { params: this.withEvent(params) });
  }

  getUsersMatrix(from?: string, to?: string) {
    const params: { [key: string]: string } = {};
    if (from) params['from'] = from;
    if (to) params['to'] = to;
    return this.http.get<UsersMatrix>(this.url + '/department/summary/users-matrix', { params: this.withEvent(params) });
  }
}
