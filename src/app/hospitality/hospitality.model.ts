/** Hospitality (H1) — see HOSPITALITY_CONTEXT.md. Same shapes as big-api routers/hospitality.js. */
export type MealKey = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type MealStatus = 'upcoming' | 'open' | 'closed';
export type Slot = 'morning' | 'afternoon' | 'night';

export const MEALS: { key: MealKey; label: string; icon: string; colour: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'egg_alt', colour: '#d97706' },
  { key: 'lunch', label: 'Lunch', icon: 'lunch_dining', colour: '#0f766e' },
  { key: 'snacks', label: 'Snacks', icon: 'bakery_dining', colour: '#7c3aed' },
  { key: 'dinner', label: 'Dinner', icon: 'dinner_dining', colour: '#1d4ed8' },
];

export const SLOT_LABELS: Record<Slot, string> = { morning: 'Morning', afternoon: 'Noon', night: 'Previous night' };

export interface MessPlan {
  _id: string;
  event: string;
  opensOn: string;
  closesOn: string;
  times: Record<MealKey, string>;
  openMinutes: number;
  snacksBasis: 'morning' | 'afternoon';
  countDueAfterMin: number;
  /** H2: automatic Remind-TL Task this many minutes before the count is due. */
  remindBeforeMin?: number;
  /** H4: meals leaving more than this % are highlighted in the report. */
  leftoverGoalPct?: number;
  messHall: string | null;
}

export interface MessSetup {
  plan: MessPlan | null;
  messHalls: { _id: string; name: string }[];
  messStatus: { open: boolean; label: string } | null;
  defaults: { times: Record<MealKey, string>; openMinutes: number; snacksBasis: 'morning' | 'afternoon'; countDueAfterMin: number; remindBeforeMin?: number; leftoverGoalPct?: number };
}

export interface MessSetupInput {
  event: string;
  opensOn: string;
  closesOn: string;
  times: Record<MealKey, string>;
  openMinutes: number;
  snacksBasis: 'morning' | 'afternoon';
  countDueAfterMin: number;
  remindBeforeMin: number;
  leftoverGoalPct: number;
  messHall: string | null;
}

/** veg / nonVeg = totals; guestVeg / guestNonVeg = the guest part of them (H3). */
export interface Plates { veg: number; nonVeg: number; guests: number; guestVeg?: number; guestNonVeg?: number; total?: number }

export interface NotMarkedRow {
  department: { _id: string; name: string } | null;
  total: number;
  missing: number;
}

export interface MealDay {
  meal: MealKey;
  label: string;
  start: string;
  end: string;
  status: MealStatus;
  closedEarly: boolean;
  ownTimes: boolean;
  basis: { date: string; slot: Slot };
  expected: Plates & { total: number };
  count: (Plates & { sentAt: string; sentBy: string }) | null;
  countDueAt: string;
  notMarked: NotMarkedRow[];
  notMarkedTotal: number;
  /** Joining Time (1.65.0): counted from their Expected Join Time, not reported yet (late = that time has passed). */
  expectedToJoin?: number;
  lateToReport?: number;
  /** Plates handed out at the Serving desk (H2). */
  served: number;
  /** H4: what the kitchen prepared, once entered. */
  figures?: { vegPrepared: number; nonVegPrepared: number; leftoverKg: number | null; note: string } | null;
}

export interface MessDay {
  plan: MessPlan | null;
  date?: string;
  today?: string;
  inMessDates?: boolean;
  meals?: MealDay[];
}

export interface MealRef { event: string; date: string; meal: MealKey }

// ── Serving desk (H2) ──────────────────────────────────────────
export interface DeskPerson {
  _id: string;
  name: string;
  role: string;
  department: { _id: string; name: string } | null;
  foodPreference: 'veg' | 'non-veg';
  avatarVersion: number;
  /** H5: their wrist band for this event (shown on the desk card). */
  band?: string | null;
}

/** A guest found by the desk search: one row per pass valid for the open meal (H3). */
export interface DeskGuestHit { guestId: string; name: string; note: string; passId: string; label: string }

export type DeskDecision = 'served' | 'served_flagged' | 'refused' | 'blocked' | 'extra';

export interface DeskState {
  open: { meal: MealKey; label: string; date: string; start: string; end: string; served: number; expected: number } | null;
  next?: string;
  recent?: { _id: string; name: string; guest?: boolean; plates?: number; decision: DeskDecision; reason: string; at: string }[];
  flaggedToReport?: number;
}

/** Serving desk "Expected for <meal>" list (1.47.0). */
// Joining Time (1.65.0): 'expected' = counted from the Expected Join Time (not reported yet; late = that time has passed),
// 'reported' = reported today before this meal.
export type ExpectedWhy = 'marked' | 'always' | 'not_marked' | 'not_expected' | 'expected' | 'reported';
export type ExpectedStatus = 'none' | DeskDecision;
export interface ExpectedPerson {
  _id: string; name: string; avatarVersion: number; department: string | null; food: 'veg' | 'non-veg';
  counted: boolean; why: ExpectedWhy; status: ExpectedStatus; at: string | null; reason?: string;
  late?: boolean; expectedAt?: string | null; reportedAt?: string | null;
}
export interface ExpectedGuest { _id: string; name: string; note: string; veg: number; nonVeg: number; used: number; }
export interface DeskExpected {
  meal: { meal: MealKey; label: string; date: string; status: 'upcoming' | 'open' | 'closed'; start: string; end: string;
    basis: { slot: Slot; label: string; date: string; previousDay: boolean } } | null;
  next?: string;
  summary?: { expected: number; served: number; notYet: number; marked: number; always: number; guestPlates: number;
    reported?: number; expectedToJoin?: number; late?: number };
  counted?: ExpectedPerson[];
  others?: ExpectedPerson[];
  guests?: ExpectedGuest[];
}

export type ScanOutcome =
  | { result: 'served'; person: DeskPerson }
  /** A tapped name that is marked and hasn't eaten (api 1.54.0): nothing recorded until Serve. */
  | { result: 'ready'; person: DeskPerson }
  | { result: 'flag'; person: DeskPerson; slot: Slot; teamLeads: string[] }
  | { result: 'duplicate'; person: DeskPerson; lastServedAt: string; lastServedBy: string }
  | GuestOutcome;

// ── Guests and Meal Passes (H3) ────────────────────────────────
export type PassKind = 'one_meal' | 'one_day' | 'range';

export const PASS_KINDS: { key: PassKind; label: string; icon: string; hint: string }[] = [
  { key: 'one_meal', label: 'One Meal', icon: 'restaurant', hint: 'One specific meal' },
  { key: 'one_day', label: 'One Day', icon: 'today', hint: 'All four meals that day' },
  { key: 'range', label: 'Date Range', icon: 'date_range', hint: 'Every meal, several days' },
];

export interface GuestPass {
  _id: string;
  kind: PassKind;
  meal: MealKey | null;
  from: string;
  to: string;
  vegPlates: number;
  nonVegPlates: number;
  label: string;
  revoked: boolean;
  validToday: boolean;
  ended: boolean;
}

export interface Guest {
  _id: string;
  name: string;
  phone: string;
  note: string;
  gender?: string | null;
  passes: GuestPass[];
}

export interface PassInput {
  kind: PassKind;
  meal?: MealKey | null;
  from: string;
  to?: string | null;
  vegPlates: number;
  nonVegPlates: number;
}

export interface PassCard { image: string; guest: string; note: string; label: string; vegPlates: number; nonVegPlates: number }

export interface GuestOutcome {
  result: 'guest';
  guest: { _id: string; name: string; note: string };
  pass: { _id: string; label: string; vegPlates: number; nonVegPlates: number };
  used: { veg: number; nonVeg: number };
  left: { veg: number; nonVeg: number };
  decision?: DeskDecision;
}

// ── Daily report (H4) ──────────────────────────────────────────
export interface ServedSide { staff: number; guests: number; veg: number; nonVeg: number; flagged: number; refused: number; blocked: number; extra: number }

export interface ReportMeal extends ServedSide {
  meal: MealKey;
  label: string;
  /** null = not known (no saved count / no figures) or hidden by a department filter. */
  asked: number | null;
  prepared: number | null;
  vegPrepared: number | null;
  nonVegPrepared: number | null;
  served: number;
  leftover: number | null;
  leftoverPct: number | null;
  leftoverKg: number | null;
  note: string;
  overGoal: boolean;
  hasFigures: boolean;
  /** The meal has closed, so its kitchen figures can be entered. */
  closed: boolean;
  perDept: { department: { _id: string; name: string } | null; served: number; flagged: number; refused: number }[];
}

export interface ReportTotal extends ServedSide {
  asked: number; prepared: number; served: number; leftover: number; leftoverKg: number;
  leftoverPct: number | null; countAccuracy?: number | null;
}

export interface MessReport {
  from: string;
  to: string;
  department: string | null;
  goalPct: number;
  days: { date: string; meals: ReportMeal[]; total: ReportTotal }[];
  total: ReportTotal;
  trend: { date: string; leftoverPct: number | null }[];
  messDates: { opensOn: string; closesOn: string };
  today: string;
  departments: { _id: string; name: string }[];
}

export interface ServedRow { date: string; meal: string; at: string; name: string; kind: string; department: string; food: string; plates: number; decision: DeskDecision; reason: string; by: string }

export interface FiguresInput { vegPrepared: number; nonVegPrepared: number; leftoverKg?: number | null; note?: string }

// ── Stay: staff / guest accommodation (H6) ─────────────────────
export type Gender = 'Male' | 'Female' | 'Prefer not to say';
export const GENDERS: Gender[] = ['Male', 'Female', 'Prefer not to say'];

export interface StayTypeItem { _id: string; name: string; icon: string; units?: number }
export interface StayNight { date: string; taken: number; open: boolean }
export interface StayItem {
  _id: string;
  unit: string;
  from: string;
  /** The day they leave (the bed is free that night). */
  to: string;
  nights: number;
  gender: Gender;
  note: string;
  /** Guest groups: beds this stay takes (always 1 for staff). */
  people: number;
  person: { kind: 'staff' | 'guest'; _id: string; name: string };
  movedInAt: string | null;
  movedOutAt: string | null;
}
export interface StayUnitItem {
  _id: string;
  name: string;
  beds: number;
  notes: string;
  type: StayTypeItem | null;
  area: { _id: string; name: string } | null;
  /** Nights as first / last night (inclusive). Empty = the whole mess period. */
  available: { from: string; to: string }[];
  nights: StayNight[];
  stays: StayItem[];
}
export interface StayOverview {
  messDates: { opensOn: string; closesOn: string };
  from: string;
  to: string;
  today: string;
  types: StayTypeItem[];
  icons: string[];
  units: StayUnitItem[];
  areas: { _id: string; name: string }[];
  /** One night's counts (default tonight). */
  nightStats: NightStats;
}
export interface NightStats {
  date: string;
  staffInBed: number;
  guestsInBed: number;
  movedIn: number;
  staffTotal: number;
  /** `gender` = their profile gender (api 1.54.0, B-011), so Allocate asks only when it is missing. */
  withoutBed: { _id: string; name: string; gender?: Gender | null; detail: string }[];
}
export interface StayPerson {
  kind: 'staff' | 'guest';
  _id: string;
  name: string;
  gender: Gender | null;
  detail: string;
  stays: { _id: string; unit: string; from: string; to: string }[];
  /** Joining Time (staff only): Expected Join Time and Reported Time (null = not reported yet). */
  expectedAt?: string | null;
  reportedAt?: string | null;
}
export interface UnitInput {
  type?: string;
  name?: string;
  beds?: number;
  available?: { from: string; to: string }[];
  area?: string | null;
  notes?: string;
}

/** Change stay: one of the person's own stays in the way (the 409 OVERLAP answer), and what is left of it after replacing. */
export interface StayOverlap {
  _id: string; unit: string; from: string; to: string;
  left: { from: string; to: string } | null;
  right: { from: string; to: string } | null;
}
/** all = the whole stay becomes this unit and these dates; some = only these nights go to another unit. */
export interface StayChangeInput { nights: 'all' | 'some'; unit: string; from: string; to: string; replace?: string[]; confirmGender?: boolean; }

/** B-021 (Joining Time, 1.65.0): one row of the Allocate tab's night table. */
export type StayNightStatus = 'none' | 'booked' | 'in' | 'out';
export interface StayNightRow extends StayPerson {
  status: StayNightStatus;
  /** Their stay that night (with the unit's name), or null = no bed. */
  stay: (StayItem & { unitName: string }) | null;
}
export interface StayNightTable { date: string; rows: StayNightRow[]; }
