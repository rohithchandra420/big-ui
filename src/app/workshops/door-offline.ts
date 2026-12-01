// PWA Phase 3 (P3-3): the Workshop door when the phone is offline.
// The phone decides with the SAME rules as the server. Keep in step with:
//   big-api utils/bandCode.js            ↔ bandCodeFrom()
//   big-api routers/workshopEntries.js   ↔ resolveOffline() (personFor) and decideDoor() (POST …/door)
//   big-api GET /workshops/door-list     ↔ DoorList
// The action is saved and sent later with the scan's time; the server decides
// again and its answer wins (see OfflineQueueService).

import { EntryList, EntryPass, PersonRef, WorkshopEntry, DoorResult } from './workshops.model';
import { doorIsOpen, effectiveCutoff } from './planner.utils';

/** One Festival Pass holder as saved on Workshop door phones. */
export interface DoorListPass {
  _id: string;
  name: string;
  email: string;
  phone: string;
  bookingId: string;
  orderId: number | null;
  isAdmitted: boolean;
  /** Current band code, if linked. */
  band: string | null;
}

/** GET /workshops/door-list — the whole event, for offline scans and search. */
export interface DoorList {
  asOf: string;
  passes: DoorListPass[];
  replaced: { code: string; pass: string; owner: string; reason: string }[];
  staff: string[];
}

// ── band codes (same as big-api utils/bandCode.js) ──────────────
const MIN = 4;
const MAX = 500;
const EVENT_PARAM = /^event[_-]?id$/i;
const TAG_PARAM = /^tag[_-]?id$/i;

function paramOf(url: URL, pattern: RegExp): string | null {
  let found: string | null = null;
  // forEach: this project's TypeScript lib has no URLSearchParams iterator.
  url.searchParams.forEach((value, name) => {
    if (found === null && pattern.test(name) && value.trim()) found = value.trim();
  });
  return found;
}

function isTicketQr(text: string): boolean {
  try {
    const data = JSON.parse(text);
    return !!data && typeof data === 'object' && '_id' in data && 'oid' in data;
  } catch { return false; }
}

/** Scanned band text → its code, or an error for staff. */
export function bandCodeFrom(raw: unknown): { code?: string; error?: string } {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return { error: 'Nothing was scanned' };
  if (text.length > MAX) return { error: 'This does not look like a band' };
  if (isTicketQr(text)) return { error: 'This is a ticket QR code, not a band' };
  if (/^https?:\/\//i.test(text)) {
    let url: URL | null = null;
    try { url = new URL(text); } catch { /* not a real URL — use the text */ }
    const tag = url && paramOf(url, TAG_PARAM);
    if (tag) {
      const event = paramOf(url!, EVENT_PARAM);
      return { code: event ? `${event}:${tag}` : tag };
    }
  }
  if (text.length < MIN) return { error: 'This does not look like a band' };
  return { code: text };
}

// ── who is it (same as personFor on the server) ─────────────────
export interface OfflinePersonError {
  state?: 'unknown' | 'staff' | 'replaced' | 'not_admitted';
  message: string;
  owner?: string;
  reason?: string;
}

export function resolveOffline(ref: PersonRef, list: DoorList): { pass?: DoorListPass; error?: OfflinePersonError } {
  let pass: DoorListPass | undefined;
  if (ref.raw) {
    const { code, error } = bandCodeFrom(ref.raw);
    if (error) return { error: { message: error } };
    if (list.staff.includes(code!)) {
      return { error: { state: 'staff', message: "Staff band. Staff aren't on workshop lists." } };
    }
    const replaced = list.replaced.find(r => r.code === code);
    if (replaced && !ref.confirmReplaced) {
      return { error: { state: 'replaced', message: `This band was replaced. It belonged to ${replaced.owner || 'someone'}.`, owner: replaced.owner, reason: replaced.reason } };
    }
    pass = replaced ? list.passes.find(p => p._id === String(replaced.pass)) : list.passes.find(p => p.band === code);
    if (!pass) {
      const asOf = new Date(list.asOf).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      return { error: { state: 'unknown', message: `This band isn't in the door list from ${asOf} (linked after that?). Search by name, or try again when online.` } };
    }
  } else if (ref.passId) {
    pass = list.passes.find(p => p._id === ref.passId);
    if (!pass) return { error: { message: 'Pass not found' } };
  } else {
    return { error: { message: 'Scan a band or pick a person' } };
  }
  if (!pass.isAdmitted) return { error: { state: 'not_admitted', message: `${pass.name || 'This person'} hasn't been admitted at the gate yet` } };
  return { pass };
}

// ── what happens at the door (same as POST …/door) ──────────────
type DoorTimes = Parameters<typeof doorIsOpen>[0];

export interface DoorDecision {
  /** null = the door is closed at this time (nobody let in). */
  result: DoorResult | null;
  afterCutoff: boolean;
  /** The person's list after this scan. */
  list: EntryList;
  late: boolean;
  attended: boolean;
}

/**
 * The door's answer for this pass at `at`, given the session's current lists.
 * `letIn` = Let in now / Let in anyway saved together with the scan.
 */
export function decideDoor(session: DoorTimes, entries: WorkshopEntry[], passId: string,
                           at = new Date(), letIn = false): DoorDecision {
  const afterCutoff = at >= effectiveCutoff(session as any);
  const entry = entries.find(e => e.pass?._id === passId);
  if (!doorIsOpen(session, at)) return { result: null, afterCutoff, list: entry?.list || 'walkin', late: !!entry?.late, attended: !!entry?.attendedAt };

  let d: DoorDecision;
  if (entry?.attendedAt) d = { result: 'already', afterCutoff, list: entry.list, late: entry.late, attended: true };
  else if (entry && entry.list === 'pre' && !afterCutoff) d = { result: 'admitted', afterCutoff, list: 'pre', late: false, attended: true };
  else if (entry && entry.list === 'pre') d = { result: 'late', afterCutoff, list: 'walkin', late: true, attended: false };
  else if (entry && afterCutoff) d = { result: 'admitted', afterCutoff, list: entry.list, late: entry.late, attended: true };
  else if (entry) d = { result: entry.list === 'wait' ? 'waitlisted' : 'walkin', afterCutoff, list: entry.list, late: entry.late, attended: false };
  else d = { result: 'walkin', afterCutoff, list: 'walkin', late: false, attended: false };

  if (letIn && (d.result === 'walkin' || d.result === 'waitlisted')) d = { ...d, result: 'admitted', attended: true };
  return d;
}

/** A door-list person in the shape the search results and lists use. */
export function asEntryPass(p: DoorListPass): EntryPass {
  return {
    _id: p._id, name: p.name, email: p.email, phone_no: p.phone, order_id: p.orderId as number,
    bookingId: p.bookingId || null, passTypeName: 'Festival Pass', isAdmitted: p.isAdmitted,
    band: p.band ? { _id: '', code: p.band } : null
  };
}

/** Offline search: name, email, phone, Booking ID or order number (same fields as GET /workshops/passes). */
export function searchDoorList(list: DoorList, q: string, limit = 20): EntryPass[] {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2) return [];
  const digits = needle.replace(/^\+/, '');
  return list.passes
    .filter(p => p.name.toLowerCase().includes(needle) || p.email.toLowerCase().includes(needle)
      || p.phone.toLowerCase().includes(digits) || p.bookingId.toLowerCase().includes(needle)
      || (/^\d+$/.test(needle) && String(p.orderId ?? '') === needle))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(asEntryPass);
}

/** A saved, not-yet-sent door action, replayed onto the lists shown on the phone. */
export interface PendingDoorAction { passId: string; letIn: boolean; at: Date; }

/**
 * The lists as they will be once the saved actions are sent: each action is
 * replayed in order with the door rules. Rows changed this way carry
 * `pending: true` ("Waiting · not sent").
 */
export function applyPending(session: DoorTimes, entries: WorkshopEntry[], actions: PendingDoorAction[],
                             passOf: (id: string) => EntryPass | null): (WorkshopEntry & { pending?: boolean })[] {
  const rows: (WorkshopEntry & { pending?: boolean })[] = entries.map(e => ({ ...e }));
  let nextPos = rows.reduce((m, e) => Math.max(m, e.position || 0), 0);
  for (const a of actions) {
    const d = decideDoor(session, rows, a.passId, a.at, a.letIn);
    if (!d.result || d.result === 'already') continue;
    let row = rows.find(e => e.pass?._id === a.passId);
    if (!row) {
      row = {
        _id: 'pending-' + a.passId, session: '', pass: passOf(a.passId), list: 'walkin', position: ++nextPos, late: false,
        addedBy: null, addedAt: a.at.toISOString(), attendedAt: null, attendedBy: null, pending: true
      };
      rows.push(row);
    }
    if (d.list === 'walkin' && row.list !== 'walkin') row.position = ++nextPos;
    row.list = d.list;
    row.late = d.late;
    if (d.attended && !row.attendedAt) row.attendedAt = a.at.toISOString();
    row.pending = true;
  }
  return rows;
}
