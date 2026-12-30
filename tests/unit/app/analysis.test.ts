import { describe, expect, it } from 'vitest';
import { buildDashboardSpec } from '../../../src/charts/autopick.ts';
import { measureColumns, suggestAnalysis, yesNoColumns } from '../../../src/app/lib/analysis.ts';
import type { ColumnProfile } from '../../../src/contracts/profile.ts';

const col = (name: string, semantic_type: string, distinct_approx: number, over = {}) =>
  ({ name, semantic_type, distinct_approx, count: 100, missing: 0, mean: 10, min: '1', max: '90', ...over }) as unknown as ColumnProfile;
const cols = [col('Channel', 'category', 3), col('Region', 'category', 4), col('Sales', 'measure', 90), col('unitPrice', 'measure', 90)];

describe('first comparison', () => {
  it('follows the columns named in the question', () => {
    expect(suggestAnalysis(cols, 'Which region sells most?')).toMatchObject({ by: 'Region', agg: 'sum', column: 'Sales' });
    expect(suggestAnalysis(cols, 'Which channels have the best unit price?')).toMatchObject({ by: 'Channel', agg: 'avg', column: 'unitPrice' });
  });
  it('measures a yes/no result and ignores row numbers', () => {
    const file = [
      col('Column1', 'measure', 98, { min: '1', max: '100', mean: 50.5 }),
      col('default', 'boolean', 2, { min: 'No', max: 'Yes' }), col('student', 'boolean', 2, { min: 'No', max: 'Yes' }),
      col('balance', 'measure', 99), col('income', 'measure', 99, { mean: 900 }),
    ];
    expect(suggestAnalysis(file)).toEqual({ agg: 'share_yes', column: 'default', threshold: null, by: 'student', focus: null });
    expect(measureColumns(file).map((c) => c.name)).toEqual(['balance', 'income']);
    const spec = buildDashboardSpec(file);
    expect(JSON.stringify(spec)).not.toContain('Column1');
    expect(spec.panels.filter((p) => p.kind === 'breakdown').map((p) => p.category)).toEqual(['default', 'student']);
    expect(yesNoColumns([col('sex', 'boolean', 2, { min: 'F', max: 'M' })])).toEqual([]);
  });
  it('has a sensible default and gives up without groups', () => {
    expect(suggestAnalysis(cols)).toMatchObject({ by: 'Channel', agg: 'sum', column: 'Sales', focus: null });
    expect(suggestAnalysis([col('Sales', 'measure', 90)])).toBeNull();
  });
});
