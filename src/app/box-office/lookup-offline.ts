import { Ticket } from '../models/ticket.model';

/**
 * PWA Phase 3, P3-6: Box Office lookup offline (PWA_CONTEXT.md "P3-6").
 *
 * KEEP IN STEP with big-api `routers/boxOffice.js` GET `/box-office/search`:
 * the gate must find the same bookings from the saved copy as it does online.
 * A booking matches when ANY of these hold (case-insensitive, text taken literally):
 *  - first_name, last_name, email, or "first_name last_name" contains the text;
 *  - phone_no contains the text with every "+" removed (if anything is left);
 *  - the text is a number and equals order_id;
 *  - reference contains the text;
 *  - paymentOrderId or paymentId equals the text (whole, case kept);
 *  - the text is a 24-hex id and equals _id.
 * Results are sorted by order_id, bookings without one first (as MongoDB does).
 */
export function searchTicketsOffline(tickets: Ticket[] | null | undefined, query: string): Ticket[] {
  const q = (query ?? '').trim();
  if (!q || !tickets?.length) return [];
  const lower = q.toLowerCase();
  const phoneQ = q.replace(/\+/g, '').trim().toLowerCase();
  const asNumber = Number(q);
  const isNumber = !isNaN(asNumber);
  const isId = /^[a-f0-9]{24}$/i.test(q);

  const has = (v: unknown, part: string) => v != null && String(v).toLowerCase().includes(part);

  const found = tickets.filter(t =>
    has(t.first_name, lower) ||
    has(t.last_name, lower) ||
    has(t.email, lower) ||
    has(`${t.first_name ?? ''} ${t.last_name ?? ''}`, lower) ||
    (!!phoneQ && has(t.phone_no, phoneQ)) ||
    (isNumber && t.order_id != null && Number(t.order_id) === asNumber) ||
    has(t.reference, lower) ||
    (t.paymentOrderId != null && t.paymentOrderId === q) ||
    (t.paymentId != null && t.paymentId === q) ||
    (isId && String(t._id ?? '').toLowerCase() === lower)
  );

  return found.sort((a, b) => orderKey(a) - orderKey(b));
}

function orderKey(t: Ticket): number {
  return t.order_id == null ? -Infinity : Number(t.order_id);
}

/**
 * The booking id inside a ticket-email QR (JSON `{ _id, oid, tid, sig }`),
 * read WITHOUT checking the signature — only the server can (key never leaves
 * it). Offline the booking opens read-only with "QR not checked offline";
 * nobody can be admitted offline. null = not a ticket QR.
 * Shape rules follow big-api `email/qr.js` verifyPayload.
 */
export function ticketIdFromQr(text: string | null | undefined): { ticketId: string; oid: unknown } | null {
  if (!text || !text.trim().startsWith('{')) return null;
  let data: any;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || typeof data !== 'object' || !data._id || !('oid' in data) || !('tid' in data)) return null;
  const id = String(data._id);
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return { ticketId: id, oid: data.oid };
}

/**
 * The saved booking a QR points to, if the order number agrees (the server
 * refuses a QR whose order number doesn't match its booking, too).
 */
export function ticketForQr(tickets: Ticket[] | null | undefined, text: string): Ticket | null {
  const parsed = ticketIdFromQr(text);
  if (!parsed || !tickets?.length) return null;
  const t = tickets.find(x => String(x._id) === parsed.ticketId);
  if (!t) return null;
  if (parsed.oid != null && t.order_id != null && Number(parsed.oid) !== Number(t.order_id)) return null;
  return t;
}
