import { Ticket } from '../models/ticket.model';
import { searchTicketsOffline, ticketForQr, ticketIdFromQr } from './lookup-offline';

/** Invented sample bookings (no real people). */
function t(over: Partial<Ticket>): Ticket {
  return { first_name: '', last_name: '', email: '', phone_no: '', shopcart: [], ...over } as unknown as Ticket;
}

const ID_A = 'a1b2c3d4e5f6a1b2c3d4e5f6';
const ID_B = 'b1b2c3d4e5f6a1b2c3d4e5f6';

const bookings: Ticket[] = [
  t({ _id: ID_B, order_id: 12, first_name: 'Ovidia', last_name: 'Tambe', email: 'ovidia.t@example.org', phone_no: '919800044455' }),
  t({ _id: ID_A, order_id: 7, first_name: 'Lucan', last_name: 'Mehrotra', email: 'lucan+fest@example.org', phone_no: '+44 7700 900456',
      reference: 'BLM-55320', paymentOrderId: 'order_Pq9', paymentId: 'pay_Zx1' }),
  t({ _id: 'c1b2c3d4e5f6a1b2c3d4e5f6', first_name: 'Senna', last_name: 'Varga', email: 'senna@example.org', reference: 'BLM-90001' } as any),
];

describe('lookup-offline (P3-6, keep in step with GET /box-office/search)', () => {
  describe('searchTicketsOffline', () => {
    const ids = (q: string) => searchTicketsOffline(bookings, q).map(b => b._id);

    it('matches first name, last name and email, any case, part of the text', () => {
      expect(ids('ovid')).toEqual([ID_B]);
      expect(ids('MEHRO')).toEqual([ID_A]);
      expect(ids('fest@example')).toEqual([ID_A]);
    });

    it('matches "first last" together', () => {
      expect(ids('lucan mehr')).toEqual([ID_A]);
    });

    it('takes the text literally (regex characters do not break the search)', () => {
      expect(ids('lucan+fest')).toEqual([ID_A]);
      expect(ids('(')).toEqual([]);
    });

    it('matches phone numbers ignoring a "+"', () => {
      expect(ids('+91 98')).toEqual([]);            // the space stays, as on the server
      expect(ids('+9198000')).toEqual([ID_B]);
      expect(ids('+44 7700')).toEqual([ID_A]);
    });

    it('matches a numeric text against the whole order id only', () => {
      expect(ids('12')).toEqual([ID_B]);
      expect(ids('13')).toEqual([]);
    });

    it('matches part of the Booking ID (reference)', () => {
      expect(ids('blm-553')).toEqual([ID_A]);
    });

    it('matches payment order id and payment id whole, case kept', () => {
      expect(ids('order_Pq9')).toEqual([ID_A]);
      expect(ids('pay_Zx1')).toEqual([ID_A]);
      expect(ids('order_pq9')).toEqual([]);
      expect(ids('pay_Zx')).toEqual([]);
    });

    it('matches the ticket id', () => {
      expect(ids(ID_A)).toEqual([ID_A]);
    });

    it('sorts by order id, bookings without one first', () => {
      expect(ids('example.org')).toEqual(['c1b2c3d4e5f6a1b2c3d4e5f6', ID_A, ID_B]);
    });

    it('returns nothing for an empty text or an empty copy', () => {
      expect(ids('   ')).toEqual([]);
      expect(searchTicketsOffline(null, 'x')).toEqual([]);
    });
  });

  describe('ticket QR', () => {
    const qr = (o: object) => JSON.stringify(o);

    it('reads the booking id without checking the signature', () => {
      expect(ticketIdFromQr(qr({ _id: ID_A, oid: 7, tid: 'x', sig: 'whatever' }))).toEqual({ ticketId: ID_A, oid: 7 });
    });

    it('refuses anything that is not a ticket QR', () => {
      expect(ticketIdFromQr('https://wallet.example/p?eventid=E&tagid=T1')).toBeNull();
      expect(ticketIdFromQr('{not json')).toBeNull();
      expect(ticketIdFromQr(qr({ _id: ID_A, oid: 7 }))).toBeNull();             // no tid
      expect(ticketIdFromQr(qr({ _id: 'short', oid: 7, tid: 'x' }))).toBeNull();
    });

    it('finds the saved booking when the order number agrees', () => {
      expect(ticketForQr(bookings, qr({ _id: ID_A, oid: 7, tid: 'x' }))?._id).toBe(ID_A);
      expect(ticketForQr(bookings, qr({ _id: ID_A, oid: 8, tid: 'x' }))).toBeNull();
      expect(ticketForQr(bookings, qr({ _id: 'd1b2c3d4e5f6a1b2c3d4e5f6', oid: 1, tid: 'x' }))).toBeNull();
    });
  });
});
