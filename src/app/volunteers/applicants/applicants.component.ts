import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { EventService } from '../../core/event.service';
import { AuthService } from '../../core/auth.service';
import { ConfirmationService } from '../../shared/confirm-dialog/confirmation.service';
import { EventItem } from '../../models/event.model';
import { NotificationService } from '../../core/notification.service';
import { ViewModeService } from '../../core/view-mode.service';
import { SortGetter, TableSort } from '../../shared/table-sort/table-sort';
import { AppliedChip, SortOption } from '../../shared/list-toolbar/list-toolbar.component';
import { CARD_STEP } from '../../shared/show-more/show-more.component';
import { loadExcelJS } from '../../admin/user-registery/bulk-users/bulk-users.component';
import { ApplicantsService } from './applicants.service';
import { responsesFrom, scoredFrom } from './applicant-sheets';
import {
  ApplicantDetail, ApplicantList, ApplicantRow, ApplicantsPage, ApplicantStatus, ImportResult, LIST_LABEL, LISTS, MODE_LABEL, reasonLabel, SLOT_MINUTES,
  ResponsesSheet, Round, ScoredTab, SIGNALS, STATUS_LABEL, STATUSES
} from './applicants.model';

type SortKey = 'rank' | 'name' | 'score' | 'interview' | 'slot';
type Mode = 'closed' | 'view' | 'import' | 'schedule' | 'interview' | 'questions' | 'move' | 'select' | 'rejected' | 'deferred';
interface CountChip<K> { key: K; label: string; count: number }

/**
 * Volunteers › Applicants (Volunteer Intake VR1, user-approved 2026-12-28):
 * the people who applied through the volunteer form, in priority order (list,
 * then form score), with everything from the form and the scoring workbook.
 * One round per event: the page follows the sidebar's event and imports into
 * it; the Round picker opens any earlier round, archived events too (user,
 * 2026-12-28). Top roles + the Volunteer TL only (the server checks every
 * request). VR1 = import + view; interviews and decisions later.
 */
@Component({
  selector: 'app-applicants',
  templateUrl: './applicants.component.html',
  styleUrls: ['./applicants.component.css']
})
export class ApplicantsComponent implements OnInit, OnDestroy {
  /** The sidebar's event: where an import goes, and the round shown first. */
  sidebarEvent: EventItem | null = null;
  /** Round picker options (stored): every round with applicants + the sidebar's event. */
  roundOptions: Round[] = [];
  page: ApplicantsPage | null = null;
  /** Built in apply() — the template never iterates a getter. */
  rows: ApplicantRow[] = [];
  loading = false;
  loadError = '';
  search = '';
  /** Lists shown; default every scored list (Not scored = the duplicates, hidden). */
  lists = new Set<ApplicantList>(LISTS.filter(l => l !== 'unscored'));
  status: ApplicantStatus | '' = '';
  /** "My interviews": only calls with me as the interviewer. */
  mine = false;
  listChips: CountChip<ApplicantList>[] = [];
  statusChips: CountChip<ApplicantStatus>[] = [];

  mode: Mode = 'closed';
  selected: ApplicantRow | null = null;
  detail: ApplicantDetail | null = null;
  detailError = '';
  openAnswers = new Set<number>();

  // Import panel
  responsesName = '';
  scoredName = '';
  responses: ResponsesSheet | null = null;
  scored: ScoredTab[] | null = null;
  preview: ImportResult | null = null;
  importError = '';
  busy = false;

  // VR2: picking several to schedule (ids), and the picked rows handed to the schedule panel (stored).
  picked = new Set<string>();
  pickedRows: ApplicantRow[] = [];
  /** Move a call (small form in the panel). */
  moveForm = { date: '', from: '', minutes: 15 };
  moveError = '';
  private isTop = false;
  private myId = '';

  /** VR3: the Decision meeting replaces the list while it is open. */
  meeting = false;
  readonly reasonLabel = reasonLabel;
  readonly modeLabel = MODE_LABEL;
  readonly minutesList = SLOT_MINUTES;
  readonly listLabel = LIST_LABEL;
  readonly statusLabel = STATUS_LABEL;
  readonly signals = SIGNALS;

  private sub = new Subscription();

  constructor(
    private events: EventService,
    private auth: AuthService,
    private confirm: ConfirmationService,
    private applicants: ApplicantsService,
    private notify: NotificationService,
    private viewMode: ViewModeService
  ) {}

  ngOnInit() {
    this.sub.add(this.auth.user.subscribe(u => { this.isTop = ['DEV', 'DIR', 'ADMIN'].includes(u?.role || ''); this.myId = u?._id || ''; }));
    this.sub.add(this.events.activeEvent.subscribe(ev => {
      const changed = ev?._id !== this.sidebarEvent?._id;
      this.sidebarEvent = ev;
      if (changed || !this.page) { this.close(); this.load(ev?._id); }
    }));
  }

  ngOnDestroy() { this.sub.unsubscribe(); }

  /** The round shown. */
  get roundId(): string { return this.page?.event?._id || ''; }

  async load(eventId?: string) {
    this.loading = !this.page;
    this.loadError = '';
    try {
      this.page = await this.applicants.list(eventId ?? (this.roundId || undefined));
      this.buildRounds();
      if (this.selected) this.selected = this.page.rows.find(r => r._id === this.selected!._id) || null;
      this.buildChips();
      // Picks that are no longer open (scheduled meanwhile) drop out
      const open = new Set(this.page.rows.filter(r => this.canPick(r)).map(r => r._id));
      this.picked = new Set([...this.picked].filter(id => open.has(id)));
    } catch (err: any) {
      this.loadError = err?.error?.message || 'Could not load the applicants.';
    } finally {
      this.loading = false;
      this.refilter();
    }
  }

  pickRound(id: string) {
    if (!id || id === this.roundId) return;
    this.close();
    this.load(id);
  }

  private buildRounds() {
    const rounds = [...(this.page?.rounds || [])];
    const add = (r: Round | null) => { if (r && !rounds.some(x => x._id === r._id)) rounds.unshift({ ...r, count: 0 }); };
    add(this.page?.event || null);
    if (this.sidebarEvent) add({ _id: this.sidebarEvent._id, name: this.sidebarEvent.name, status: this.sidebarEvent.status || '' });
    this.roundOptions = rounds;
  }

  private buildChips() {
    const rows = this.page?.rows || [];
    const count = (f: (r: ApplicantRow) => boolean) => rows.filter(f).length;
    this.listChips = LISTS.map(l => ({ key: l, label: LIST_LABEL[l], count: count(r => r.list === l) })).filter(c => c.count > 0);
    this.statusChips = STATUSES.map(s => ({ key: s, label: STATUS_LABEL[s], count: count(r => r.status === s) })).filter(c => c.count > 0);
  }

  apply() {
    const q = this.search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    this.rows = (this.page?.rows || []).filter(r =>
      this.lists.has(r.list)
      && (!this.status || r.status === this.status)
      && (!this.mine || (!!r.interviewerId && r.interviewerId === this.page?.me))
      && (!q || r.name.toLowerCase().includes(q) || r.email.includes(q) || (digits.length >= 3 && r.phone.replace(/\D/g, '').includes(digits))));
    if (this.sort.key) this.rows = this.sort.apply(this.rows, this.sortGetters);
  }

  sort = new TableSort<SortKey>(null, 'asc', () => this.refilter());
  readonly sortGetters: Record<SortKey, SortGetter<ApplicantRow>> = {
    rank: r => r.rank, name: r => r.name.toLowerCase(), score: r => r.score,
    interview: r => r.interviewScore, slot: r => (r.slotAt ? Date.parse(r.slotAt) : null)
  };
  readonly sortOptions: SortOption[] = [
    { key: 'rank', label: 'Priority' }, { key: 'name', label: 'Name' }, { key: 'score', label: 'Form score' },
    { key: 'interview', label: 'Interview score' }, { key: 'slot', label: 'Interview slot' }
  ];

  toggleList(l: ApplicantList) {
    if (this.lists.has(l)) this.lists.delete(l); else this.lists.add(l);
    this.refilter();
  }

  toggleMine() { this.mine = !this.mine; this.refilter(); }

  /** How many calls I have this round (for the chip). */
  get myCount(): number { return (this.page?.rows || []).filter(r => r.interviewerId && r.interviewerId === this.page?.me).length; }

  // ── VR2: pick several, then schedule ──

  /** Only people with no call and no decision can be picked. */
  canPick(r: ApplicantRow): boolean { return !r.slotAt && r.status === 'new'; }

  togglePick(r: ApplicantRow, ev?: Event) {
    ev?.stopPropagation();
    if (!this.canPick(r)) return;
    const next = new Set(this.picked);
    if (next.has(r._id)) next.delete(r._id); else next.add(r._id);
    this.picked = next;
  }

  get shownPickable(): ApplicantRow[] { return this.rows.filter(r => this.canPick(r)); }
  get allShownPicked(): boolean { const s = this.shownPickable; return !!s.length && s.every(r => this.picked.has(r._id)); }

  toggleAllShown() {
    const s = this.shownPickable;
    this.picked = this.allShownPicked ? new Set([...this.picked].filter(id => !s.some(r => r._id === id))) : new Set([...this.picked, ...s.map(r => r._id)]);
  }

  clearPicks() { this.picked = new Set(); }

  startSchedule() {
    if (!this.picked.size || !this.roundId) return;
    this.pickedRows = (this.page?.rows || []).filter(r => this.picked.has(r._id));
    this.selected = null;
    this.mode = 'schedule';
  }

  async scheduled() {
    this.picked = new Set();
    this.close();
    await this.load();
  }

  /** The slot line of a row ("Mon 5 Jan, 10:15 · name"); '' = none. */
  slotOf(r: ApplicantRow): boolean { return !!r.slotAt; }
  isMineSlot(r: ApplicantRow): boolean { return !!r.interviewerId && r.interviewerId === this.page?.me; }

  // ── VR2: the call and the interview, from the detail panel ──

  canChangeCall(d: ApplicantDetail | null): boolean {
    // Once the interview is finished (or a decision is made) the call is history: no Move / Cancel.
    if (!d?.interview?.scheduledAt || d.interview.state === 'done' || d.status !== 'interview-scheduled') return false;
    return this.isTop || d.interview.interviewerId === (this.page?.me || this.myId);
  }

  startInterview() { if (this.detail) this.mode = 'interview'; }

  async interviewSaved() { await this.reopen(); }

  private async reopen() {
    const r = this.selected;
    await this.load();
    const fresh = r ? (this.page?.rows || []).find(x => x._id === r._id) : null;
    if (fresh) await this.open(fresh); else this.close();
  }

  startMove() {
    const iv = this.detail?.interview;
    if (!iv?.scheduledAt) return;
    const d = new Date(iv.scheduledAt);
    const pad = (n: number) => String(n).padStart(2, '0');
    this.moveForm = { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, from: `${pad(d.getHours())}:${pad(d.getMinutes())}`, minutes: iv.minutes || 15 };
    this.moveError = '';
    this.mode = 'move';
  }

  async saveMove() {
    const d = this.detail;
    if (!d || this.busy || !this.moveForm.date || !this.moveForm.from) return;
    this.busy = true;
    this.moveError = '';
    try {
      await this.applicants.moveCall(d._id, { ...this.moveForm });
      this.notify.openSucessSnackBar(`Call moved: ${d.name}`);
      await this.reopen();
    } catch (err: any) {
      this.moveError = err?.error?.message || 'Could not move the call.';
    } finally {
      this.busy = false;
    }
  }

  cancelCall() {
    const d = this.detail;
    if (!d) return;
    this.confirm.confirm({ title: 'Cancel Call', message: `Cancel the interview call with ${d.name}? They go back to New and can be scheduled again.`, confirmText: 'Cancel call', danger: true })
      .subscribe(async ok => {
        if (!ok) return;
        try {
          await this.applicants.cancelCall(d._id);
          this.notify.openSucessSnackBar(`Call cancelled: ${d.name}`);
          await this.reopen();
        } catch (err: any) {
          this.notify.openErrorSnackBar(err?.error?.message || 'Could not cancel the call.');
        }
      });
  }

  // ── VR3: decisions ──

  get canSelectNow(): boolean { return !!this.detail && this.detail.interview.state === 'done' && this.detail.status !== 'selected'; }
  get canDecideNow(): boolean { return !!this.detail && this.detail.status !== 'selected'; }

  startDecision(kind: 'select' | 'rejected' | 'deferred') { if (this.detail) this.mode = kind; }

  async decisionDone() { await this.reopen(); }

  openMeeting() { this.close(); this.meeting = true; }
  closeMeeting() { this.meeting = false; }
  async meetingChanged() { await this.load(); }

  openQuestions() { this.selected = null; this.mode = 'questions'; }

  /** Back from a sub-form to the applicant (or close). */
  backToView() { if (this.selected && this.detail) this.mode = 'view'; else this.close(); }

  panelClosed() {
    if (['interview', 'move', 'select', 'rejected', 'deferred'].includes(this.mode) && this.detail) { this.mode = 'view'; return; }
    this.close();
  }

  setStatus(s: ApplicantStatus | '') {
    this.status = this.status === s ? '' : s;
    this.refilter();
  }

  // ── Phone cards ──

  cardLimit = CARD_STEP;
  get cardsView(): boolean { return this.viewMode.cards('applicants'); }
  get isPhone(): boolean { return this.viewMode.isPhone; }
  get cardRows(): ApplicantRow[] { return this.rows.slice(0, this.cardLimit); }
  showMoreCards() { this.cardLimit += CARD_STEP; }

  refilter() {
    this.cardLimit = CARD_STEP;
    this.apply();
    this.rebuildApplied();
  }

  appliedChips: AppliedChip[] = [];
  private rebuildApplied() {
    const chips: AppliedChip[] = [];
    if (this.status) chips.push({ id: 'status', label: STATUS_LABEL[this.status] });
    if (this.mine) chips.push({ id: 'mine', label: 'My interviews' });
    if (this.sort.key) {
      const o = this.sortOptions.find(x => x.key === this.sort.key);
      chips.push({ id: 'sort', label: `Sort: ${o?.label ?? this.sort.key}`, icon: this.sort.dir === 'asc' ? 'arrow_upward' : 'arrow_downward' });
    }
    this.appliedChips = chips;
  }

  removeChip(id: string) {
    if (id === 'sort') { this.sort.set(null, 'asc'); return; }
    if (id === 'mine') { this.mine = false; this.refilter(); return; }
    this.status = '';
    this.refilter();
  }

  clearChips() {
    this.status = '';
    this.mine = false;
    this.sort.set(null, 'asc');
  }

  /** Signal bar height in px (0–5 → 4–18). */
  barHeight(v: number | null): number { return v === null || v === undefined ? 3 : 4 + Math.round(v * 2.8); }
  /** Signal bar width in % (0–5). */
  barWidth(v: number | null): number { return v ? Math.max(0, Math.min(5, v)) * 20 : 0; }

  listTone(l: ApplicantList): string { return 'vi-l-' + l; }

  /** Signals column header tooltip (how the scoring workbook rates people). */
  readonly signalsHelp = 'Effort (25 pts) · Responsibility (25) · Life stage (20) · Motivation (20) · Hands-on (10). '
    + 'Each rated 0–5 from the form answers; taller bar = higher.';

  /** One row's signals as text, for its bars' tooltip ("Effort 4 · Responsibility 3 · …"; "–" = not rated). */
  signalText(r: { signals: ApplicantRow['signals'] }): string {
    return SIGNALS.map(s => `${s.label} ${r.signals?.[s.key] ?? '–'}`).join(' · ');
  }

  trackRow = (_: number, r: ApplicantRow) => r._id;
  trackRound = (_: number, r: Round) => r._id;
  trackChip = (_: number, c: CountChip<string>) => c.key;
  trackKey = (_: number, s: { key: string }) => s.key;
  trackIndex = (i: number) => i;

  // ── Detail panel ──

  async open(r: ApplicantRow) {
    this.selected = r;
    this.mode = 'view';
    this.detail = null;
    this.detailError = '';
    this.openAnswers = new Set();
    try {
      const d = await this.applicants.detail(r._id);
      if (this.selected?._id === r._id) this.detail = d;
    } catch (err: any) {
      this.detailError = err?.error?.message || 'Could not load this applicant.';
    }
  }

  toggleAnswer(i: number) {
    if (this.openAnswers.has(i)) this.openAnswers.delete(i); else this.openAnswers.add(i);
  }

  toggleAllAnswers() {
    const n = this.detail?.answers.length || 0;
    this.openAnswers = this.openAnswers.size === n ? new Set() : new Set(Array.from({ length: n }, (_, i) => i));
  }

  close() { this.mode = 'closed'; this.selected = null; this.detail = null; }

  get panelTitle(): string {
    if (this.mode === 'import') return 'Import applicant sheets';
    if (this.mode === 'schedule') return 'Schedule interviews';
    if (this.mode === 'questions') return 'Interview questions';
    if (this.mode === 'interview') return `Interview · ${this.selected?.name || ''}`;
    if (this.mode === 'move') return `Move call · ${this.selected?.name || ''}`;
    if (this.mode === 'select') return `Select · ${this.selected?.name || ''}`;
    if (this.mode === 'rejected') return `Reject · ${this.selected?.name || ''}`;
    if (this.mode === 'deferred') return `Defer · ${this.selected?.name || ''}`;
    return this.selected?.name || '';
  }
  get panelIcon(): string {
    return ({ import: 'upload_file', schedule: 'event_available', questions: 'quiz', interview: 'record_voice_over', move: 'schedule', select: 'how_to_reg', rejected: 'block', deferred: 'schedule' } as Record<string, string>)[this.mode] || 'person_search';
  }
  get panelSubtitle(): string {
    if (this.mode === 'import') return 'Form responses + scoring workbook (.xlsx)';
    if (this.mode === 'schedule') return `${this.pickedRows.length} applicant${this.pickedRows.length === 1 ? '' : 's'} · one call each`;
    if (this.mode === 'questions') return this.page?.event?.name || '';
    const r = this.selected;
    return r ? `#${r.rank} · ${LIST_LABEL[r.list]}${r.score !== null ? ' · ' + r.score : ''}` : '';
  }

  // ── Import ──

  startImport() {
    this.selected = null;
    this.mode = 'import';
    this.responses = null; this.scored = null; this.preview = null;
    this.responsesName = ''; this.scoredName = '';
    this.importError = '';
  }

  async pickFile(kind: 'responses' | 'scored', input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importError = '';
    this.preview = null;
    try {
      const ExcelJS = await loadExcelJS();
      const book = new ExcelJS.Workbook();
      await book.xlsx.load(await file.arrayBuffer());
      if (kind === 'responses') { this.responses = responsesFrom(book); this.responsesName = file.name; }
      else { this.scored = scoredFrom(book); this.scoredName = file.name; }
    } catch (err: any) {
      if (kind === 'responses') { this.responses = null; this.responsesName = ''; } else { this.scored = null; this.scoredName = ''; }
      this.importError = err?.message?.startsWith('This') || err?.message?.startsWith('Tab') ? err.message : 'Could not read this file. Download the sheet as Microsoft Excel (.xlsx) and try again.';
    }
    if (this.responses && this.scored) this.check();
  }

  get scoredRowCount(): number { return (this.scored || []).reduce((n, t) => n + t.rows.length, 0); }

  /** Import goes into the sidebar's event only. */
  get canImport(): boolean { return !!this.sidebarEvent; }

  /** Dry run: the counts before anything is saved. */
  async check() {
    if (!this.responses || !this.scored || !this.sidebarEvent || this.busy) return;
    this.busy = true;
    this.importError = '';
    try {
      this.preview = await this.applicants.import(this.sidebarEvent._id, this.responses, this.scored, true);
    } catch (err: any) {
      this.preview = null;
      this.importError = err?.error?.message || 'Could not check the sheets.';
    } finally {
      this.busy = false;
    }
  }

  async confirmImport() {
    const ev = this.sidebarEvent;
    if (!this.responses || !this.scored || !this.preview || !ev || this.busy) return;
    this.busy = true;
    this.importError = '';
    try {
      const res = await this.applicants.import(ev._id, this.responses, this.scored, false);
      this.notify.openSucessSnackBar(`Imported into ${ev.name}: ${res.created} new, ${res.updated} updated`);
      this.close();
      await this.load(ev._id);
    } catch (err: any) {
      this.importError = err?.error?.message || 'Could not import the applicants.';
    } finally {
      this.busy = false;
    }
  }
}
