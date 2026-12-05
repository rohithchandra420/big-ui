import { Shopcart, Ticket } from '../models/ticket.model';
import { BandRow, applyLocally, currentBandCode, findSavedPass, lookupBandOffline, offlineBandRefusal } from './backup-offline';

// PWA Phase 4: what a backup gate phone decides offline (keep in step with
// big-api utils/backupGate.js + utils/bands.js).
describe('backup-offline', () => {
  const url = (tag: string) => `https://wallet.example/pay?eventid=BIG9&tagid=${tag}`;
  const pass = (id: string, extra: Partial<Shopcart> = {}): Shopcart => ({
    _id: id, category: 'festival_pass', item_name: 'Festival Pass', item_quantity: 1, order_id: 1,
    admissionId: '', isAdmitted: false, isActive: true,
    name: 'Tavi Mendes', phone_no: '9000000000', email: 'tavi@example.com', ...extra
  } as Shopcart);
  const ticket = (id: string, items: Shopcart[], order = 41): Ticket =>
    ({ _id: id, order_id: order, first_name: 'X', last_name: 'Y', shopcart: items } as unknown as Ticket);

  const bands: BandRow[] = [
    { c: 'BIG9:A1', p: 'p1', s: 'a' },
    { c: 'BIG9:OLD', p: 'p1', s: 'r' },
    { c: 'BIG9:S1', p: null, s: 'a', st: 1 }
  ];

  it('finds the pass and its current band', () => {
    const t = ticket('t1', [pass('p1')]);
    expect(findSavedPass([t], 'p1')?.ticket._id).toBe('t1');
    expect(findSavedPass([t], 'nope')).toBeNull();
    expect(currentBandCode('p1', bands)).toBe('BIG9:A1');
    expect(currentBandCode('p2', bands)).toBeNull();
  });

  describe('lookupBandOffline', () => {
    const tickets = [ticket('t1', [pass('p1', { name: 'Odile Varga', isAdmitted: true })])];
    it('an unused band is unknown', () => {
      expect(lookupBandOffline(url('NEW'), bands, tickets)).toEqual({ state: 'unknown', code: 'BIG9:NEW' });
    });
    it('names the owner of a used band from the saved bookings', () => {
      const r = lookupBandOffline(url('A1'), bands, tickets) as any;
      expect(r.state).toBe('active');
      expect(r.owner.name).toBe('Odile Varga');
      expect(r.owner.ticketId).toBe('t1');
    });
    it('flags replaced and staff bands', () => {
      expect((lookupBandOffline(url('OLD'), bands, tickets) as any).state).toBe('replaced');
      expect((lookupBandOffline(url('S1'), bands, tickets) as any).owner.kind).toBe('staff');
    });
    it('refuses a ticket QR', () => {
      expect('error' in lookupBandOffline('{"_id":"x","oid":1}', bands, tickets)).toBeTrue();
    });
  });

  describe('offlineBandRefusal', () => {
    it('Admit: details complete, not admitted, band unused', () => {
      expect(offlineBandRefusal('admit', pass('p2'), url('NEW'), bands)).toBeNull();
      expect(offlineBandRefusal('admit', pass('p2', { email: '' }), url('NEW'), bands)).toContain('incomplete');
      expect(offlineBandRefusal('admit', pass('p2', { isAdmitted: true }), url('NEW'), bands)).toContain('Already admitted');
      expect(offlineBandRefusal('admit', pass('p2'), url('A1'), bands)).toContain('already used');
      expect(offlineBandRefusal('admit', pass('p2'), url('OLD'), bands)).toContain('replaced');
    });
    it('Link: admitted pass with no band', () => {
      expect(offlineBandRefusal('link', pass('p2', { isAdmitted: true }), url('NEW'), bands)).toBeNull();
      expect(offlineBandRefusal('link', pass('p2'), url('NEW'), bands)).toContain('Use Admit');
      expect(offlineBandRefusal('link', pass('p1', { isAdmitted: true }), url('NEW'), bands)).toContain('Replace band');
    });
    it('Replace: needs a current band and a different, unused one', () => {
      const p1 = pass('p1', { isAdmitted: true });
      expect(offlineBandRefusal('replace', p1, url('NEW'), bands)).toBeNull();
      expect(offlineBandRefusal('replace', p1, url('A1'), bands)).toContain('already has');
      expect(offlineBandRefusal('replace', pass('p2', { isAdmitted: true }), url('NEW'), bands)).toContain('Link band');
    });
    it('only Festival Passes', () => {
      expect(offlineBandRefusal('admit', pass('p3', { category: 'stay_pass', item_name: 'Tent' }), url('NEW'), bands)).toContain('Festival');
    });
  });

  describe('applyLocally', () => {
    it('Admit: the pass shows admitted and the band counts as used', () => {
      const tickets = [ticket('t1', [pass('p2')])];
      const r = applyLocally('admit', 'p2', 'BIG9:NEW', tickets, bands);
      expect(r.tickets[0].shopcart[0].isAdmitted).toBeTrue();
      expect(r.tickets[0].shopcart[0].band).toBe('offline:BIG9:NEW');
      expect(currentBandCode('p2', r.bands)).toBe('BIG9:NEW');
      expect(offlineBandRefusal('admit', pass('p9'), url('NEW'), r.bands)).toContain('already used');
      // The input is not changed.
      expect(tickets[0].shopcart[0].isAdmitted).toBeFalse();
    });
    it('Replace: the old band shows replaced', () => {
      const r = applyLocally('replace', 'p1', 'BIG9:NEW', [ticket('t1', [pass('p1', { isAdmitted: true, band: 'b1' })])], bands);
      expect(r.bands.find(b => b.c === 'BIG9:A1')?.s).toBe('r');
      expect(currentBandCode('p1', r.bands)).toBe('BIG9:NEW');
    });
  });
});
