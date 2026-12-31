// What can be measured in a table, as one list for the Analysis and KPI screens.
import type { KpiCalc } from '../../contracts/ba.ts';
import type { ColumnProfile } from '../../contracts/profile.ts';
import { isRate } from '../../charts/autopick.ts';
import { measureColumns, yesNoColumns } from './analysis.ts';

type Col = ColumnProfile;
type Measure = Pick<KpiCalc, 'agg' | 'column' | 'threshold'>;
export const measureKey = (m: Pick<Measure, 'agg' | 'column'>) => (m.column === null ? 'count' : `${m.agg}:${m.column}`);

/** A starting point that splits the data: 1 for ratios around 1, otherwise the median. */
const startAt = (c: Col) => (Number(c.min) < 1 && Number(c.max) > 1 && /ratio|index/i.test(c.name) ? 1 : Number((c.q50 ?? 0).toPrecision(3)));

export const measureChoices = (cols: readonly Col[]): Measure[] => [
  { agg: 'count', column: null, threshold: null },
  ...yesNoColumns(cols).map((c) => ({ agg: 'share_yes' as const, column: c.name, threshold: null })),
  ...measureColumns(cols).flatMap((c): Measure[] => [
    // Rates and ratios are averaged, never added up (decision D18).
    ...(isRate(c.name) ? [] : [{ agg: 'sum' as const, column: c.name, threshold: null }]),
    { agg: 'avg', column: c.name, threshold: null },
    { agg: 'share_above', column: c.name, threshold: startAt(c) },
  ]),
];
