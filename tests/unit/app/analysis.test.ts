import { describe, expect, it } from 'vitest';
import { suggestAnalysis } from '../../../src/app/lib/analysis.ts';
import type { ColumnProfile } from '../../../src/contracts/profile.ts';

const col = (name: string, semantic_type: string, distinct_approx: number, over = {}) =>
  ({ name, semantic_type, distinct_approx, count: 100, missing: 0, mean: 10, min: '1', max: '90', ...over }) as unknown as ColumnProfile;
const cols = [col('Channel', 'category', 3), col('Region', 'category', 4), col('Sales', 'measure', 90), col('unitPrice', 'measure', 90)];

describe('first comparison', () => {
  it('follows the columns named in the question', () => {
    expect(suggestAnalysis(cols, 'Which region sells most?')).toMatchObject({ by: 'Region', agg: 'sum', column: 'Sales' });
    expect(suggestAnalysis(cols, 'Which channels have the best unit price?')).toMatchObject({ by: 'Channel', agg: 'avg', column: 'unitPrice' });
  });
  it('has a sensible default and gives up without groups', () => {
    expect(suggestAnalysis(cols)).toMatchObject({ by: 'Channel', agg: 'sum', column: 'Sales', focus: null });
    expect(suggestAnalysis([col('Sales', 'measure', 90)])).toBeNull();
  });
});
