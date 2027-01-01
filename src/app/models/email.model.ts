// Email epic (see EMAIL_CONTEXT.md) — shapes returned by big-api's /emails routes.

export type EmailType = 'ticket' | 'custom' | 'test' | 'medical_report' | 'early_checkin' | 'user';
export type EmailLogStatus = 'queued' | 'sending' | 'sent' | 'failed' | 'skipped';
export type TicketEmailMode = 'unsent' | 'all';
/** Early Check-In (EC2): only bookings with a detail missing, or every booking with a Festival Pass. */
export type CheckinEmailMode = 'missing' | 'all';
/** What Brevo reported after sending (webhook). Null = nothing heard yet. */
export type EmailDeliveryStatus = 'deferred' | 'delivered' | 'spam' | 'bounced' | 'blocked' | 'invalid' | 'error';

export interface EmailDelivery {
  status: EmailDeliveryStatus | null;
  reason?: string | null;
  statusAt?: string | null;
  deliveredAt?: string | null;
  /** Approximate: Apple Mail pre-loads images; some apps block them. */
  firstOpenedAt?: string | null;
  openCount?: number;
  firstClickedAt?: string | null;
  clickCount?: number;
  lastEventAt?: string | null;
  /** Only on the single-email endpoint. */
  events?: { event: string; at: string; reason?: string | null }[];
}

/** GET /emails/config. Only the four access flags are present for people who can't send. */
export interface EmailConfig {
  /** Can send at least one kind of email (Ticket Email). */
  canSend: boolean;
  /** DEV/DIR/ADMIN, a Box Office TL, or anyone with Box Office Manage. */
  canSendTicket?: boolean;
  /** DEV/DIR/ADMIN only. */
  canSendCustom?: boolean;
  /** Early Check-In email (EC2): DEV/DIR/ADMIN or a Box Office TL (not Box Office Manage alone). */
  canSendCheckin?: boolean;
  /** Emails to BiG users: DEV/DIR/ADMIN, to anyone; they also save and delete templates. */
  canSendUsers?: boolean;
  /** Emails to people selected from Applicants: the above + the Volunteer TL. */
  canSendApplicants?: boolean;
  /** Admin > Email Report — DEV/DIR/ADMIN only. */
  canViewReport?: boolean;
  /** Test mode: every email goes only to a tester address typed when sending. */
  safeMode?: boolean;
  dailyCap?: number;
  usedToday?: number;
  remainingToday?: number | null;
  from?: string;
  placeholders?: string[];
  /** What an email to a BiG user can fill in. */
  userPlaceholders?: string[];
}

/** Progress of a background send. */
export interface EmailBatch {
  id: string;
  type: 'ticket' | 'custom' | 'checkin' | 'user';
  total: number;
  done: number;
  sent: number;
  failed: number;
  skipped: number;
  finished: boolean;
  startedAt: string;
  finishedAt: string | null;
}

export interface EmailLogEntry {
  _id: string;
  type: EmailType;
  status: EmailLogStatus;
  event?: { _id: string; name: string } | string | null;
  ticket?: string | null;
  orderId?: number | null;
  /** Emails to BiG users: who it went to. */
  user?: string | null;
  recipientName?: string;
  to: string;
  redirectedTo?: string | null;
  subject: string;
  /** Only on the single-email endpoint (custom/test emails). */
  body?: string | null;
  includeTicket?: boolean;
  sentBy?: { _id: string; name: string; email?: string } | string;
  batchId?: string | null;
  error?: string | null;
  sentAt?: string | null;
  createdAt: string;
  delivery?: EmailDelivery | null;
}

export interface EmailLogPage {
  items: EmailLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  /** Ignores the status/delivery filters (those are the report's cards). */
  summary: {
    byStatus: Partial<Record<EmailLogStatus, number>>;
    byType: Partial<Record<EmailType, number>>;
    /** Sent emails by delivery outcome; 'none' = nothing heard back; 'bounced' = bounced+blocked+invalid. */
    byDelivery?: Partial<Record<EmailDeliveryStatus | 'none', number>>;
    opened?: number;
  };
  /** Everyone who has ever sent, for the "Sent by" filter. */
  senders?: { _id: string; name: string }[];
}

export interface EmailLogQuery {
  type?: EmailType | '';
  status?: EmailLogStatus | '';
  event?: string;
  sentBy?: string;
  ticket?: string;
  /** One BiG user's emails only. */
  user?: string;
  /** 'bounced' covers bounced/blocked/invalid; 'opened' and 'none' (nothing heard back) are report views. */
  delivery?: EmailDeliveryFilter | '';
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  /** B-003: column sort, done by the server (the report is paged). None = newest first. */
  sort?: EmailLogSortKey | null;
  dir?: 'asc' | 'desc';
}

/** The Email Report columns the server can sort. */
export type EmailLogSortKey = 'date' | 'type' | 'recipient' | 'order' | 'subject' | 'status';

export type EmailDeliveryFilter = 'delivered' | 'bounced' | 'deferred' | 'spam' | 'error' | 'opened' | 'none';

export interface EmailPreview {
  to: string;
  subject: string;
  html: string;
}

/** Emails to BiG users (ui 1.101.0): who, and which event {event} stands for. */
export interface UserEmailContent {
  subject: string;
  bodyHtml: string;
  eventId?: string;
}

/** A saved text for emails to users. `builtIn` ones come with the app and can't be changed. */
export interface EmailTemplate {
  _id: string;
  name: string;
  subject: string;
  bodyHtml: string;
  builtIn: boolean;
  updatedAt?: string | null;
}
export type EmailTemplateContent = Pick<EmailTemplate, 'name' | 'subject' | 'bodyHtml'>;

export interface CustomEmailContent {
  subject: string;
  bodyHtml: string;
  includeTicket: boolean;
}
