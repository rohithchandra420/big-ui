import { Directive, ElementRef, ViewChild } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Observable } from 'rxjs';

import { EmailBatch, EmailConfig, EmailPreview } from '../../models/email.model';
import { NotificationService } from '../../core/notification.service';
import { RichTextEditorComponent } from '../../shared/rich-text-editor/rich-text-editor.component';
import { isValidEmail, recallTester, rememberTester } from './email-tester';

/**
 * What every "write and send an email" dialog shares: subject + message with
 * {placeholders}, Write / Preview tabs, a test copy, test mode's tester
 * address and today's allowance. The dialogs say who it goes to and which
 * server calls to make.
 */
@Directive()
export abstract class EmailComposeBase {

  @ViewChild(RichTextEditorComponent) editor?: RichTextEditorComponent;
  @ViewChild('subjectInput') subjectInput?: ElementRef<HTMLInputElement>;

  tab: 'write' | 'preview' = 'write';
  subject = '';
  bodyHtml = '';
  tester = recallTester();

  sending = false;
  testing = false;
  previewing = false;
  previewHtml: SafeHtml | null = null;
  previewSubject = '';
  previewTo = '';
  error = '';

  /** Where the last placeholder chip click should insert. */
  private lastFocus: 'subject' | 'body' = 'body';

  protected constructor(
    protected config: EmailConfig,
    protected notificationService: NotificationService,
    private sanitizer: DomSanitizer
  ) { }

  abstract get recipientCount(): number;
  /** The server calls; null = nobody to render the email for. */
  protected abstract previewCall(): Observable<EmailPreview> | null;
  protected abstract testCall(): Observable<{ to: string }> | null;
  protected abstract sendCall(tester?: string): Observable<EmailBatch>;
  protected abstract close(batch?: EmailBatch): void;

  get safeMode(): boolean {
    return !!this.config.safeMode;
  }

  get remaining(): number | null {
    const r = this.config.remainingToday;
    return r === undefined ? null : r;
  }

  get overCap(): boolean {
    return this.remaining !== null && this.recipientCount > this.remaining;
  }

  get hasMessage(): boolean {
    return this.bodyHtml.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0;
  }

  get contentValid(): boolean {
    return this.subject.trim().length > 0 && this.subject.length <= 200 && this.hasMessage;
  }

  get testerValid(): boolean {
    return !this.safeMode || isValidEmail(this.tester);
  }

  get canSend(): boolean {
    return this.contentValid && this.recipientCount > 0 && this.testerValid && !this.overCap && !this.sending;
  }

  // ── Placeholders ──────────────────────────────────────

  focus(target: 'subject' | 'body') {
    this.lastFocus = target;
  }

  insertPlaceholder(name: string) {
    const token = `{${name}}`;
    if (this.lastFocus === 'subject' && this.subjectInput) {
      const input = this.subjectInput.nativeElement;
      const start = input.selectionStart ?? this.subject.length;
      const end = input.selectionEnd ?? this.subject.length;
      this.subject = this.subject.slice(0, start) + token + this.subject.slice(end);
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      this.editor?.insertText(token);
    }
  }

  // ── Preview / test / send ─────────────────────────────

  showPreview() {
    this.tab = 'preview';
    const call = this.previewCall();
    if (!call) return;
    this.previewing = true;
    this.previewHtml = null;
    call.subscribe({
      next: p => {
        this.previewing = false;
        this.previewSubject = p.subject;
        this.previewTo = p.to;
        // Server-built and server-sanitized; shown in a sandboxed iframe (no scripts).
        this.previewHtml = this.sanitizer.bypassSecurityTrustHtml(p.html);
      },
      error: err => {
        this.previewing = false;
        this.error = err?.error?.message || 'Could not build the preview';
      }
    });
  }

  sendTest() {
    if (!this.contentValid || this.testing) return;
    const call = this.testCall();
    if (!call) return;
    this.testing = true;
    call.subscribe({
      next: res => {
        this.testing = false;
        this.notificationService.openSucessSnackBar(`Test email sent to ${res.to}`);
      },
      error: err => {
        this.testing = false;
        this.notificationService.openErrorSnackBar(err?.error?.message || 'Could not send the test email');
      }
    });
  }

  send() {
    if (!this.canSend) return;
    this.sending = true;
    this.error = '';
    if (this.safeMode) rememberTester(this.tester);
    this.sendCall(this.safeMode ? this.tester.trim() : undefined).subscribe({
      next: batch => this.close(batch),
      error: err => {
        this.sending = false;
        this.error = err?.error?.message || 'Could not start sending. Please try again.';
      }
    });
  }

  cancel() {
    this.close();
  }
}
