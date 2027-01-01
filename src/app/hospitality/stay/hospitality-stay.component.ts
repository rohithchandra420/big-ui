import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { EventService } from '../../core/event.service';
import { NotificationService } from '../../core/notification.service';
import { ConfirmationService } from '../../shared/confirm-dialog/confirmation.service';
import { EventItem } from '../../models/event.model';
import { localDate } from '../../workshops/planner.utils';
import { HospitalityService } from '../hospitality.service';
import { GENDERS, Gender, StayItem, StayNightRow, StayNightStatus, StayOverlap, StayOverview, StayPerson, StayTypeItem, StayUnitItem } from '../hospitality.model';
import { joinState } from '../../core/join-time';

type Tab = 'units' | 'allocate' | 'calendar';
interface UnitForm { _id?: string; batch: boolean; type: string; name: string; prefix: string; start: number; count: number; beds: number; area: string; notes: string; ranges: { from: string; to: string }[] }
interface FreeUnit { unit: StayUnitItem; free: number; mixed: boolean }
/** Someone on the "No bed" list of the picked night. */
type NoBed = { _id: string; name: string; gender?: Gender | null; detail: string };
/** The calendar night open in the slide panel. */
interface CellView { unit: StayUnitItem; date: string; who: StayItem[]; free: number }
/** Where a picked person goes: the Allocate panel as it is, or locked to one unit and night ("Fill a vacant bed"). */
type PickMode = 'main' | 'fill';
/** Change stay: which nights. 'from' and 'some' are both "some nights" for the server. */
type ChangeScope = 'all' | 'from' | 'some';
/** One line of the Change panel's Result. */
interface ChangePiece { unit: string; from: string; to: string; nights: number; changed: boolean;
  /** Nights of this stay that will have no bed any more. */
  lost?: boolean;
}
interface StayChange {
  stay: StayItem; unitName: string; scope: ChangeScope; unit: string; from: string; to: string;
  /** First night that can go to another unit ('' = none): after moving in, never before today. */
  firstChange: string;
}
/** Calendar windows (B-012). */
export const CAL_RANGES = [7, 14, 30];

const DAY = 86400000;
/** 'YYYY-MM-DD' + n days. */
const plusDays = (d: string, n: number) => localDate(new Date(new Date(d + 'T00:00:00').getTime() + n * DAY));

/**
 * Hospitality › Stay (H6): staff / guest accommodation — Allocate, Calendar,
 * Units (B-013, 1.63.0: Allocate first). Separate from participant Tents.
 * HospitalityGuard; the server checks every rule (beds per night,
 * availability, overlaps, gender). 1.63.0: allocating happens in a slide
 * panel — from a search, the "No bed" list, a unit's details or a calendar
 * night ("Fill a vacant bed", locked to that unit). 1.99.0: Change stay
 * (unit, dates or only some nights) from a person, a unit or a calendar night.
 */
@Component({
  selector: 'app-hospitality-stay',
  templateUrl: './hospitality-stay.component.html',
  styleUrls: ['./hospitality-stay.component.css']
})
export class HospitalityStayComponent implements OnInit, OnDestroy {
  event: EventItem | null = null;
  data: StayOverview | null = null;
  /** Helpdesk's read-only view (HD2): the server says this person may look but not change. */
  readOnly = false;
  loading = false;
  loadError = '';
  busy = false;
  /** B-013: Allocate first; a read-only view (Helpdesk) falls back to Calendar after load. */
  tab: Tab = 'allocate';
  readonly genders = GENDERS;

  // Units
  typeName = '';
  typeIcon = 'bed';
  form: UnitForm | null = null;
  expanded = '';

  // Allocate
  q = '';
  people: StayPerson[] = [];
  searched = false;
  person: StayPerson | null = null;
  from = '';
  to = '';
  gender: Gender | '' = '';
  /** B-011: the gender came from their profile — shown, not asked. */
  genderFromProfile = false;
  /** "Fill a vacant bed": only this unit is offered (until "show all units"). */
  lockUnit = '';
  /** Guest groups: how many people (beds). */
  groupCount = 1;
  /** The night the counts are for (default tonight). */
  statsNight = '';
  freeUnits: FreeUnit[] = [];

  // B-021 (Joining Time): the Allocate tab's table for the picked night
  nightRows: StayNightRow[] = [];
  shownRows: StayNightRow[] = [];
  nightLoading = false;
  ntQ = '';
  ntStatus: '' | StayNightStatus = '';
  ntKind: '' | 'staff' | 'guest' = '';
  readonly ntStatuses: { value: '' | StayNightStatus; label: string }[] = [
    { value: '', label: 'All' }, { value: 'none', label: 'No bed' }, { value: 'booked', label: 'Booked' },
    { value: 'in', label: 'Moved in' }, { value: 'out', label: 'Moved out' }
  ];
  readonly statusLabel: Record<StayNightStatus, string> = { none: 'No bed', booked: 'Booked', in: 'Moved in', out: 'Moved out' };
  /** The row whose stay is open in the slide panel (kept by kind + id, so a reload refreshes it). */
  stayKey = '';
  stayRow: StayNightRow | null = null;
  /** "Not on this list?" — the search of all staff and guests. */
  searchOpen = false;

  // Calendar (a window of days)
  calFrom = '';
  calDays = 14;
  readonly calRanges = CAL_RANGES;
  calDates: string[] = [];
  /** The calendar night in the slide panel (kept by id + date, so a reload refreshes it). */
  cellAt: { unitId: string; date: string } | null = null;
  cell: CellView | null = null;

  /** The search next to the tabs: units (Units / Calendar) or people and units (Allocate). */
  filter = '';
  /** Unit filters (Units / Calendar). '' = all. */
  typeFilter = '';
  nightFilter: '' | 'empty' | 'room' | 'full' | 'closed' = '';
  readonly nightOptions = [
    { value: 'empty', label: 'Empty' }, { value: 'room', label: 'Has room' },
    { value: 'full', label: 'Full' }, { value: 'closed', label: 'Not available' }
  ];
  shownUnits: StayUnitItem[] = [];

  private sub = new Subscription();

  constructor(private events: EventService, private hospitality: HospitalityService,
              private notify: NotificationService, private confirm: ConfirmationService) {}

  ngOnInit() {
    this.sub.add(this.events.activeEvent.subscribe(ev => {
      const changed = ev?._id !== this.event?._id;
      this.event = ev;
      if (changed) { this.data = null; this.calFrom = ''; this.load(); }
    }));
  }
  ngOnDestroy() { this.sub.unsubscribe(); }

  trackId = (_: number, x: { _id: string }) => x._id;
  trackFree = (_: number, x: FreeUnit) => x.unit._id;
  trackDate = (_: number, d: string) => d;

  /** Whole mess period (Units / Allocate), or the calendar window. */
  async load() {
    if (!this.event) return;
    this.loading = !this.data;
    this.loadError = '';
    try {
      this.data = await this.hospitality.getStay(this.event._id, undefined, undefined, this.statsNight || undefined);
      this.statsNight = this.data.nightStats.date;
      this.readOnly = (this.data as any)?.canManage === false;
      if (this.readOnly && this.tab === 'allocate') this.tab = 'calendar';
      if (!this.calFrom) this.calFrom = this.data.today >= this.data.messDates.opensOn && this.data.today <= this.data.messDates.closesOn ? this.data.today : this.data.messDates.opensOn;
      this.buildCalendar();
      this.refreshCell();
      this.applyFilter();
      this.buildFree();
      await this.loadNight();
    } catch (err: any) {
      this.loadError = err?.error?.message || 'Could not load the stays.';
    } finally {
      this.loading = false;
    }
  }

  /** Stored lists for the *ngFor, rebuilt when the search or the data changes. */
  applyFilter() {
    const q = this.filter.trim().toLowerCase();
    const has = (...parts: (string | undefined | null)[]) => !q || parts.some(p => (p || '').toLowerCase().includes(q));
    const units = this.data?.units || [];
    // A person matches a unit only when they sleep there on the dates being looked at
    // (user, 2026-11-04): the picked night on Units, the week on screen on Calendar.
    const first = this.tab === 'calendar' ? this.calDates[0] : this.statsNight;
    const after = this.tab === 'calendar' ? plusDays(this.calDates[this.calDates.length - 1] || first, 1) : plusDays(this.statsNight, 1);
    const staysThen = (u: StayUnitItem) => u.stays.filter(s => s.from < after && s.to > first);
    const night = (u: StayUnitItem) => u.nights.find(n => n.date === this.statsNight);
    const nightOk = (u: StayUnitItem) => {
      if (!this.nightFilter) return true;
      const n = night(u);
      if (!n) return false;
      if (this.nightFilter === 'closed') return !n.open;
      if (!n.open) return false;
      if (this.nightFilter === 'empty') return n.taken === 0;
      if (this.nightFilter === 'full') return n.taken >= u.beds;
      return n.taken < u.beds;
    };
    this.shownUnits = units.filter(u =>
      (!this.typeFilter || u.type?._id === this.typeFilter) && nightOk(u) &&
      (has(u.name, u.type?.name, u.area?.name) || staysThen(u).some(s => has(s.person.name))));
    this.refreshUnitStays();
  }

  // ── Unit details: its stays on a timeline ──
  /** The open unit's stays by date (first night, then leaving morning) — not booking order (user, 2026-11-18). */
  unitStays: StayItem[] = [];
  private refreshUnitStays() {
    const u = this.expandedUnit;
    this.unitStays = !u ? [] : [...u.stays].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to) || a.person.name.localeCompare(b.person.name));
  }
  /** Where a stay sits against the picked night: before it, holding a bed that night, or later. */
  phase(s: StayItem): 'past' | 'now' | 'next' {
    return s.to <= this.statsNight ? 'past' : s.from <= this.statsNight ? 'now' : 'next';
  }
  /** Beds taken in a unit on the picked night. */
  takenOn(u: StayUnitItem): number { return this.night(u, this.statsNight)?.taken ?? 0; }

  setTab(t: Tab) {
    this.tab = t;
    if (t === 'allocate') this.buildFree();
    this.applyFilter();
  }

  get filtersOn(): boolean { return !!(this.filter || this.typeFilter || this.nightFilter); }
  clearFilters() { this.filter = ''; this.typeFilter = ''; this.nightFilter = ''; this.applyFilter(); this.buildFree(); }
  /** Type filter: also narrows the free units on Allocate. */
  onTypeFilter() { this.freeType = this.typeFilter; this.applyFilter(); this.buildFree(); }
  trackOpt = (_: number, o: { value: string }) => o.value;

  get filterHint(): string {
    return this.tab === 'allocate' ? 'Search' : this.tab === 'calendar' ? 'Search units or who sleeps there' : 'Search units, types or areas';
  }

  // ── Units ────────────────────────────────────────────────

  async addType() {
    const name = this.typeName.trim();
    if (!name || !this.event) return;
    await this.run(async () => {
      await this.hospitality.addStayType(this.event!._id, { name, icon: this.typeIcon });
      this.typeName = '';
    }, `Type "${name}" added`);
  }

  deleteType(t: StayTypeItem) {
    this.confirm.confirm({ title: 'Delete Type', message: `Delete "${t.name}"?`, confirmText: 'Delete', danger: true }).subscribe(ok => {
      if (ok) this.run(() => this.hospitality.deleteStayType(t._id), 'Type deleted');
    });
  }

  /** Today inside the mess dates (else the nearest mess day): where new dates start. */
  private get firstNight(): string {
    const d = this.data;
    if (!d) return '';
    return d.today < d.messDates.opensOn ? d.messDates.opensOn : d.today > d.messDates.closesOn ? d.messDates.closesOn : d.today;
  }
  /** The latest leaving morning: the day after the last mess night. */
  get lastMorning(): string { return this.data ? plusDays(this.data.messDates.closesOn, 1) : ''; }

  /** B-016 (user, 2026-11-18): every unit has dates; a new one starts with today → tomorrow morning. */
  newUnit(batch: boolean) {
    const from = this.firstNight;
    this.form = { batch, type: this.data?.types[0]?._id || '', name: '', prefix: 'A-', start: 1, count: 10, beds: 6, area: '', notes: '', ranges: [{ from, to: plusDays(from, 1) }] };
  }

  /** An older unit with no dates (it used the whole mess period) gets the mess period filled in. */
  editUnit(u: StayUnitItem) {
    const ranges = u.available.length ? u.available.map(r => ({ ...r })) : [{ from: this.data?.messDates.opensOn || '', to: this.lastMorning }];
    this.form = { _id: u._id, batch: false, type: u.type?._id || '', name: u.name, prefix: '', start: 1, count: 1, beds: u.beds, area: u.area?._id || '', notes: u.notes, ranges };
  }

  addRange() { const from = this.firstNight; this.form?.ranges.push({ from, to: plusDays(from, 1) }); }
  /** A unit keeps at least one range. */
  removeRange(i: number) { if ((this.form?.ranges.length || 0) > 1) this.form!.ranges.splice(i, 1); }
  /** Moving the first night onto or past the leaving morning pushes the morning along. */
  fixRange(r: { from: string; to: string }) { if (r.from && (!r.to || r.to <= r.from)) r.to = plusDays(r.from, 1); }
  /** Nights in one range (from ≤ night < to). */
  rangeNights(r: { from: string; to: string }): number {
    return r.from && r.to && r.to > r.from ? Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) : 0;
  }

  get batchPreview(): string {
    const f = this.form;
    if (!f?.batch || !f.count) return '';
    const name = (i: number) => `${f.prefix}${String(f.start + i).padStart(2, '0')}`;
    return f.count === 1 ? name(0) : `${name(0)} … ${name(f.count - 1)}`;
  }

  async saveUnit() {
    const f = this.form;
    if (!f || !this.event) return;
    if (!f.type) { this.notify.openErrorSnackBar('Add a type first (Dorm, Tent, Villa…)'); return; }
    const available = f.ranges.filter(r => r.from && r.to);
    if (!available.length || available.some(r => r.to <= r.from)) { this.notify.openErrorSnackBar('Give the unit its dates: the first night and the morning they leave'); return; }
    const base = { type: f.type, beds: Number(f.beds), area: f.area || null, notes: f.notes.trim(), available };
    await this.run(async () => {
      if (f._id) await this.hospitality.updateUnit(f._id, { ...base, name: f.name.trim() });
      else if (f.batch) await this.hospitality.addUnits(this.event!._id, { ...base, prefix: f.prefix, start: Number(f.start), count: Number(f.count) });
      else await this.hospitality.addUnit(this.event!._id, { ...base, name: f.name.trim() });
      this.form = null;
    }, f._id ? 'Unit saved' : f.batch ? 'Units added' : 'Unit added');
  }

  deleteUnit(u: StayUnitItem) {
    this.confirm.confirm({ title: 'Delete Unit', message: `Delete ${u.name}?`, confirmText: 'Delete', danger: true }).subscribe(ok => {
      if (ok) this.run(() => this.hospitality.deleteUnit(u._id), 'Unit deleted');
    });
  }

  /** The unit open in the slide panel (looked up by id, so a reload shows fresh data). */
  get expandedUnit(): StayUnitItem | null {
    return this.expanded ? this.data?.units.find(u => u._id === this.expanded) || null : null;
  }
  unitSubtitle(u: StayUnitItem | null): string {
    if (!u) return '';
    return [u.type?.name, `${u.beds} bed${u.beds === 1 ? '' : 's'}`, u.area?.name].filter(Boolean).join(' · ');
  }

  /** Busiest night in the mess period: "4 / 6". */
  peak(u: StayUnitItem): number { return u.nights.reduce((m, n) => Math.max(m, n.taken), 0); }
  /** "21 Oct → 25 Oct morning" — the end is the morning they leave (B-016). */
  availText(u: StayUnitItem): string {
    return u.available.length ? u.available.map(r => `${this.short(r.from)} → ${this.short(r.to)} morning`).join(', ') : 'Whole mess period (no dates yet — edit to add them)';
  }

  // ── Allocate ─────────────────────────────────────────────

  async search() {
    const q = this.q.trim();
    if (q.length < 2 || !this.event) return;
    try {
      // B-017: only people who have joined by the picked night (guests are not filtered)
      this.people = (await this.hospitality.searchStayPeople(this.event._id, q, this.statsNight || undefined)).people;
      this.searched = true;
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not search.');
    }
  }

  /** Opens the Allocate panel for someone. `at` = fixed dates, and one unit for "Fill a vacant bed". */
  pick(p: StayPerson, at?: { from: string; to: string; unit?: string }) {
    this.person = p;
    this.resetPicker();
    this.gender = p.gender || '';
    this.genderFromProfile = !!p.gender;
    this.groupCount = 1;
    this.lockUnit = at?.unit || '';
    this.freeType = this.typeFilter;
    this.freeQ = '';
    if (at) { this.from = at.from; this.to = at.to; }
    if (!this.from && this.data) this.from = this.data.today > this.data.messDates.opensOn ? this.data.today : this.data.messDates.opensOn;
    if (!this.to && this.from) this.to = plusDays(this.from, 1);
    this.buildFree();
  }

  /** A person picked in a picker: straight into Allocate, or into the unit / night being filled. */
  choose(p: StayPerson, mode: PickMode) {
    if (mode === 'main') { this.pick(p); return; }
    const fill = this.fillTarget;
    if (!fill) return;
    this.expanded = '';
    this.closeCell();
    this.pick(p, { from: fill.date, to: plusDays(fill.date, 1), unit: fill.unitId });
  }

  /** A "No bed" entry as a person to allocate (their profile gender comes along — B-011). */
  asPerson(p: NoBed): StayPerson {
    return { kind: 'staff', _id: p._id, name: p.name, gender: p.gender || null, detail: p.detail, stays: [] };
  }

  /** Each panel starts with an empty search. */
  resetPicker() { this.q = ''; this.people = []; this.searched = false; }

  closeAllocate() { this.person = null; this.lockUnit = ''; this.genderFromProfile = false; this.freeUnits = []; }
  /** "Show all units" from a locked Allocate panel. */
  unlockUnit() { this.lockUnit = ''; this.buildFree(); }
  get lockedUnitName(): string { return this.data?.units.find(u => u._id === this.lockUnit)?.name || ''; }

  /** The unit and night "Fill a vacant bed" is for: the open calendar night, else the open unit on the picked night. */
  get fillTarget(): { unitId: string; date: string } | null {
    if (this.cellAt) return this.cellAt;
    return this.expanded ? { unitId: this.expanded, date: this.statsNight } : null;
  }

  /** Free beds in a unit on one night (0 when it isn't open). */
  freeOn(u: StayUnitItem, date: string): number {
    const n = this.night(u, date);
    return n && n.open ? Math.max(0, u.beds - n.taken) : 0;
  }

  /**
   * Units with a bed free on every night of from..to (and open), in the units'
   * own order (user, 2026-11-18: a unit never jumps down the list after an
   * allocation; a different gender there is a warning on the row, not a move).
   * The panel's own Type + search narrow it.
   */
  buildFree() {
    this.freeUnits = [];
    const p = this.person;
    if (!this.data || !p || !this.from || !this.to || this.to <= this.from) return;
    const q = this.freeQ.trim().toLowerCase();
    const units = this.data.units.filter(u => this.lockUnit ? u._id === this.lockUnit
      : (!this.freeType || u.type?._id === this.freeType) &&
        (!q || [u.name, u.type?.name, u.area?.name].some(x => (x || '').toLowerCase().includes(q))));
    this.freeUnits = this.withRoom(units, this.from, this.to, this.groupSize, this.gender, s => this.isOwn(s, p.kind, p._id));
  }

  /** A staff member's own stays: they are replaced, so their bed doesn't count against them. Guests can hold several. */
  private isOwn(s: StayItem, kind: string, id: string): boolean { return kind === 'staff' && s.person.kind === 'staff' && s.person._id === id; }

  /** Units open and with `people` beds free on every night of from..to, leaving out the stays being changed. */
  private withRoom(units: StayUnitItem[], from: string, to: string, people: number, gender: Gender | '', leaveOut: (s: StayItem) => boolean): FreeUnit[] {
    const out: FreeUnit[] = [];
    const wanted = nightsBetween(from, to);
    for (const u of units) {
      const nights = u.nights.filter(n => n.date >= from && n.date < to);
      if (nights.length < wanted || nights.some(n => !n.open)) continue;
      const mine = u.stays.filter(leaveOut);
      const free = Math.min(...nights.map(n => u.beds - n.taken +
        mine.filter(s => s.from <= n.date && s.to > n.date).reduce((b, s) => b + (s.people || 1), 0)));
      if (free < people) continue;
      const mixed = !!gender && u.stays.some(s => !mine.includes(s) && s.from < to && s.to > from && s.gender !== gender);
      out.push({ unit: u, free, mixed });
    }
    return out;
  }

  /** The Allocate panel's unit filters: Type (starts from the page's) and a search. */
  freeType = '';
  freeQ = '';
  get freeFiltersOn(): boolean { return !!(this.freeType || this.freeQ.trim()); }
  clearFreeFilters() { this.freeType = ''; this.freeQ = ''; this.buildFree(); }

  /** Beds wanted: the group size for a guest, 1 for staff. */
  get groupSize(): number { return this.person?.kind === 'guest' ? Math.max(1, Math.min(50, Math.round(this.groupCount || 1))) : 1; }
  stepPeople(by: number) { this.groupCount = Math.max(1, Math.min(50, (this.groupCount || 1) + by)); this.buildFree(); }

  /** Allocate someone from the "No bed" list: that night, any unit. */
  allocateFor(p: NoBed) {
    this.pick(this.asPerson(p), { from: this.statsNight, to: plusDays(this.statsNight, 1) });
  }

  shiftStats(n: number) {
    if (!this.data) return;
    const d = plusDays(this.statsNight, n);
    if (d < this.data.messDates.opensOn || d > this.data.messDates.closesOn) return;
    this.statsNight = d;
    this.load();
  }
  /** Back to today: only offered when today is a mess night. */
  get todayInMess(): boolean {
    const d = this.data;
    return !!d && d.today >= d.messDates.opensOn && d.today <= d.messDates.closesOn;
  }
  statsToToday() {
    if (!this.data || !this.todayInMess) return;
    this.statsNight = this.data.today;
    this.load();
  }

  async assign(f: FreeUnit, confirmGender = false, replace: string[] = []) {
    const p = this.person;
    if (!p || !this.event || this.busy) return;
    if (!this.gender) { this.notify.openErrorSnackBar('Pick their gender first'); return; }
    this.busy = true;
    try {
      await this.hospitality.addStay(this.event._id, { unit: f.unit._id, kind: p.kind, person: p._id, from: this.from, to: this.to, gender: this.gender, people: this.groupSize, confirmGender, ...(replace.length ? { replace } : {}) });
      this.notify.openSucessSnackBar(`${p.name}${this.groupSize > 1 ? ` (${this.groupSize} people)` : ''} → ${f.unit.name}, ${this.short(this.from)} to ${this.short(this.to)}`);
      this.closeAllocate();
      this.resetPicker();
      await this.load();
    } catch (err: any) {
      if (err?.error?.code === 'GENDER_MISMATCH') {
        this.busy = false;
        this.confirm.confirm({ title: 'Different Gender', message: err.error.message, confirmText: 'Allocate anyway' })
          .subscribe(ok => { if (ok) this.assign(f, true, replace); });
        return;
      }
      if (err?.error?.code === 'OVERLAP' && err.error.overlaps?.length) {
        this.busy = false;
        this.askReplace(p.name, f.unit.name, this.from, this.to, err.error.overlaps, ids => this.assign(f, confirmGender, ids));
        return;
      }
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not allocate.');
    } finally {
      this.busy = false;
    }
  }

  // ── The night table (B-021) ──────────────────────────────

  async loadNight() {
    if (!this.event || this.readOnly || !this.statsNight) { this.nightRows = []; this.applyNight(); return; }
    this.nightLoading = !this.nightRows.length;
    try {
      this.nightRows = (await this.hospitality.getStayNight(this.event._id, this.statsNight)).rows;
    } catch (err: any) {
      this.nightRows = [];
      this.notify.openErrorSnackBar(err?.error?.message || 'Could not load that night.');
    } finally {
      this.nightLoading = false;
      this.applyNight();
    }
  }

  applyNight() {
    const q = this.ntQ.trim().toLowerCase();
    this.shownRows = this.nightRows.filter(r =>
      (!q || [r.name, r.detail, r.stay?.unitName].some(x => (x || '').toLowerCase().includes(q))) &&
      (!this.ntStatus || r.status === this.ntStatus) &&
      (!this.ntKind || r.kind === this.ntKind));
    // The open stay panel follows the fresh data
    this.stayRow = this.stayKey ? this.nightRows.find(r => this.rowKey(r) === this.stayKey) || null : null;
    if (!this.stayRow) this.stayKey = '';
  }

  countOf(v: '' | StayNightStatus): number { return v ? this.nightRows.filter(r => r.status === v).length : this.nightRows.length; }
  setNtStatus(v: '' | StayNightStatus) { this.ntStatus = v; this.applyNight(); }
  setNtKind(v: '' | 'staff' | 'guest') { this.ntKind = this.ntKind === v ? '' : v; this.applyNight(); }
  get ntFiltersOn(): boolean { return !!(this.ntQ.trim() || this.ntStatus || this.ntKind); }
  clearNtFilters() { this.ntQ = ''; this.ntStatus = ''; this.ntKind = ''; this.applyNight(); }
  rowKey = (r: StayNightRow) => r.kind + ':' + r._id;
  trackRow = (_: number, r: StayNightRow) => this.rowKey(r);

  /** A row tapped: no bed → the Allocate panel for that night; a stay → the stay panel. */
  openRow(r: StayNightRow) {
    if (this.readOnly) return;
    if (!r.stay) { this.pick(r, { from: this.statsNight, to: plusDays(this.statsNight, 1) }); return; }
    this.stayKey = this.rowKey(r);
    this.stayRow = r;
  }
  closeStay() { this.stayKey = ''; this.stayRow = null; }

  // ── B-084: the stay panel's "All their stays" — newest first, as cards ──

  private allOf: { row: StayNightRow; night: string; data: StayOverview | null; list: StayHistoryItem[] } | null = null;

  /** The person's stays, newest first (first night, then leaving day, both descending).
   *  Moved in / out and beds come from the units already loaded, when the stay is in range.
   *  The same array is returned until the row, the night or the data change. */
  allStays(r: StayNightRow): StayHistoryItem[] {
    const a = this.allOf;
    if (a && a.row === r && a.night === this.statsNight && a.data === this.data) return a.list;
    const known = new Map<string, StayItem>();
    for (const u of this.data?.units || []) for (const s of u.stays) known.set(s._id, s);
    const list = [...r.stays]
      .sort((x, y) => y.from.localeCompare(x.from) || y.to.localeCompare(x.to))
      .map(x => {
        const k = known.get(x._id);
        const when: StayHistoryItem['when'] = x.to <= this.statsNight ? 'past' : x.from <= this.statsNight ? 'now' : 'next';
        return {
          _id: x._id, unit: x.unit, from: x.from, to: x.to, nights: nightsBetween(x.from, x.to), when, item: k || null,
          moved: k?.movedOutAt ? 'Moved out' : k?.movedInAt ? 'Moved in' : '', people: k?.people || 1
        };
      });
    this.allOf = { row: r, night: this.statsNight, data: this.data, list };
    return list;
  }
  /** Total nights across their stays. */
  allNights(r: StayNightRow): number { return this.allStays(r).reduce((n, x) => n + x.nights, 0); }
  readonly whenLabel: Record<StayHistoryItem['when'], string> = { now: 'This night', next: 'Upcoming', past: 'Past' };

  /** From the stay panel: more nights for the same person, from their first night without a bed after this stay. */
  allocateAnother(r: StayNightRow) {
    let from = r.stay?.to || this.statsNight;
    for (let next = r.stays.find(s => s.from <= from && s.to > from); next; next = r.stays.find(s => s.from <= from && s.to > from)) from = next.to;
    this.closeStay();
    this.pick(r, { from, to: plusDays(from, 1) });
  }

  // ── Change stay (1.99.0) ─────────────────────────────────
  change: StayChange | null = null;
  /** Units with room for the picked nights (stored for the *ngFor), and the stays that will result. */
  changeUnits: { _id: string; label: string }[] = [];
  changeResult: ChangePiece[] = [];
  /** The panel Change was opened from, shown again when it closes. */
  private changeFrom: { stayKey: string; expanded: string; cellAt: { unitId: string; date: string } | null } | null = null;

  /** A stay can be changed until they move out or it is over. */
  canChange(s: StayItem | null | undefined): boolean {
    return !this.readOnly && !!s && !s.movedOutAt && !!this.data && s.to > this.data.today;
  }

  openChange(s: StayItem, night = this.statsNight) {
    if (!this.data || !this.canChange(s)) return;
    const second = plusDays(s.from, 1);
    const first = !s.movedInAt ? s.from : this.data.today > second ? this.data.today : second;
    const firstChange = first < s.to ? first : '';
    this.changeFrom = { stayKey: this.stayKey, expanded: this.expanded, cellAt: this.cellAt };
    this.closeStay();
    this.expanded = '';
    this.closeCell();
    this.change = {
      stay: s, unitName: this.data.units.find(u => u._id === s.unit)?.name || '', scope: 'all', unit: s.unit, from: s.from, to: s.to, firstChange
    };
    this.changeNight = night;
    // Moved in: the whole stay can't go elsewhere any more, so start with "from a night on".
    this.setScope(s.movedInAt && this.canScope('from') ? 'from' : 'all');
  }
  /** The night being looked at when Change opened: where "from a night on" starts. */
  private changeNight = '';

  closeChange() {
    const back = this.changeFrom;
    this.change = null;
    this.changeFrom = null;
    this.changeUnits = [];
    this.changeResult = [];
    if (!back) return;
    // After this panel has closed: swapped in one go, the Back button would be left
    // with an entry for a panel that is gone (panel-history.ts).
    setTimeout(() => {
      if (this.change) return;
      if (back.stayKey) { this.stayKey = back.stayKey; this.applyNight(); }
      if (back.expanded) { this.expanded = back.expanded; this.refreshUnitStays(); }
      if (back.cellAt) { this.cellAt = back.cellAt; this.refreshCell(); }
    });
  }

  /** The earliest "from a night on": never the first night (that is "All nights"). */
  get changeFromMin(): string {
    const c = this.change;
    if (!c || !c.firstChange) return '';
    return c.firstChange > c.stay.from ? c.firstChange : plusDays(c.stay.from, 1);
  }
  get changeLastNight(): string { return this.change ? plusDays(this.change.stay.to, -1) : ''; }
  canScope(scope: ChangeScope): boolean {
    const c = this.change;
    return !!c && (scope === 'all' || (!!c.firstChange && this.changeFromMin <= this.changeLastNight));
  }

  setScope(scope: ChangeScope) {
    const c = this.change;
    if (!c || !this.canScope(scope)) return;
    c.scope = scope;
    if (scope === 'all') {
      c.from = c.stay.from; c.to = c.stay.to; c.unit = c.stay.unit;
    } else {
      const min = scope === 'from' ? this.changeFromMin : c.firstChange;
      const night = this.changeNight;
      c.from = night < min ? min : night > this.changeLastNight ? this.changeLastNight : night;
      c.to = scope === 'from' ? c.stay.to : plusDays(c.from, 1);
      if (c.unit === c.stay.unit) c.unit = '';
    }
    this.rebuildChange();
  }

  /** A date changed: keep the range the right way round, then the free units and the result. */
  changeDates() {
    const c = this.change;
    if (!c) return;
    if (c.from && (!c.to || c.to <= c.from)) c.to = plusDays(c.from, 1);
    this.rebuildChange();
  }

  rebuildChange() {
    const c = this.change;
    this.changeUnits = [];
    this.changeResult = [];
    if (!c || !this.data) return;
    const s = c.stay;
    if (c.from && c.to > c.from) {
      const units = this.data.units.filter(u => c.scope === 'all' ? !s.movedInAt || u._id === s.unit : u._id !== s.unit);
      this.changeUnits = this.withRoom(units, c.from, c.to, s.people || 1, s.gender, x => x._id === s._id || this.isOwn(x, s.person.kind, s.person._id))
        .map(f => ({ _id: f.unit._id, label: [f.unit.name, f.unit.type?.name, f.free + ' free', f.mixed ? 'different gender there' : ''].filter(Boolean).join(' · ') }));
    }
    if (!this.changeUnits.some(u => u._id === c.unit)) c.unit = '';
    if (!c.unit || !this.changeMade) return;
    const name = this.data.units.find(u => u._id === c.unit)?.name || '';
    const piece = (unit: string, from: string, to: string, changed: boolean): ChangePiece => ({ unit, from, to, nights: nightsBetween(from, to), changed });
    // A shorter stay: say which nights are left without a bed (nights already over don't matter).
    const lost = (from: string, to: string): ChangePiece[] => {
      const first = from > this.data!.today ? from : this.data!.today;
      return c.scope === 'all' && first < to ? [{ ...piece(c.unitName, first, to, false), lost: true }] : [];
    };
    this.changeResult = [
      ...lost(s.from, c.from < s.to ? c.from : s.to),
      ...(c.scope !== 'all' && c.from > s.from ? [piece(c.unitName, s.from, c.from, false)] : []),
      piece(name, c.from, c.to, true),
      ...(c.scope !== 'all' && c.to < s.to ? [piece(c.unitName, c.to, s.to, false)] : []),
      ...lost(c.to > s.from ? c.to : s.from, s.to)
    ];
  }
  /** Nights that lose their bed with this change (0 = none). */
  get changeLost(): number { return this.changeResult.reduce((n, p) => n + (p.lost ? p.nights : 0), 0); }
  private get changeMade(): boolean {
    const c = this.change;
    return !!c && (c.unit !== c.stay.unit || c.from !== c.stay.from || c.to !== c.stay.to);
  }
  trackPiece = (_: number, p: ChangePiece) => p.from;

  async saveChange(confirmGender = false, replace: string[] = []) {
    const c = this.change;
    if (!c || !this.changeResult.length || this.busy) return;
    this.busy = true;
    try {
      await this.hospitality.changeStay(c.stay._id, {
        nights: c.scope === 'all' ? 'all' : 'some', unit: c.unit, from: c.from, to: c.to, confirmGender, ...(replace.length ? { replace } : {})
      });
      const now = this.changeResult.find(p => p.changed)!;
      this.notify.openSucessSnackBar(`${c.stay.person.name} → ${now.unit}, ${this.short(now.from)} to ${this.short(now.to)}`);
      this.closeChange();
      await this.load();
    } catch (err: any) {
      const code = err?.error?.code;
      if (code === 'GENDER_MISMATCH') {
        this.busy = false;
        this.confirm.confirm({ title: 'Different Gender', message: err.error.message, confirmText: 'Change anyway' })
          .subscribe(ok => { if (ok) this.saveChange(true, replace); });
        return;
      }
      if (code === 'OVERLAP' && err.error.overlaps?.length) {
        this.busy = false;
        const name = this.data?.units.find(u => u._id === c.unit)?.name || '';
        this.askReplace(c.stay.person.name, name, c.from, c.to, err.error.overlaps, ids => this.saveChange(confirmGender, ids));
        return;
      }
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'Could not change the stay.');
    } finally {
      this.busy = false;
    }
  }

  /** They already have a bed on some of those nights: show before → after, and replace those nights only on a yes. */
  private askReplace(who: string, unit: string, from: string, to: string, overlaps: StayOverlap[], go: (ids: string[]) => void) {
    const range = (r: { from: string; to: string }) => `${this.short(r.from)} → ${this.short(r.to)}`;
    const left = (o: StayOverlap) => [o.left, o.right].filter((r): r is { from: string; to: string } => !!r).map(range).join(' and ');
    this.confirm.confirm({
      title: 'Replace Those Nights',
      message: `${who} already has a bed on some of those nights. Replace them with ${unit}, ${range({ from, to })}?`,
      details: overlaps.map(o => ({ label: o.unit, value: `${range(o)} becomes ${left(o) || 'cancelled'}` })),
      confirmText: 'Replace those nights'
    }).subscribe(ok => { if (ok) go(overlaps.map(o => o._id)); });
  }

  /** B-017: "Expected to join · not reported yet" (late when that time has passed) for staff not reported. */
  joinTag(p: StayPerson): { cls: string; label: string } | null {
    if (p.kind !== 'staff' || p.reportedAt) return null;
    const st = joinState(p.expectedAt, null);
    return { cls: st === 'late' ? 'late' : 'expected', label: st === 'late' ? 'Expected · late, not reported' : 'Expected · not reported yet' };
  }

  /** Moved out before the last night: the day the bed can be given away from ('' = nothing left to free).
   *  Same rule as the server: today, but a stay keeps its first night. */
  freeFrom(s: StayItem): string {
    if (!this.data) return '';
    const second = plusDays(s.from, 1);
    const day = this.data.today > second ? this.data.today : second;
    return day < s.to ? day : '';
  }

  /** Moved out. With nights left, asks whether to free the bed; "Keep it booked" still marks them out. */
  moveOut(s: StayItem) {
    const from = this.freeFrom(s);
    if (!from) { this.move(s, 'move-out'); return; }
    this.confirm.confirm({
      title: 'Free the Bed?', message: `${s.person.name} is booked until the morning of ${this.short(s.to)}. Free the bed from the night of ${this.short(from)}, so someone else can have it?`,
      confirmText: 'Free the bed', cancelText: 'Keep it booked', note: 'Undo Moved out does not bring freed nights back.'
    }).subscribe(free => free ? this.freeBed(s) : this.move(s, 'move-out'));
  }
  freeBed(s: StayItem) {
    this.run(() => this.hospitality.moveStay(s._id, 'move-out', false, true), `Moved out, bed free from ${this.short(this.freeFrom(s))}`);
  }

  move(s: StayItem, which: 'move-in' | 'move-out', undo = false) {
    this.run(() => this.hospitality.moveStay(s._id, which, undo), which === 'move-in' ? (undo ? 'Moved in undone' : 'Moved in') : (undo ? 'Moved out undone' : 'Moved out'));
  }

  cancelStay(s: StayItem & { unitName: string }) {
    this.confirm.confirm({ title: 'Cancel Stay', message: `Cancel ${s.person.name}'s stay in ${s.unitName}?`, confirmText: 'Cancel stay', danger: true }).subscribe(ok => {
      if (ok) this.run(() => this.hospitality.cancelStay(s._id), 'Stay cancelled');
    });
  }

  // ── Calendar ─────────────────────────────────────────────

  buildCalendar() {
    this.calDates = [];
    if (!this.data || !this.calFrom) return;
    for (let i = 0; i < this.calDays; i++) {
      const d = plusDays(this.calFrom, i);
      if (d > this.data.messDates.closesOn) break;
      this.calDates.push(d);
    }
  }
  /** B-012: 7 / 14 / 30 nights on screen. */
  setCalDays(n: number) {
    if (!CAL_RANGES.includes(n)) return;
    this.calDays = n;
    this.buildCalendar();
    this.applyFilter();
  }
  shiftCal(n: number) {
    if (!this.data) return;
    let d = plusDays(this.calFrom, n);
    if (d < this.data.messDates.opensOn) d = this.data.messDates.opensOn;
    if (d > this.data.messDates.closesOn) return;
    this.calFrom = d;
    this.buildCalendar();
    this.applyFilter();
  }
  calToToday() {
    if (!this.data || !this.todayInMess) return;
    this.calFrom = this.data.today;
    this.buildCalendar();
    this.applyFilter();
  }
  night(u: StayUnitItem, d: string) { return u.nights.find(n => n.date === d); }
  /** A tapped night opens the slide panel: who sleeps there, and "Fill a vacant bed". */
  openCell(u: StayUnitItem, d: string) {
    this.expanded = '';
    this.resetPicker();
    this.cellAt = { unitId: u._id, date: d };
    this.refreshCell();
  }
  closeCell() { this.cellAt = null; this.cell = null; }
  private refreshCell() {
    const at = this.cellAt;
    const u = at && this.data?.units.find(x => x._id === at.unitId);
    if (!at || !u) { this.cell = null; return; }
    this.cell = { unit: u, date: at.date, who: u.stays.filter(s => s.from <= at.date && s.to > at.date), free: this.freeOn(u, at.date) };
  }
  /** The "No bed" quick picks are for the picked night only: move it to this night. */
  noBedOn(date: string) {
    this.statsNight = date;
    this.load();
  }

  /** A unit's details panel (its own picker starts empty). */
  openUnit(u: StayUnitItem) {
    this.closeCell();
    this.resetPicker();
    this.expanded = u._id;
    this.refreshUnitStays();
  }

  // ── helpers ──────────────────────────────────────────────

  short(d: string): string {
    return d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
  }
  /** "Mon 24 Nov". */
  day(d: string): string {
    return d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  }
  dow(d: string): string { return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2); }
  time(iso: string | null): string { return iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; }

  private async run(fn: () => Promise<unknown>, ok: string) {
    if (this.busy) return;
    this.busy = true;
    try {
      await fn();
      this.notify.openSucessSnackBar(ok);
      await this.load();
    } catch (err: any) {
      this.notify.openErrorSnackBar(err?.error?.message || err?.error?.errors?.[0]?.msg || 'That did not work.');
    } finally {
      this.busy = false;
    }
  }
}

/** B-084: one card in the stay panel's "All their stays". */
export interface StayHistoryItem {
  _id: string; unit: string; from: string; to: string; nights: number;
  /** Against the night being viewed: holds a bed that night, later, or before. */
  when: 'now' | 'next' | 'past';
  /** 'Moved in' / 'Moved out' / '' (not known or not yet). */
  moved: string;
  people: number;
  /** The full stay, when it is in the loaded range (Change stay / Moved out need it). */
  item: StayItem | null;
}

/** Nights from the first night to the leaving morning ('YYYY-MM-DD'). */
export function nightsBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000));
}
