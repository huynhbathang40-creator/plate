// First guess for the Analysis screen from the column profile, and what each control may offer. The person can change all of it.
import { YES, type Analysis } from '../../contracts/analysis.ts';
import type { ColumnProfile } from '../../contracts/profile.ts';
import { isMeasure, isRate, pickPrimaryMeasure } from '../../charts/autopick.ts';

type Col = ColumnProfile;
const text = (c: Col) => ['category', 'geo', 'boolean', 'high_card_text', 'year'].includes(c.semantic_type);

export const measureColumns = (cols: readonly Col[]) => cols.filter(isMeasure);
/** Two-value columns where one value means yes. */
export const yesNoColumns = (cols: readonly Col[]) =>
  cols.filter((c) => c.semantic_type === 'boolean' && c.distinct_approx === 2 && [c.min, c.max].filter((v) => YES.includes(String(v).trim().toLowerCase())).length === 1);
/** Yes/no columns that are usually the result people ask about. */
const OUTCOME = /default|churn|fraud|attrition|cancel|return|convert|conversion|readmi|died|death|approved|target|outcome|exited|left|success|won|late|nợ xấu|rời bỏ|hủy/i;
export const groupColumns = (cols: readonly Col[]) => cols.filter((c) => text(c) && c.distinct_approx >= 2 && c.distinct_approx <= 60);
export const focusColumns = (cols: readonly Col[]) => cols.filter((c) => text(c) && c.distinct_approx >= 2 && c.distinct_approx <= 300);

/** A ratio around 1 ("observed / expected") is read as above or below 1. */
const aroundOne = (c: Col) => /ratio|index|tỷ số/i.test(c.name) && Number(c.min) < 1 && Number(c.max) > 1 && Math.abs((c.mean ?? 0) - 1) < 0.5;

const words = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.replace(/s$/, ''));
/** The question names this column ("Which region sells most?" and `Region`). */
const asked = (question: string, c: Col) => {
  const q = new Set(words(question));
  const w = words(c.name);
  return w.length > 0 && w.every((x) => q.has(x));
};

export function suggestAnalysis(cols: readonly Col[], question = ''): Analysis | null {
  const groups = groupColumns(cols);
  const flags = yesNoColumns(cols);
  const outcome = flags.find((c) => OUTCOME.test(c.name) && asked(question, c)) ?? flags.find((c) => OUTCOME.test(c.name));
  // Few groups read best; a very small or large number of them comes last.
  const rest = groups.filter((c) => c !== outcome);
  const by = [...(rest.length > 0 ? rest : groups)].sort((a, b) => Number(asked(question, b)) - Number(asked(question, a)) || Number(b.distinct_approx >= 3 && b.distinct_approx <= 12) - Number(a.distinct_approx >= 3 && a.distinct_approx <= 12) || a.missing - b.missing || a.distinct_approx - b.distinct_approx)[0];
  if (!by) return null;
  const measures = measureColumns(cols);
  const named = measures.find((c) => asked(question, c));
  const ratio = named ? [named].find(aroundOne) : measures.find(aroundOne);
  if (ratio) return { agg: 'share_above', column: ratio.name, threshold: 1, by: by.name, focus: null };
  if (outcome && outcome !== by && !named) return { agg: 'share_yes', column: outcome.name, threshold: null, by: by.name, focus: null };
  const m = named ?? pickPrimaryMeasure(measures);
  if (!m) return { agg: 'count', column: null, threshold: null, by: by.name, focus: null };
  // Two sides of a yes/no column differ in size, so a total would mostly show which side is larger.
  return { agg: isRate(m.name) || by.semantic_type === 'boolean' ? 'avg' : 'sum', column: m.name, threshold: null, by: by.name, focus: null };
}

/** Saved choices survive a new cleaning run only while their columns still exist in the right role. */
export function stillValid(a: Analysis, cols: readonly Col[]): boolean {
  const has = (list: readonly Col[], n: string) => list.some((c) => c.name === n);
  return (
    (a.column === null || has(a.agg === 'share_yes' ? yesNoColumns(cols) : measureColumns(cols), a.column)) &&
    has(groupColumns(cols), a.by) &&
    (a.focus === null || has(focusColumns(cols), a.focus.column))
  );
}

export const currentAnalysis = (saved: Analysis | null, cols: readonly Col[], question: string): Analysis | null =>
  saved && stillValid(saved, cols) ? saved : suggestAnalysis(cols, question);
