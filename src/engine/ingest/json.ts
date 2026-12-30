// JSON to CSV text: a list of records, an object holding one list of records ({"data": [...]}), or JSON Lines.
import { EngineError } from '../errors.ts';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Long ids lose digits as JavaScript numbers, so those keep the digits written in the file (where the browser can). */
function exact(this: unknown, _key: string, value: unknown, context?: { source?: string }): unknown {
  return typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value) && /^-?\d+$/.test(context?.source ?? '')
    ? context!.source
    : value;
}
const parse = (s: string): unknown => JSON.parse(s, exact as (k: string, v: unknown) => unknown);

function records(text: string): Rec[] {
  let v: unknown;
  try {
    v = parse(text);
  } catch {
    try {
      v = text.split(/\r?\n/).filter((l) => l.trim() !== '').map(parse);
    } catch {
      throw new EngineError('PARSE_FAILED', 'This is not valid JSON.', null);
    }
  }
  if (isRec(v)) {
    const lists = Object.values(v).filter((x) => Array.isArray(x) && x.length > 0 && x.every(isRec));
    v = lists.length === 1 ? lists[0] : [v];
  }
  if (!Array.isArray(v) || !v.every(isRec))
    throw new EngineError('UNSUPPORTED_FILE', 'The JSON is not a list of records.', { reason: 'json_shape' });
  return v;
}

const cell = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '';
  return `"${(typeof v === 'object' ? JSON.stringify(v) : String(v)).replaceAll('"', '""')}"`;
};

export function jsonToCsv(text: string): { csv: string; rows: number } {
  const rows = records(text.replace(/^\ufeff/, ''));
  const names = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) names.add(k);
  const cols = [...names];
  const lines = [cols.map((c) => cell(c)).join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))];
  return { csv: lines.join('\n') + '\n', rows: cols.length === 0 ? 0 : rows.length };
}
