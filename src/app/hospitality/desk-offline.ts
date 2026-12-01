// PWA Phase 3 (P3-4): the Serving desk when the phone is offline.
// The phone decides with the SAME rules as the server. Keep in step with:
//   big-api routers/hospitality.js — POST /hospitality/desk/scan (deskOutcome,
//   staffFromBand), /desk/decide, /desk/serve-pass (guestOutcome), and
//   GET /hospitality/desk/offline-list (DeskList below).
// Meal QRs are matched by person + QR version only: the phone can't check the
// signature (the key never leaves the server) — the server checks it at sync
// (user decision 2026-12-01).

import { bandCodeFrom } from '../workshops/door-offline';
import { DeskDecision, DeskExpected, DeskPerson, DeskState, ExpectedPerson, GuestOutcome, MealKey, ScanOutcome, Slot, SLOT_LABELS } from './hospitality.model';

export interface DeskListStaff {
  _id: string; name: string; email: string; role: string;
  department: { _id: string; name: string } | null;
  foodPreference: 'veg' | 'non-veg'; avatarVersion: number; qrVersion: number; band: string | null;
}
export interface DeskListGuest {
  passId: string; label: string; vegPlates: number; nonVegPlates: number; used: { veg: number; nonVeg: number };
  guest: { _id: string; name: string; note: string; phone: string };
}
export interface DeskListMeal {
  meal: MealKey; label: string; date: string; start: string; end: string; slot: Slot;
  /** Staff counted for this meal (marked / expected / always / reported). */
  counted: string[];
  /** Staff who already had a plate. */
  ate: string[];
  guests: DeskListGuest[];
}
/** GET /hospitality/desk/offline-list */
export interface DeskList {
  asOf: string;
  event: string;
  staff: DeskListStaff[];
  replaced: { code: string; owner: string }[];
  meals: DeskListMeal[];
}

/** A desk action saved on this phone and not sent yet (OfflineQueueService body, plus its time). */
export interface PendingDeskAction {
  route: 'scan' | 'decide' | 'serve-pass';
  user?: string;
  pass?: string;
  decision?: 'serve' | 'refuse' | 'block' | 'extra';
  reason?: string;
  veg?: number;
  nonVeg?: number;
  block?: boolean;
  at: Date;
}

/** The meal open at `now` on the saved list, by its times. */
export function openMealOf(list: DeskList, now = new Date()): DeskListMeal | null {
  return list.meals.find(m => new Date(m.start) <= now && now < new Date(m.end)) || null;
}

/** Pending actions for one meal (by time). */
function pendingIn(meal: DeskListMeal, pending: PendingDeskAction[]): PendingDeskAction[] {
  const start = new Date(meal.start), end = new Date(meal.end);
  return pending.filter(p => p.at >= start && p.at < end);
}

/** Did this action hand out a staff plate? (scan = served; decide serve / extra) */
const isStaffPlate = (p: PendingDeskAction) => !!p.user && (p.route === 'scan' || (p.route === 'decide' && (p.decision === 'serve' || p.decision === 'extra')));

/** Staff who ate this meal: the server's list + plates saved on this phone. */
export function ateSet(meal: DeskListMeal, pending: PendingDeskAction[]): Set<string> {
  const ate = new Set(meal.ate);
  pendingIn(meal, pending).filter(isStaffPlate).forEach(p => ate.add(p.user!));
  return ate;
}

export const personOfStaff = (s: DeskListStaff): DeskPerson => ({
  _id: s._id, name: s.name, role: s.role, department: s.department, foodPreference: s.foodPreference,
  avatarVersion: s.avatarVersion, band: s.band
});

/** A scanned code → whom it is (same checks as /desk/scan, minus the signature). */
export function resolveDeskQr(raw: string, list: DeskList, meal: DeskListMeal):
  { staff?: DeskListStaff; guest?: DeskListGuest; error?: string } {
  let data: any = null;
  try { data = JSON.parse(raw); } catch { /* a wrist band */ }
  if (data && data.t === 'staff') {
    const s = list.staff.find(x => x._id === String(data.u));
    if (!s) return { error: 'Not on the staff list on this phone' };
    if (Number(data.v) !== s.qrVersion) return { error: 'This QR has been replaced — ask them to open My Profile for their current one' };
    return { staff: s };
  }
  if (data && data.t === 'pass') {
    const g = meal.guests.find(x => x.passId === String(data.p));
    return g ? { guest: g } : { error: `This Meal Pass isn't valid for ${meal.label} (on this phone)` };
  }
  const { code, error } = bandCodeFrom(raw);
  if (error) return { error: 'Not a meal QR, Meal Pass or wrist band' };
  const replaced = list.replaced.find(r => r.code === code);
  if (replaced) return { error: `This band was replaced. It belonged to ${replaced.owner || 'a staff member'}.` };
  const s = list.staff.find(x => x.band === code);
  if (!s) return { error: "This band isn't on this phone's desk list. Search them by name instead." };
  return { staff: s };
}

/** The desk's answer for a staff member (same as deskOutcome on the server). */
export function decideStaff(list: DeskList, meal: DeskListMeal, staff: DeskListStaff, pending: PendingDeskAction[],
                            preview = false): ScanOutcome {
  const person = personOfStaff(staff);
  if (ateSet(meal, pending).has(staff._id)) {
    const mine = pendingIn(meal, pending).filter(p => isStaffPlate(p) && p.user === staff._id);
    return { result: 'duplicate', person, lastServedAt: (mine[0]?.at || new Date(meal.start)).toISOString(), lastServedBy: mine.length ? 'this phone' : '' };
  }
  if (meal.counted.includes(staff._id)) return { result: preview ? 'ready' : 'served', person };
  const tls = list.staff.filter(x => x.role === 'TL' && x.department && staff.department && x.department._id === staff.department._id).map(x => x.name);
  return { result: 'flag', person, slot: meal.slot, teamLeads: tls };
}

/** A guest's card (same as guestOutcome), with plates saved on this phone. */
export function guestOutcomeOf(meal: DeskListMeal, g: DeskListGuest, pending: PendingDeskAction[]): GuestOutcome {
  const used = { ...g.used };
  pendingIn(meal, pending).filter(p => p.route === 'serve-pass' && p.pass === g.passId && !p.block)
    .forEach(p => { used.veg += p.veg || 0; used.nonVeg += p.nonVeg || 0; });
  return {
    result: 'guest',
    guest: { _id: g.guest._id, name: g.guest.name, note: g.guest.note },
    pass: { _id: g.passId, label: g.label, vegPlates: g.vegPlates, nonVegPlates: g.nonVegPlates },
    used,
    left: { veg: Math.max(0, g.vegPlates - used.veg), nonVeg: Math.max(0, g.nonVegPlates - used.nonVeg) }
  };
}

const DECISION_OF: Record<string, DeskDecision> = { serve: 'served_flagged', refuse: 'refused', block: 'blocked', extra: 'extra' };

/** The desk header + "Just served" from the saved list and this phone's actions. */
export function deskStateOf(list: DeskList, now = new Date(), pending: PendingDeskAction[]): DeskState {
  const meal = openMealOf(list, now);
  if (!meal) {
    const next = list.meals.find(m => new Date(m.start) > now);
    return { open: null, next: next ? `${next.label} at ${new Date(next.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'No more meals today', recent: [], flaggedToReport: 0 };
  }
  const mine = pendingIn(meal, pending);
  const staffName = (id?: string) => list.staff.find(s => s._id === id)?.name || 'Staff';
  const guestPlates = meal.guests.reduce((n, g) => {
    const o = guestOutcomeOf(meal, g, pending);
    return n + o.used.veg + o.used.nonVeg;
  }, 0);
  const plannedGuests = meal.guests.reduce((n, g) => n + g.vegPlates + g.nonVegPlates, 0);
  return {
    open: { meal: meal.meal, label: meal.label, date: meal.date, start: meal.start, end: meal.end,
      served: ateSet(meal, pending).size + guestPlates, expected: meal.counted.length + plannedGuests },
    recent: mine.slice().reverse().map((p, i) => {
      const guest = p.route === 'serve-pass' ? meal.guests.find(g => g.passId === p.pass) : null;
      const decision: DeskDecision = p.route === 'scan' ? 'served' : p.route === 'serve-pass' ? (p.block ? 'blocked' : 'served') : DECISION_OF[p.decision!];
      return {
        _id: 'pending-' + i, name: guest ? guest.guest.name : staffName(p.user), guest: !!guest,
        plates: guest ? (p.veg || 0) + (p.nonVeg || 0) : 1, decision, reason: p.reason || '', at: p.at.toISOString(), pending: true
      } as any;
    }),
    flaggedToReport: 0
  };
}

/** The "Expected for <meal>" list from the saved list (counted people; served from plates). */
export function expectedOf(list: DeskList, meal: DeskListMeal, now: Date, pending: PendingDeskAction[]): DeskExpected {
  const ate = ateSet(meal, pending);
  const counted: ExpectedPerson[] = meal.counted.map(id => list.staff.find(s => s._id === id)).filter(Boolean).map(s => ({
    _id: s!._id, name: s!.name, avatarVersion: s!.avatarVersion, department: s!.department?.name || null, food: s!.foodPreference,
    counted: true, why: 'marked', status: ate.has(s!._id) ? 'served' : 'none', at: null
  } as ExpectedPerson)).sort((a, b) => a.name.localeCompare(b.name));
  const status = new Date(meal.start) <= now && now < new Date(meal.end) ? 'open' : now < new Date(meal.start) ? 'upcoming' : 'closed';
  return {
    meal: { meal: meal.meal, label: meal.label, date: meal.date, status, start: meal.start, end: meal.end,
      basis: { slot: meal.slot, label: SLOT_LABELS[meal.slot], date: meal.date, previousDay: meal.meal === 'breakfast' } },
    summary: { expected: counted.length, served: counted.filter(p => p.status !== 'none').length, notYet: counted.filter(p => p.status === 'none').length,
      marked: counted.length, always: 0, guestPlates: meal.guests.reduce((n, g) => n + g.vegPlates + g.nonVegPlates, 0) },
    counted, others: [],
    guests: meal.guests.map(g => ({ _id: g.passId, name: g.guest.name, note: g.guest.note, veg: g.vegPlates, nonVeg: g.nonVegPlates,
      used: guestOutcomeOf(meal, g, pending).used.veg + guestOutcomeOf(meal, g, pending).used.nonVeg }))
  };
}
