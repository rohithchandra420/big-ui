import { Shopcart, Ticket } from '../models/ticket.model';
import { bandCodeFrom } from '../workshops/door-offline';
import { BandLookup } from './box-office.service';
import { isFestivalPass } from './box-office.utils';

/**
 * PWA Phase 4 — backup gate phones (PWA_CONTEXT.md "Phase 4").
 *
 * What a backup phone decides offline, from its saved bookings and the
 * event's band codes (GET /box-office/backup-list). KEEP IN STEP with big-api
 * `utils/backupGate.js` (offlineAdmit / offlineLink / offlineReplace) and
 * `utils/bands.js` (linkBand / replaceBand): the phone refuses here what the
 * server would refuse; a clash only the server can see (another phone's
 * offline action) is kept as the first and listed as a possible duplicate.
 */

/** One band of the event, as the server sends it (short keys). */
export interface BandRow {
  /** code */
  c: string;
  /** pass id; null for a staff band */
  p: string | null;
  /** 'a' active / 'r' replaced */
  s: 'a' | 'r';
  /** 1 = staff band */
  st?: 1;
}

export interface BackupList {
  asOf: string;
  bands: BandRow[];
}

/** A pass in the saved bookings, with its booking. */
export interface SavedPass { item: Shopcart; ticket: Ticket; }

export function findSavedPass(tickets: Ticket[] | null | undefined, passId: string): SavedPass | null {
  for (const ticket of tickets ?? []) {
    const item = ticket.shopcart?.find(i => i._id === passId);
    if (item) return { item, ticket };
  }
  return null;
}

/** The pass's current band code from the saved list (null = no band). */
export function currentBandCode(passId: string, bands: BandRow[] | null | undefined): string | null {
  return bands?.find(b => b.p === passId && b.s === 'a')?.c ?? null;
}

/**
 * The scanner's band check, offline (same answer shape as GET /bands/lookup).
 * Unknown codes = not used yet. Owner names come from the saved bookings.
 */
export function lookupBandOffline(raw: string, bands: BandRow[] | null | undefined,
                                  tickets: Ticket[] | null | undefined): BandLookup | { error: string } {
  const { code, error } = bandCodeFrom(raw);
  if (error || !code) return { error: error || 'This does not look like a band' };
  const row = bands?.find(b => b.c === code);
  if (!row) return { state: 'unknown', code };
  const state = row.s === 'r' ? 'replaced' : 'active';
  if (row.st || !row.p) return { state, code, owner: { kind: 'staff', name: 'a staff member' } };
  const saved = findSavedPass(tickets, row.p);
  return {
    state, code,
    owner: {
      kind: 'pass', passId: row.p, ticketId: saved?.ticket._id ?? null,
      orderId: saved?.ticket.order_id ?? saved?.item.order_id ?? null,
      name: saved?.item.name || 'someone else', isAdmitted: !!saved?.item.isAdmitted
    }
  };
}

export type OfflineBandAction = 'admit' | 'link' | 'replace';

/**
 * Can this action be done offline on this pass with this band?
 * null = yes; otherwise the reason to show.
 */
export function offlineBandRefusal(action: OfflineBandAction, item: Shopcart, raw: string,
                                   bands: BandRow[] | null | undefined): string | null {
  if (!isFestivalPass(item)) return 'Bands go on Festival Passes only';
  const { code, error } = bandCodeFrom(raw);
  if (error || !code) return error || 'This does not look like a band';
  const mine = currentBandCode(item._id!, bands);
  const row = bands?.find(b => b.c === code);
  if (action === 'admit') {
    if (!item.name || !item.phone_no || !item.email) return 'Attendee details are incomplete';
    if (item.isAdmitted) return 'Already admitted';
  }
  if (action === 'link') {
    if (!item.isAdmitted) return 'Bands are linked when the person is admitted. Use Admit.';
    if (mine) return 'This pass already has a band. Use Replace band to change it.';
  }
  if (action === 'replace') {
    if (!mine) return 'This pass has no band yet. Use Link band instead.';
    if (mine === code) return 'This is the band the pass already has. Scan the new band.';
  }
  if (row) return row.s === 'r' ? 'This band was replaced. Use another band.' : 'This band is already used. Use another band.';
  return null;
}

/**
 * After an offline action is saved: the phone's own copies show it at once
 * (the pass admitted / its band changed), so the same band or pass can't be
 * used twice on this phone before it syncs. Returns new arrays.
 */
export function applyLocally(action: OfflineBandAction, passId: string, code: string,
                             tickets: Ticket[], bands: BandRow[], at = new Date()): { tickets: Ticket[]; bands: BandRow[] } {
  const nextBands = bands.map(b => (action === 'replace' && b.p === passId && b.s === 'a') ? { ...b, s: 'r' as const } : b);
  nextBands.push({ c: code, p: passId, s: 'a' });
  const nextTickets = tickets.map(t => {
    if (!t.shopcart?.some(i => i._id === passId)) return t;
    return {
      ...t,
      shopcart: t.shopcart.map(i => i._id !== passId ? i : {
        ...i,
        isAdmitted: true,
        ...(action === 'admit' ? { admittedAt: at.toISOString() } : {}),
        band: i.band || `offline:${code}`
      })
    } as Ticket;
  });
  return { tickets: nextTickets, bands: nextBands };
}
