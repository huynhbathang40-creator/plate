// Plate's own Excel and JSON readers, against files written by three other programs: openpyxl, XlsxWriter and SheetJS.
import { zipSync, strToU8 } from 'fflate';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseDelimited } from '../../../src/engine/ingest/csv.ts';
import type { EngineError } from '../../../src/engine/errors.ts';
import { jsonToCsv } from '../../../src/engine/ingest/json.ts';
import { dateKind, inspectWorkbook, serialText, sheetToCsv } from '../../../src/engine/ingest/xlsx.ts';

const file = (n: string) => new Uint8Array(readFileSync(path.resolve(import.meta.dirname, '../../fixtures', n)));
const table = (c: { bytes: Uint8Array }) => parseDelimited(new TextDecoder().decode(c.bytes), ',', 1e6).filter((r) => r.length > 1);
const problem = (f: () => unknown): EngineError => {
  try {
    f();
  } catch (e) {
    return e as EngineError;
  }
  throw new Error('no error');
};

describe('Excel reader', () => {
  it('reads types, formulas, rich text and a table that starts at B2', () => {
    const b = file('awkward.xlsx');
    expect(inspectWorkbook(b)).toEqual({ sheets: ['Data'], sheet: 'Data', header_row: 1 });
    const c = sheetToCsv(b, null, 1, null);
    expect([c.rows, c.error_cells]).toEqual([2, 1]);
    // XlsxWriter stored that date as day 0 and the long number as 1.234567890123457E+19.
    expect(table(c)).toEqual([
      ['id', 'name', 'when', 'clock', 'price', 'pct', 'ok', 'calc', 'err'],
      ['00123', 'Nguyễn Thắng <&> "x"', '2026-12-30 15:42:07', '18:00:00', '1234.5', '0.1', 'true', '2', ''],
      ['00124', 'line1\nline2', '1899-12-31', '', '-0.0000001', '12345678901234570000', 'false', 'ab', ''],
    ]);
  });

  it('finds the header row on the chosen sheet and keeps every CMS row', () => {
    const b = file('hrrp_two_sheets.xlsx');
    const i = inspectWorkbook(b, 'HRRP');
    expect(i).toEqual({ sheets: ['Notes & help', 'HRRP'], sheet: 'HRRP', header_row: 3 });
    const t = table(sheetToCsv(b, 'HRRP', 3, null));
    expect(t).toHaveLength(18_331);
    const scored = t.slice(1).filter((r) => r[5] !== 'N/A');
    expect(scored).toHaveLength(11_720);
    expect(t[1]!.slice(1, 3).concat(t[1]!.slice(8))).toEqual(['010001', 'AL', '2021-07-01', '2024-06-30']);
  }, 60_000);

  it('gives the same numbers and text as SheetJS', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;
    const rows = Array.from({ length: 300 }, (_, r) =>
      Array.from({ length: 6 }, (_, c) => (r === 0 ? `c${c}` : rnd() < 0.15 ? null : c < 3 ? (rnd() - 0.5) * 10 ** Math.floor(rnd() * 24 - 8) : `ü"${Math.floor(rnd() * 1e6)}, <${c}>`)),
    );
    rows.slice(1).forEach((r, i) => (r[0] = i));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'S');
    for (const bookSST of [true, false]) {
      const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', bookSST }) as ArrayBuffer);
      const got = table(sheetToCsv(bytes, null, 1, null));
      rows.slice(1).forEach((r, i) =>
        r.forEach((v, c) => {
          const g = got[i + 1]![c];
          if (v === null) expect(g).toBe('');
          else if (typeof v === 'number') expect(Number(g)).toBe(v);
          else expect(g).toBe(v);
        }),
      );
    }
  });

  it('knows dates from other number formats', () => {
    for (const f of ['m/d/yyyy', 'yyyy\\-mm\\-dd', '[$-409]d\\-mmm\\-yy;@', 'mmm']) expect(dateKind(f)).toBe('date');
    for (const f of ['h:mm AM/PM', '[h]:mm:ss']) expect(dateKind(f)).toBe('time');
    for (const f of ['General', '0.00', '#,##0 "days"', '[Red]0.0', '_(* #,##0_)', '[$USD] 0', '0.00E+00']) expect(dateKind(f)).toBeNull();
    expect(serialText(1, 'date', false)).toBe('1900-01-01');
    expect([serialText(59, 'date', false), serialText(61, 'date', false), serialText(0, 'date', true)]).toEqual(['1900-02-28', '1900-03-01', '1904-01-01']);
    expect(serialText(46_386.999_999_9, 'date', false)).toBe('2026-12-31');
  });

  it('gives a reason for files it cannot read', () => {
    expect(problem(() => inspectWorkbook(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]))).details).toEqual({ reason: 'ole' });
    expect(problem(() => inspectWorkbook(new Uint8Array([1, 2, 3, 4]))).code).toBe('UNSUPPORTED_FILE');
    expect(problem(() => inspectWorkbook(file('awkward.xlsx').slice(0, 900))).code).toBe('PARSE_FAILED');
    expect(problem(() => inspectWorkbook(zipSync({ 'a.txt': strToU8('x') }))).code).toBe('PARSE_FAILED');
  });
});

describe('JSON reader', () => {
  const t = (s: string) => table({ bytes: new TextEncoder().encode(jsonToCsv(s).csv) });
  it('reads a list, a wrapped list and JSON Lines', () => {
    const want = [['id', 'n', 'x'], ['a,"1"', '1.5', ''], ['b', '', '{"k":[1]}']];
    const [a, b] = ['{"id":"a,\\"1\\"","n":1.5}', '{"id":"b","n":null,"x":{"k":[1]}}'];
    expect(t(`[${a},${b}]`)).toEqual(want);
    expect(t(`{"total":2,"data":[${a},${b}]}`)).toEqual(want);
    expect(t(`${a}\n${b}\n`)).toEqual(want);
  });
  it('refuses other shapes', () => {
    expect(problem(() => jsonToCsv('[1,2]')).details).toEqual({ reason: 'json_shape' });
    expect(problem(() => jsonToCsv('{oops')).code).toBe('PARSE_FAILED');
    expect(jsonToCsv('[]').rows).toBe(0);
  });
});
