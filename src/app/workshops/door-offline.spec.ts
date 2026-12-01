import { applyPending, bandCodeFrom, decideDoor, DoorList, resolveOffline, searchDoorList } from './door-offline';
import { WorkshopEntry } from './workshops.model';

// PWA Phase 3 (P3-3): the door's rules on the phone — same cases as big-api
// tests/routers/workshopEntries.test.js and utils/bandCode.js.
const at = (m: number) => new Date(Date.UTC(2026, 11, 1, 10, 0) + m * 60000);
// Registration closes 09:30, cut-off 09:45, start 10:00, end 11:00.
const session = { start: at(0).toISOString(), end: at(60).toISOString(), regOpensAt: null, regClosesAt: at(-30).toISOString(), cutoffAt: at(-15).toISOString(), regManual: null, doorManual: null } as any;
const entry = (passId: string, list: any, extra: Partial<WorkshopEntry> = {}): WorkshopEntry => ({
  _id: 'e' + passId, session: 's1', pass: { _id: passId, name: passId } as any, list, position: 1, late: false,
  addedBy: null, addedAt: '', attendedAt: null, attendedBy: null, ...extra
});
const doorList = (): DoorList => ({
  asOf: at(-60).toISOString(),
  passes: [
    { _id: 'a', name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210', bookingId: 'BK-77', orderId: 501, isAdmitted: true, band: 'BIG7:A1' },
    { _id: 'b', name: 'Ben Ito', email: 'ben@example.com', phone: '9123456780', bookingId: '', orderId: 502, isAdmitted: false, band: null }
  ],
  replaced: [{ code: 'BIG7:A0', pass: 'a', owner: 'Asha Rao', reason: 'lost' }],
  staff: ['BIG7:S1']
});

describe('door-offline (P3-3)', () => {
  describe('bandCodeFrom (same as big-api utils/bandCode.js)', () => {
    it('reads the wallet URL into EVENT:TAG, plain text as-is', () => {
      expect(bandCodeFrom('https://wallet.example/pay?eventid=BIG7&tagid=A1').code).toBe('BIG7:A1');
      expect(bandCodeFrom('https://wallet.example/pay?tag_id=A1').code).toBe('A1');
      expect(bandCodeFrom('  BIG7:A1 ').code).toBe('BIG7:A1');
    });
    it('refuses empty, too short, too long and ticket QRs', () => {
      expect(bandCodeFrom('').error).toBeTruthy();
      expect(bandCodeFrom('ab').error).toBeTruthy();
      expect(bandCodeFrom('x'.repeat(501)).error).toBeTruthy();
      expect(bandCodeFrom(JSON.stringify({ _id: 1, oid: 2 })).error).toContain('ticket');
    });
  });

  describe('resolveOffline (same as personFor)', () => {
    it('finds by band or by pass', () => {
      expect(resolveOffline({ raw: 'BIG7:A1' }, doorList()).pass?._id).toBe('a');
      expect(resolveOffline({ passId: 'a' }, doorList()).pass?.name).toBe('Asha Rao');
    });
    it('staff band, unknown band, replaced band (until checked), not admitted', () => {
      expect(resolveOffline({ raw: 'BIG7:S1' }, doorList()).error?.state).toBe('staff');
      expect(resolveOffline({ raw: 'BIG7:ZZ' }, doorList()).error?.state).toBe('unknown');
      expect(resolveOffline({ raw: 'BIG7:A0' }, doorList()).error?.state).toBe('replaced');
      expect(resolveOffline({ raw: 'BIG7:A0', confirmReplaced: true }, doorList()).pass?._id).toBe('a');
      expect(resolveOffline({ passId: 'b' }, doorList()).error?.state).toBe('not_admitted');
    });
  });

  describe('decideDoor (same as POST …/door)', () => {
    it('door closed before registration closes and after the end', () => {
      expect(decideDoor(session, [], 'a', at(-40)).result).toBeNull();
      expect(decideDoor(session, [], 'a', at(61)).result).toBeNull();
      expect(decideDoor({ ...session, doorManual: false }, [], 'a', at(-20)).result).toBeNull();
    });
    it('on the list: admitted before the cut-off, a late walk-in after', () => {
      expect(decideDoor(session, [entry('a', 'pre')], 'a', at(-20))).toEqual(jasmine.objectContaining({ result: 'admitted', list: 'pre', attended: true }));
      expect(decideDoor(session, [entry('a', 'pre')], 'a', at(-10))).toEqual(jasmine.objectContaining({ result: 'late', list: 'walkin', late: true, attended: false }));
    });
    it('waitlist / walk-ins wait before the cut-off and go in after it', () => {
      expect(decideDoor(session, [entry('a', 'wait')], 'a', at(-20)).result).toBe('waitlisted');
      expect(decideDoor(session, [entry('a', 'walkin')], 'a', at(-20)).result).toBe('walkin');
      expect(decideDoor(session, [entry('a', 'wait')], 'a', at(-10)).result).toBe('admitted');
    });
    it('not on a list: a walk-in; already in: already; let in now: admitted', () => {
      expect(decideDoor(session, [], 'a', at(-20)).result).toBe('walkin');
      expect(decideDoor(session, [entry('a', 'pre', { attendedAt: at(-25).toISOString() })], 'a', at(-20)).result).toBe('already');
      expect(decideDoor(session, [], 'a', at(-20), true).result).toBe('admitted');
    });
  });

  it('searchDoorList: name, email, phone, Booking ID, order number; at least 2 characters', () => {
    expect(searchDoorList(doorList(), 'asha').map(p => p.name)).toEqual(['Asha Rao']);
    expect(searchDoorList(doorList(), 'ben@').length).toBe(1);
    expect(searchDoorList(doorList(), '+91234').map(p => p.name)).toEqual(['Ben Ito']);
    expect(searchDoorList(doorList(), 'bk-77').length).toBe(1);
    expect(searchDoorList(doorList(), '502').map(p => p.name)).toEqual(['Ben Ito']);
    expect(searchDoorList(doorList(), 'a')).toEqual([]);
  });

  it('applyPending replays saved actions in order and marks the rows', () => {
    const rows = applyPending(session, [entry('a', 'pre')], [
      { passId: 'a', letIn: false, at: at(-20) },
      { passId: 'c', letIn: false, at: at(-19) },
      { passId: 'c', letIn: true, at: at(-18) }
    ], id => ({ _id: id, name: 'Chen ' + id } as any));
    const a = rows.find(r => r.pass?._id === 'a')!;
    const c = rows.find(r => r.pass?._id === 'c')!;
    expect(a.attendedAt).toBe(at(-20).toISOString());
    expect(a.pending).toBeTrue();
    expect(c.list).toBe('walkin');
    expect(c.attendedAt).toBe(at(-18).toISOString());
    expect(c.pass?.name).toBe('Chen c');
  });
});
