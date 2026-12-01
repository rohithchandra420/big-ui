import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, filter, map } from 'rxjs';
import { AuthService } from '../auth.service';
import { OfflineQueueService } from './offline-queue.service';

/** OfflineQueueService kind for attendance saved on a phone offline (P3-5). */
export const ATTENDANCE_KIND = 'attendance';

/** Slots another department marked before an offline save arrived — to ask about. */
export interface AttendanceConflictSet {
  id: string;
  deptId: string;
  date: string;
  conflicts: { userId: string; slot: string; existingDepartment?: { _id: string; name: string } }[];
  /** userId → name, saved with the action (the prompt names people). */
  names: Record<string, string>;
}

const KEY = 'attendanceConflicts:';

/**
 * PWA Phase 3 (P3-5, user decision (a) 2026-12-01): an attendance save made
 * offline may meet slots another department marked in the meantime. The server
 * leaves those alone and lists them; they are kept here (per user, on this
 * device) so My Department shows the usual "Overwrite attendance" prompt the
 * next time it is open. Created at app start (AppComponent) so no answer is missed.
 */
@Injectable({ providedIn: 'root' })
export class AttendanceSyncService {
  readonly items$ = new BehaviorSubject<AttendanceConflictSet[]>([]);
  private userId = '';

  constructor(queue: OfflineQueueService, auth: AuthService) {
    auth.user.pipe(map(u => u?._id || ''), distinctUntilChanged()).subscribe(id => {
      this.userId = id;
      this.items$.next(id ? this.read() : []);
    });
    queue.results$.pipe(filter(r => r.ok && r.op.kind === ATTENDANCE_KIND)).subscribe(r => {
      const conflicts = (r.body as any)?.conflicts || [];
      if (!conflicts.length) return;
      const body = r.op.body as any;
      const deptId = (r.op.url.match(/\/department\/([^/]+)\/attendance/) || [])[1] || '';
      this.write([...this.items$.value, { id: r.op.opId, deptId, date: body.date, conflicts, names: body.names || {} }]);
    });
  }

  /** Done with one set (overwritten or left as it is). */
  remove(id: string): void {
    this.write(this.items$.value.filter(x => x.id !== id));
  }

  private read(): AttendanceConflictSet[] {
    try { return JSON.parse(localStorage.getItem(KEY + this.userId) || '[]'); } catch { return []; }
  }

  private write(items: AttendanceConflictSet[]): void {
    this.items$.next(items);
    if (!this.userId) return;
    try {
      if (items.length) localStorage.setItem(KEY + this.userId, JSON.stringify(items));
      else localStorage.removeItem(KEY + this.userId);
    } catch { /* private mode — kept for this visit only */ }
  }
}
