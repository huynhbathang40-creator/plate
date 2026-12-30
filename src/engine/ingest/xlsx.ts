// Plate's own reader for .xlsx and .xlsm: a ZIP of XML files. It reads cell values only, never formulas, macros or links,
// and runs in a throw-away worker (xlsx-runner.ts). Every sheet becomes CSV text, so DuckDB sees one kind of input.
import { unzipSync, strFromU8 } from 'fflate';
import { EngineError } from '../errors.ts';
import { detectHeaderRow, uniqueHeaders } from './header.ts';

/** Unpacked size at which a browser tab runs out of string memory; it also stops a small file that unpacks to gigabytes. */
export const MAX_UNPACKED = 400 * 1024 * 1024;
const MAX_COLUMNS = 16_384;

const unreadable = () => new EngineError('PARSE_FAILED', 'This does not look like a readable Excel workbook.', null);

/** .xlsx is a ZIP (`PK\x03\x04`). Old .xls files and password-protected workbooks are OLE2 (`D0 CF 11 E0`). */
function requireWorkbook(b: Uint8Array): void {
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0)
    throw new EngineError('UNSUPPORTED_FILE', 'Old .xls and password-protected workbooks are not supported.', { reason: 'ole' });
  if (!(b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04))
    throw new EngineError('UNSUPPORTED_FILE', 'This is not an Excel workbook (.xlsx).', null);
}

// -- XML ---------------------------------------------------------------------------------------------------------------

const ENTITY: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const fromCode = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const decode = (s: string): string =>
  s.includes('&')
    ? s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,4}));/gi, (all, hex?: string, dec?: string, name?: string) =>
        hex ? fromCode(parseInt(hex, 16)) : dec ? fromCode(Number(dec)) : (ENTITY[name as string] ?? all),
      )
    : s;
/** Excel writes control characters in text as `_x000D_`. */
const unescapeText = (s: string): string =>
  s.includes('_x') ? s.replace(/_x([0-9a-f]{4})_/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))) : s;

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\s(?:\\w+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return m ? decode(m[1] ?? m[2] ?? '') : null;
}

interface Events {
  /** `tag` is everything between `<` and `>`. Return false to stop reading. */
  open?(name: string, tag: string): boolean | void;
  close?(name: string): boolean | void;
  text?(s: string): void;
}

/** One pass over the document, without building a tree. Names come without their namespace prefix. */
function scan(xml: string, on: Events): void {
  let at = 0;
  while (at < xml.length) {
    const lt = xml.indexOf('<', at);
    if (lt < 0) return;
    if (lt > at) on.text?.(decode(xml.slice(at, lt)));
    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt);
      if (end < 0) throw unreadable();
      at = end + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt);
      if (end < 0) throw unreadable();
      on.text?.(xml.slice(lt + 9, end));
      at = end + 3;
      continue;
    }
    let gt = xml.indexOf('>', lt);
    // A `>` inside a quoted attribute does not end the tag.
    while (gt >= 0 && ((xml.slice(lt, gt).split('"').length - 1) & 1) === 1) gt = xml.indexOf('>', gt + 1);
    if (gt < 0) throw unreadable();
    at = gt + 1;
    const c = xml.charCodeAt(lt + 1);
    if (c === 0x3f || c === 0x21) continue; // <?xml ?> and <!DOCTYPE>: entities declared there are never expanded
    const closing = c === 0x2f;
    const tag = xml.slice(lt + (closing ? 2 : 1), gt);
    const full = /^[^\s/]+/.exec(tag)?.[0] ?? '';
    const name = full.slice(full.indexOf(':') + 1);
    if (closing) {
      if (on.close?.(name) === false) return;
    } else {
      if (on.open?.(name, tag) === false) return;
      if (tag.endsWith('/') && on.close?.(name) === false) return;
    }
  }
}

// -- Workbook ----------------------------------------------------------------------------------------------------------

interface Book {
  sheets: { name: string; path: string }[];
  date1904: boolean;
  read(path: string): string | null;
}

function openBook(bytes: Uint8Array): Book {
  requireWorkbook(bytes);
  const read = (path: string): string | null => {
    let tooBig = false;
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(bytes, {
        filter: (f) => {
          if (f.name.replace(/^\//, '').toLowerCase() !== path.toLowerCase()) return false;
          if (f.originalSize > MAX_UNPACKED) tooBig = true;
          return !tooBig;
        },
      });
    } catch {
      throw unreadable();
    }
    if (tooBig) throw new EngineError('OUT_OF_MEMORY', 'This sheet is too large for the browser.', null);
    const data = Object.values(files)[0];
    return data ? strFromU8(data).replace(/^\ufeff/, '') : null;
  };
  const rels = (path: string) => {
    const out = new Map<string, { target: string; type: string }>();
    scan(read(path) ?? '', {
      open: (n, t) => {
        if (n === 'Relationship') out.set(attr(t, 'Id') ?? '', { target: attr(t, 'Target') ?? '', type: attr(t, 'Type') ?? '' });
      },
    });
    return out;
  };
  const main = [...rels('_rels/.rels').values()].find((r) => r.type.endsWith('/officeDocument'))?.target.replace(/^\//, '') ?? 'xl/workbook.xml';
  if (main.endsWith('.bin')) throw new EngineError('UNSUPPORTED_FILE', 'Binary workbooks (.xlsb) are not supported.', { reason: 'ole' });
  const xml = read(main);
  if (xml === null) throw unreadable();
  const folder = main.includes('/') ? main.slice(0, main.lastIndexOf('/') + 1) : '';
  const links = rels(`${folder}_rels/${main.slice(folder.length)}.rels`);
  const book: Book = { sheets: [], date1904: false, read };
  scan(xml, {
    open: (n, t) => {
      if (n === 'workbookPr') book.date1904 = /^(1|true)$/.test(attr(t, 'date1904') ?? '');
      if (n !== 'sheet') return;
      const link = links.get(/\s\w+:id\s*=\s*["']([^"']*)["']/.exec(t)?.[1] ?? '');
      // Chart sheets have no cells.
      if (!link || !link.type.endsWith('/worksheet')) return;
      const target = link.target.startsWith('/') ? link.target.slice(1) : folder + link.target.replace(/^\.\//, '');
      book.sheets.push({ name: attr(t, 'name') ?? '', path: target });
    },
  });
  if (book.sheets.length === 0) throw new EngineError('UNSUPPORTED_FILE', 'The workbook has no sheets.', null);
  return book;
}

const partOf = (book: Book, file: string) => {
  const first = book.sheets[0]!.path;
  return book.read(first.slice(0, first.lastIndexOf('/', first.lastIndexOf('/') - 1) + 1) + file);
};

function sharedStrings(book: Book): string[] {
  const out: string[] = [];
  let text = '';
  let inText = false;
  let phonetic = false;
  scan(partOf(book, 'sharedStrings.xml') ?? '', {
    open: (n) => {
      if (n === 'si') text = '';
      else if (n === 'rPh') phonetic = true;
      else if (n === 't') inText = !phonetic;
    },
    close: (n) => {
      if (n === 'si') out.push(unescapeText(text));
      else if (n === 'rPh') phonetic = false;
      else if (n === 't') inText = false;
    },
    text: (s) => {
      if (inText) text += s;
    },
  });
  return out;
}

export type DateKind = 'date' | 'time' | null;

/** What a number format shows: a date (with or without a time), a time of day, or a plain number. */
export function dateKind(format: string): DateKind {
  const f = (format.split(';')[0] ?? '')
    .replace(/"[^"]*"|\\.|_.|\*./g, '')
    .replace(/\[(?![hms]+\])[^\]]*\]/gi, '')
    .replace(/general/gi, '')
    .toLowerCase();
  if (/[dy]/.test(f)) return 'date';
  if (/[hs]/.test(f)) return 'time';
  return /m/.test(f) ? 'date' : null;
}

const builtinKind = (id: number): DateKind =>
  (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 58)
    ? 'date'
    : (id >= 18 && id <= 21) || (id >= 32 && id <= 35) || (id >= 45 && id <= 47)
      ? 'time'
      : null;

function cellStyles(book: Book): DateKind[] {
  const custom = new Map<number, DateKind>();
  const out: DateKind[] = [];
  let inXfs = false;
  scan(partOf(book, 'styles.xml') ?? '', {
    open: (n, t) => {
      if (n === 'numFmt') custom.set(Number(attr(t, 'numFmtId')), dateKind(attr(t, 'formatCode') ?? ''));
      else if (n === 'cellXfs') inXfs = true;
      else if (n === 'xf' && inXfs) {
        const id = Number(attr(t, 'numFmtId') ?? 0);
        out.push(custom.has(id) ? (custom.get(id) as DateKind) : builtinKind(id));
      }
    },
    close: (n) => (n === 'cellXfs' ? false : undefined),
  });
  return out;
}

// -- Cells -------------------------------------------------------------------------------------------------------------

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** The shortest digits that round-trip the double, never an exponent; `-0` is `0`. */
export function plainNumber(n: number): string {
  if (n === 0) return '0';
  const s = String(n);
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/i.exec(s);
  if (!m) return s;
  const digits = (m[2] as string) + (m[3] ?? '');
  const point = 1 + Number(m[4]);
  const body =
    point <= 0
      ? '0.' + '0'.repeat(-point) + digits
      : point >= digits.length
        ? digits + '0'.repeat(point - digits.length)
        : digits.slice(0, point) + '.' + digits.slice(point);
  return (m[1] as string) + body;
}

/** An Excel day number as ISO text. Excel counts a 29 February 1900 that never existed, hence the shift before day 60. */
export function serialText(v: number, kind: 'date' | 'time', date1904: boolean): string {
  if (v < 0 || v > 2_958_466) return plainNumber(v);
  const seconds = Math.round(v * 86_400);
  const day = Math.floor(seconds / 86_400);
  const rest = seconds - day * 86_400;
  const time = `${pad(Math.floor(rest / 3600))}:${pad(Math.floor(rest / 60) % 60)}:${pad(rest % 60)}`;
  if (kind === 'time') return day === 0 ? time : plainNumber(v);
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, day < 60 ? 31 : 30);
  const d = new Date(epoch + day * 86_400_000);
  const date = `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return rest === 0 ? date : `${date} ${time}`;
}

function columnOf(ref: string): number {
  let n = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i) & ~32;
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}

type Grid = (string | null)[][];

/** Rows from the first one with a value. `maxRows` stops early. */
function readGrid(book: Book, path: string, maxRows: number | null): { grid: Grid; errors: number } {
  const xml = book.read(path);
  if (xml === null) throw unreadable();
  const strings = sharedStrings(book);
  const kinds = cellStyles(book);
  const grid: Grid = [];
  let errors = 0;
  let first = -1;
  let rowNo = -1;
  let row: (string | null)[] = [];
  let col = -1;
  let type = 'n';
  let style = 0;
  let value: string | null = null;
  let reading = false;

  const cell = (): string | null => {
    if (value === null || value === '') return null;
    switch (type) {
      case 's':
        return strings[Number(value)] || null;
      case 'str':
      case 'inlineStr':
        return unescapeText(value);
      case 'b':
        return value.trim() === '1' || value.trim() === 'true' ? 'true' : 'false';
      case 'e':
        errors++;
        return null;
      case 'd':
        return value.trim().replace('T', ' ').replace(/ 00:00:00(\.0+)?Z?$|Z$/, '');
      default: {
        const n = Number(value);
        if (!Number.isFinite(n)) return value;
        const kind = kinds[style] ?? null;
        return kind ? serialText(n, kind, book.date1904) : plainNumber(n);
      }
    }
  };

  scan(xml, {
    open: (n, t) => {
      if (n === 'row') {
        const r = attr(t, 'r');
        rowNo = r ? Number(r) - 1 : rowNo + 1;
        row = [];
        col = -1;
      } else if (n === 'c') {
        const r = attr(t, 'r');
        col = r ? columnOf(r) : col + 1;
        type = attr(t, 't') ?? 'n';
        style = Number(attr(t, 's') ?? 0);
        value = null;
      } else if (n === 'v' || n === 't') {
        reading = true;
        value ??= '';
      } else if (n === 'rPh') reading = false;
    },
    close: (n) => {
      if (n === 'v' || n === 't') reading = false;
      else if (n === 'c') {
        const v = cell();
        if (v !== null && col >= 0 && col < MAX_COLUMNS) {
          while (row.length < col) row.push(null);
          row[col] = v;
        }
      } else if (n === 'row' && row.length > 0) {
        if (first < 0) first = rowNo;
        const at = rowNo - first;
        if (at < grid.length || at > 1_048_576) throw unreadable();
        if (maxRows !== null && at >= maxRows) return false;
        while (grid.length < at) grid.push([]);
        grid.push(row);
      } else if (n === 'sheetData') return false;
      return undefined;
    },
    text: (s) => {
      if (reading) value += s;
    },
  });
  // A table that starts in column B has no column A.
  const left = grid.reduce((m, r) => Math.min(m, r.findIndex((c) => c !== null) < 0 ? m : r.findIndex((c) => c !== null)), MAX_COLUMNS);
  return { grid: left > 0 && left < MAX_COLUMNS ? grid.map((r) => r.slice(left)) : grid, errors };
}

// -- The two jobs of the worker ----------------------------------------------------------------------------------------

export interface SheetCsv {
  /** UTF-8 CSV bytes: the header row, then every row below it. Every non-NULL field is quoted. */
  bytes: Uint8Array;
  names: string[];
  /** Header names made unique from a blank or repeated cell. */
  header_problems: string[];
  rows: number;
  error_cells: number;
}

export interface SheetInfo {
  sheets: string[];
  sheet: string;
  header_row: number;
}

function pickSheet(book: Book, name: string | null) {
  const s = name === null ? book.sheets[0] : book.sheets.find((x) => x.name === name);
  if (!s) throw new EngineError('UNSUPPORTED_FILE', 'The workbook has no such sheet.', null);
  return s;
}

/** Sheet names, the sheet that will be read and its detected header row (first 60 rows only). */
export function inspectWorkbook(bytes: Uint8Array, sheet: string | null = null): SheetInfo {
  const book = openBook(bytes);
  const s = pickSheet(book, sheet);
  const { grid } = readGrid(book, s.path, 60);
  const width = Math.max(0, ...grid.map((r) => r.length));
  const even = grid.map((r) => [...r, ...Array<null>(width - r.length).fill(null)]);
  return { sheets: book.sheets.map((x) => x.name), sheet: s.name, header_row: detectHeaderRow(even) };
}

const quote = (s: string | null) => (s === null ? '' : '"' + s.replaceAll('"', '""') + '"');

/** One sheet as CSV. `sampleRows` keeps the first N data rows. */
export function sheetToCsv(bytes: Uint8Array, sheet: string | null, headerRow: number, sampleRows: number | null): SheetCsv {
  const book = openBook(bytes);
  const { grid, errors } = readGrid(book, pickSheet(book, sheet).path, sampleRows === null ? null : headerRow + sampleRows);
  const table = grid.slice(headerRow - 1);
  if (table.length === 0) throw new EngineError('PARSE_FAILED', 'The sheet is empty below the header row.', { empty: true });
  const width = table.reduce((m, r) => Math.max(m, r.length), 1);
  const head = Array.from({ length: width }, (_, i) => table[0]![i] ?? null);
  const { names, problems } = uniqueHeaders(head);
  const enc = new TextEncoder();
  // Encoded in blocks: one string of the whole sheet could pass the longest string a browser allows.
  const blocks: Uint8Array[] = [enc.encode(names.map(quote).join(',') + '\n')];
  let lines: string[] = [];
  for (let i = 1; i < table.length; i++) {
    const r = table[i]!;
    let line = '';
    for (let c = 0; c < width; c++) line += (c ? ',' : '') + quote(r[c] ?? null);
    lines.push(line);
    if (lines.length === 20_000 || i === table.length - 1) {
      blocks.push(enc.encode(lines.join('\n') + '\n'));
      lines = [];
    }
  }
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of blocks) {
    out.set(b, at);
    at += b.length;
  }
  return { bytes: out, names, header_problems: problems, rows: table.length - 1, error_cells: errors };
}
