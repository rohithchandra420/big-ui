import { ApplicantList, ResponsesSheet, ScoredTab } from './applicants.model';

/**
 * Reading the two Google sheets (downloaded as .xlsx) in the browser, for
 * Volunteers › Applicants › Import. The server joins them (big-api
 * utils/applicantImport.js); here we only turn worksheets into plain text rows.
 * `sheet` is an exceljs Worksheet (untyped: exceljs' types need Node).
 */

/** One exceljs cell value as text (dates as ISO, links / rich text / formulas as their text). */
export function cellText(v: any): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.toISOString();
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((t: any) => t.text || '').join('').trim();
    if ('text' in v) return cellText(v.text);
    if ('result' in v) return cellText(v.result);
    if ('hyperlink' in v) return String(v.hyperlink);
    return '';
  }
  return String(v).trim();
}

/** Header cells of row 1 + every later row (with its sheet row number) as text, cut to the header width. */
export function readSheet(sheet: any): { headers: string[]; rows: { number: number; values: string[] }[] } {
  const headers: string[] = [];
  const first = sheet.getRow(1);
  for (let c = 1; c <= (first.cellCount || 0); c++) headers.push(cellText(first.getCell(c).value));
  while (headers.length && !headers[headers.length - 1]) headers.pop();
  const rows: { number: number; values: string[] }[] = [];
  sheet.eachRow({ includeEmpty: false }, (row: any, number: number) => {
    if (number === 1) return;
    const values = headers.map((_, i) => cellText(row.getCell(i + 1).value));
    if (values.some(v => v)) rows.push({ number, values });
  });
  return { headers, rows };
}

const norm = (s: string) => (s || '').toLowerCase().replace(/[^a-z]/g, '');

/** A scoring tab's list from its name ("Young - hold" → young-hold); null = not a list tab (e.g. "How it was scored"). */
export function listOfTab(name: string): Exclude<ApplicantList, 'unscored'> | null {
  const n = norm(name);
  if (n === 'shortlist') return 'shortlist';
  if (n === 'maybe') return 'maybe';
  if (n.startsWith('young')) return 'young-hold';
  if (n === 'no') return 'no';
  return null;
}

/** The form responses workbook: its first sheet with a Timestamp column. Throws a message for the person. */
export function responsesFrom(workbook: any): ResponsesSheet {
  const sheet = (workbook.worksheets || []).find((s: any) => readSheet(s).headers.some(h => norm(h) === 'timestamp'));
  if (!sheet) throw new Error('This does not look like the form responses file: no "Timestamp" column.');
  const { headers, rows } = readSheet(sheet);
  return { headers, rows: rows.map(r => ({ formRow: r.number, values: r.values })) };
}

/** The scoring workbook: every tab named after a list. Throws a message for the person. */
export function scoredFrom(workbook: any): ScoredTab[] {
  const tabs: ScoredTab[] = [];
  for (const s of workbook.worksheets || []) {
    const list = listOfTab(s.name);
    if (!list) continue;
    const { headers, rows } = readSheet(s);
    if (!headers.some(h => norm(h) === 'formrow')) throw new Error(`Tab "${s.name}" has no "Form row" column.`);
    tabs.push({ list, headers, rows: rows.map(r => r.values) });
  }
  if (!tabs.length) throw new Error('This does not look like the scoring workbook: no Shortlist / Maybe / Young - hold / No tabs.');
  return tabs;
}
