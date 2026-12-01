import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, distinctUntilChanged } from 'rxjs';
import { BillboardNote, BillboardNoteType, BillboardService } from '../core/billboard.service';
import { ConnectionService } from '../core/offline/connection.service';
import { isNoAnswer, isOfflineNoCopy } from '../core/offline/offline-cache.service';
import { AsOfMode, asOfMode } from '../shared/offline-asof/offline-asof.component';

interface NoteStyle { icon: string; label: string; }

/**
 * Billboard (PWA, see PWA_CONTEXT.md): every announcement the signed-in user
 * received, as post-it notes. Tapping a note opens it as a large post-it;
 * `?n=<id>` (the link a push notification opens) opens that note directly.
 */
@Component({
  selector: 'app-billboard',
  templateUrl: './billboard.component.html',
  styleUrls: ['./billboard.component.css']
})
export class BillboardComponent implements OnInit, OnDestroy {
  readonly TYPES: Record<BillboardNoteType, NoteStyle> = {
    general:  { icon: 'campaign',             label: 'General' },
    urgent:   { icon: 'emergency_home',       label: 'Urgent' },
    schedule: { icon: 'event_repeat',         label: 'Schedule' },
    weather:  { icon: 'thunderstorm',         label: 'Weather' },
    reminder: { icon: 'notifications_active', label: 'Reminder' },
    task:     { icon: 'task_alt',             label: 'Task' },
    email:    { icon: 'mark_email_read',      label: 'Emails sent' },
    meal:     { icon: 'restaurant',           label: 'Meals' },
    sos:      { icon: 'sos',                  label: 'SOS' }
  };
  private readonly ROLE_LABELS: Record<string, string> = {
    DEV: 'Developers', DIR: 'Directors', ADMIN: 'Admins', TL: 'Team Leads', VOL: 'Volunteers'
  };

  notes: BillboardNote[] = [];
  hasMore = false;
  loading = true;
  loadingMore = false;
  loadError = false;
  tab: 'all' | 'unread' = 'all';
  unread = 0;
  open: BillboardNote | null = null;

  // PWA Phase 3 (P3-2): saved copy shown / never saved on this phone.
  asof: AsOfMode | null = null;
  asOfTime: Date | null = null;
  offlineNoCopy = false;
  /** Notes opened while offline: marked read on the server once back online. */
  private readOffline = new Set<string>();
  private allReadOffline = false;
  private loadSub?: Subscription;

  @ViewChild('closeBtn') closeBtn?: ElementRef<HTMLButtonElement>;
  private subs = new Subscription();

  constructor(private billboard: BillboardService, private route: ActivatedRoute, private router: Router,
              private connection: ConnectionService) {}

  ngOnInit(): void {
    this.subs.add(this.billboard.unread$.subscribe(n => this.unread = n));
    // Each ?n= (also a push tapped while the page is already open) reloads, so a
    // brand-new note is there to open.
    // Closing a note drops ?n=, which needs no reload.
    this.subs.add(this.route.queryParamMap.subscribe(p => {
      const n = p.get('n');
      if (n || !this.notes.length) this.load(n);
    }));
    this.subs.add(this.connection.state$.pipe(distinctUntilChanged()).subscribe(state => {
      if (state === 'offline') { if (this.notes.length) this.asof = 'offline'; return; }
      this.sendOfflineReads();
      if (this.asof === 'offline' || this.offlineNoCopy) this.load();
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.loadSub?.unsubscribe();
  }

  get offline(): boolean { return this.connection.state === 'offline'; }

  get shown(): BillboardNote[] {
    return this.tab === 'unread' ? this.notes.filter(n => !n.read) : this.notes;
  }

  /** The saved copy may come first, then the live notes (P3-2). Resolves when done. */
  load(openId: string | null = null): Promise<void> {
    this.loading = !this.notes.length;
    this.loadError = false;
    this.loadSub?.unsubscribe();
    let opened = false;
    return new Promise<void>(resolve => {
      this.loadSub = this.billboard.latest().subscribe({
        next: c => {
          // Opened offline but not yet marked on the server: still shown as read.
          this.notes = c.data.notes.map(n => !n.read && (this.allReadOffline || this.readOffline.has(n._id)) ? { ...n, read: true } : n);
          this.hasMore = c.data.hasMore;
          this.asof = asOfMode(c, this.offline);
          this.asOfTime = c.asOf;
          this.offlineNoCopy = false;
          this.loading = false;
          if (!c.fromCache) this.billboard.refreshUnread();
          const target = !opened && openId && this.notes.find(n => n._id === openId);
          if (target) { opened = true; this.openNote(target); }
        },
        error: err => {
          this.loading = false;
          if (isOfflineNoCopy(err)) this.offlineNoCopy = true;
          else if (this.notes.length && isNoAnswer(err)) this.asof = this.offline ? 'offline' : 'failed';
          else this.loadError = true;
          resolve();
        },
        complete: () => resolve()
      });
    });
  }

  async showOlder(): Promise<void> {
    const last = this.notes[this.notes.length - 1];
    if (!last || this.loadingMore || this.offline) return;
    this.loadingMore = true;
    try {
      const page = await this.billboard.list(last._id);
      this.notes = [...this.notes, ...page.notes];
      this.hasMore = page.hasMore;
    } catch {
      this.loadError = true;
    } finally {
      this.loadingMore = false;
    }
  }

  openNote(note: BillboardNote): void {
    this.open = note;
    if (!note.read) {
      note.read = true;
      // Offline: shown as read now, told to the server once back online.
      if (this.offline) this.readOffline.add(note._id);
      else this.billboard.markRead(note._id).catch(() => { note.read = false; });
    }
    setTimeout(() => this.closeBtn?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  closeNote(): void {
    if (!this.open) return;
    this.open = null;
    // Drop ?n= so a refresh doesn't open it again.
    if (this.route.snapshot.queryParamMap.has('n')) {
      this.router.navigate([], { relativeTo: this.route, queryParams: { n: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  async markAllRead(): Promise<void> {
    const unreadNotes = this.notes.filter(n => !n.read);
    unreadNotes.forEach(n => n.read = true);
    if (this.offline) { this.allReadOffline = true; return; }
    try {
      await this.billboard.markAllRead();
    } catch {
      unreadNotes.forEach(n => n.read = false);
    }
  }

  /** "Team Leads, Volunteers in Operations"; "Only you" for BiG's own private
   *  notes ("Emails sent", Hospitality's Remind-TL tasks — no roles or departments). */
  audience(n: BillboardNote): string {
    if (n.type === 'sos') return 'The SOS team';
    if (n.type === 'email' || (!n.roles.length && !n.departments.length && n.type !== 'meal')) return 'Only you';
    const who = n.roles.length ? n.roles.map(r => this.ROLE_LABELS[r] ?? r).join(', ') : 'Everyone';
    return n.departments.length ? `${who} in ${n.departments.join(', ')}` : who;
  }

  /** Back online: tell the server about notes read while offline. */
  private sendOfflineReads(): void {
    if (this.allReadOffline) {
      this.allReadOffline = false;
      this.readOffline.clear();
      this.billboard.markAllRead().catch(() => undefined);
      return;
    }
    this.readOffline.forEach(id => this.billboard.markRead(id).catch(() => undefined));
    this.readOffline.clear();
  }

  trackById(_: number, n: BillboardNote): string {
    return n._id;
  }
}
