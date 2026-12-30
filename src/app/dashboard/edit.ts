// Changing the dashboard: a chart is "a measure by a column", and the column decides the kind of chart. Pure functions.
import { isMeasure, isRate, isRowNumber, pickGrain, type PickColumn } from '../../charts/autopick.ts';
import type { DashboardSpec, Measure, Panel } from '../../contracts/dashboard.ts';

export const MAX_PANELS = 12;
export const measureKey = (m: Measure): string => (m.column === null ? 'count' : `${m.agg}:${m.column}`);

/** Totals are not offered for rates: adding percentages means nothing. */
export function measureOptions(cols: readonly PickColumn[]): Measure[] {
  return [
    { agg: 'count', column: null },
    ...cols
      .filter(isMeasure)
      .flatMap((c): Measure[] => [
        ...(isRate(c.name) ? [] : [{ agg: 'sum' as const, column: c.name }]),
        { agg: 'avg', column: c.name },
      ]),
  ];
}

export const byOptions = (cols: readonly PickColumn[]): PickColumn[] =>
  cols.filter((c) => !['measure', 'id'].includes(c.semantic_type) && c.distinct_approx >= 2 && !isRowNumber(c));

export function makePanel(id: string, measure: Measure, by: PickColumn): Panel {
  if (by.semantic_type === 'date' || by.semantic_type === 'year')
    return { id, kind: 'trend', chart: 'line', measure, date: by.name, grain: pickGrain(by) };
  if (by.distinct_approx <= 12) return { id, kind: 'breakdown', chart: 'bar', measure, category: by.name };
  return { id, kind: 'top_n', chart: 'bar', measure, category: by.name, limit: 10, other: false };
}

/** What a chart is grouped by, or null for charts without this simple shape. */
export function byOf(p: Panel): string | null {
  if (p.kind === 'trend') return p.date;
  return p.kind === 'breakdown' || p.kind === 'top_n' ? p.category : null;
}

export function newId(spec: DashboardSpec): string {
  const used = new Set([...spec.panels.map((p) => p.id), ...spec.kpis.map((k) => k.id)]);
  let n = 1;
  while (used.has(`chart-${n}`)) n++;
  return `chart-${n}`;
}

export function movePanel(spec: DashboardSpec, id: string, by: -1 | 1): DashboardSpec {
  const panels = [...spec.panels];
  const i = panels.findIndex((p) => p.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= panels.length) return spec;
  [panels[i], panels[j]] = [panels[j]!, panels[i]!];
  return { ...spec, panels };
}
