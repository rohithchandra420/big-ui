import { cellText, listOfTab, readSheet, responsesFrom, scoredFrom } from './applicant-sheets';

/** A tiny stand-in for an exceljs worksheet: `rows[0]` is row 1 (headers). */
function fakeSheet(name: string, rows: any[][]) {
  const rowOf = (vals: any[]) => ({ cellCount: vals.length, getCell: (c: number) => ({ value: vals[c - 1] }) });
  return {
    name,
    getRow: (n: number) => rowOf(rows[n - 1] || []),
    eachRow: (_opts: any, fn: (row: any, n: number) => void) => rows.forEach((r, i) => fn(rowOf(r), i + 1))
  };
}

describe('applicant-sheets', () => {
  it('cellText reads dates, rich text, links and formulas', () => {
    expect(cellText(null)).toBe('');
    expect(cellText(' 42 ')).toBe('42');
    expect(cellText(7)).toBe('7');
    expect(cellText(new Date('2026-12-01T10:00:00Z'))).toBe('2026-12-01T10:00:00.000Z');
    expect(cellText({ richText: [{ text: 'Hello ' }, { text: 'there' }] })).toBe('Hello there');
    expect(cellText({ text: 'site', hyperlink: 'https://example.com' })).toBe('site');
    expect(cellText({ formula: 'A1', result: 88 })).toBe('88');
  });

  it('readSheet keeps sheet row numbers and skips empty rows', () => {
    const s = readSheet(fakeSheet('x', [['A', 'B', ''], ['1', '2'], ['', ''], ['3', '4']]));
    expect(s.headers).toEqual(['A', 'B']);
    expect(s.rows).toEqual([{ number: 2, values: ['1', '2'] }, { number: 4, values: ['3', '4'] }]);
  });

  it('listOfTab maps the scoring tabs and ignores the others', () => {
    expect(listOfTab('Shortlist')).toBe('shortlist');
    expect(listOfTab('Maybe')).toBe('maybe');
    expect(listOfTab('Young - hold')).toBe('young-hold');
    expect(listOfTab('No')).toBe('no');
    expect(listOfTab('How it was scored')).toBeNull();
  });

  it('responsesFrom finds the Timestamp sheet; scoredFrom needs a Form row column', () => {
    const resp = responsesFrom({ worksheets: [fakeSheet('Form responses 1', [['Timestamp', 'Name'], ['2026-12-01', 'Wren Ashby']])] });
    expect(resp.rows).toEqual([{ formRow: 2, values: ['2026-12-01', 'Wren Ashby'] }]);
    expect(() => responsesFrom({ worksheets: [fakeSheet('S', [['Name']])] })).toThrowError(/Timestamp/);

    const tabs = scoredFrom({ worksheets: [
      fakeSheet('How it was scored', [['List']]),
      fakeSheet('Shortlist', [['Score', 'Form row'], ['88', '2']]),
      fakeSheet('No', [['Score', 'Form row']])
    ] });
    expect(tabs.map(t => t.list)).toEqual(['shortlist', 'no']);
    expect(tabs[0].rows).toEqual([['88', '2']]);
    expect(() => scoredFrom({ worksheets: [fakeSheet('Maybe', [['Score']])] })).toThrowError(/Form row/);
    expect(() => scoredFrom({ worksheets: [fakeSheet('Other', [['Score']])] })).toThrowError(/scoring workbook/);
  });
});
