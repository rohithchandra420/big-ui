import { rankCovers } from './role-rank';

describe('rankCovers', () => {
  it('covers the same role and below, never above or unknown', () => {
    const order = ['VOL', 'TL', 'ADMIN', 'DIR', 'DEV'];
    order.forEach((a, i) => order.forEach((b, j) => expect(rankCovers(a, b)).toBe(i >= j)));
    expect(rankCovers('', 'VOL')).toBeFalse();
    expect(rankCovers('DEV', '')).toBeFalse();
  });
});
