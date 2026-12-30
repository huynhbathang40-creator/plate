// The real CMS numbers through the real engine. The file is rebuilt from the extract in Viktor's published workbook, in
// the layout of the CMS download (N/A for "not reported", US dates). Expected values: his published dashboard.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { gapsByColumn, headline, problems } from '../../../src/app/lib/headline.ts';
import { suggestAnalysis } from '../../../src/app/lib/analysis.ts';
import { buildDashboardSpec } from '../../../src/charts/autopick.ts';
import { withoutStep } from '../../../src/app/lib/undo.ts';
import { healthConfig } from '../../../src/engine/config/index.ts';
import { buildAutoCleanRecipe } from '../../../src/engine/recipe/autoclean.ts';
import { withEffectiveSteps } from '../../../src/engine/recipe/run.ts';
import { parseDelimited } from '../../../src/engine/ingest/csv.ts';
import { makeEngine } from '../../helpers/engine.ts';

const raw = gunzipSync(readFileSync(path.resolve(import.meta.dirname, '../../fixtures/hrrp_rebuilt.csv.gz')));
const bytes = () => new Uint8Array(raw).buffer;

describe('CMS readmissions file', () => {
  it('scores, cleans, undoes and exports with the known numbers', async () => {
    const e = makeEngine();
    const i = await e.call('inspectFile', { bytes: bytes(), file_name: 'h.csv', kind: 'csv' });
    const loaded = await e.call('loadFile', {
      bytes: bytes(), file_name: 'h.csv', kind: 'csv', delimiter: i.delimiter, encoding: i.encoding, sheet: null, header_row: i.header_row, sample_rows: null,
    });
    expect(loaded.rows).toBe(18_330);
    const p = await e.call('profile', { step: 0 });
    expect(headline(p)).toEqual({ kind: 'missing_values', column: 'Number of Discharges', n: 10_088, rows: 18_330 });
    expect(gapsByColumn(p)).toContainEqual({ column: 'Excess Readmission Ratio', n: 6_610 });
    expect(problems(p)[0]?.id).toBe('missing_values');

    const opts = {
      name: 'cms',
      created: '2026-12-30T00:00:00Z',
      source: { kind: 'csv' as const, delimiter: ',', encoding: 'utf-8', header_row: 1, sheet: null },
      tokens: healthConfig.tokens.missing,
    };
    // 07/01/2021 can be read two ways, so it must ask; 06/30/2024 cannot.
    expect(buildAutoCleanRecipe(p, {}, opts)).toEqual({ ok: false, needs: { date_order: ['Start Date'], number_format: [] } });
    const built = buildAutoCleanRecipe(p, { date_order: { 'Start Date': 'mdy' } }, opts);
    if (!built.ok) throw new Error('needs answers');
    const applied = await e.call('applyRecipe', { recipe: built.recipe });
    for (const s of applied.steps) expect([s.rows_before, s.rows_after, s.null_after]).toEqual([18_330, 18_330, 0]);

    const gaps = await e.call('previewRows', { step: null, offset: 0, limit: 20, missing_in: 'Excess Readmission Ratio' });
    expect([gaps.rows.length, gaps.total_rows]).toEqual([20, 6_610]);

    const out = await e.call('exportClean', {});
    expect(out.rows).toBe(18_330);
    const [head, ...rows] = parseDelimited(new TextDecoder().decode(out.bytes), ',', 20_000);
    const at = (n: string) => head!.indexOf(n);
    const data = rows.filter((r) => r.length === head!.length);
    expect(data).toHaveLength(18_330);
    expect(data[0]![at('Facility ID')]).toBe('010001');
    expect(data[0]![at('Start Date')]).toBe('2021-07-01');
    const scored = data.filter((r) => r[at('Excess Readmission Ratio')] !== '');
    const above = (rs: string[][]) => (100 * rs.filter((r) => Number(r[at('Excess Readmission Ratio')]) > 1).length) / rs.length;
    const fl = scored.filter((r) => r[at('State')] === 'FL');
    expect([scored.length, fl.length]).toEqual([11_720, 771]);
    expect([above(scored).toFixed(1), above(fl).toFixed(1)]).toEqual(['48.1', '57.5']);

    // The published answer: heart failure first in Florida.
    const cleaned = applied.profile.columns;
    const first = suggestAnalysis(cleaned);
    expect(first).toEqual({ agg: 'share_above', column: 'Excess Readmission Ratio', threshold: 1, by: 'Measure Name', focus: null });
    const r = await e.call('compare', { ...first!, focus: { column: 'State', value: 'FL' } });
    const pct = (x: number | null) => ((x ?? 0) * 100).toFixed(1);
    expect(r.groups.map((g) => [g.label, pct(g.value), g.n, pct(g.all_value)])).toEqual([
      ['READM-30-HF-HRRP', '67.1', 161, '48.9'],
      ['READM-30-AMI-HRRP', '64.8', 128, '49.7'],
      ['READM-30-HIP-KNEE-HRRP', '52.5', 99, '47.9'],
      ['READM-30-PN-HRRP', '52.4', 164, '46.8'],
      ['READM-30-CABG-HRRP', '52.3', 65, '49.9'],
      ['READM-30-COPD-HRRP', '51.9', 154, '47.2'],
    ]);
    expect([pct(r.total.value), r.total.n, pct(r.total.all_value), r.total.all_n]).toEqual(['57.5', 771, '48.1', 11_720]);
    for (const a of [
      { agg: 'count', column: null }, { agg: 'sum', column: 'Number of Discharges' }, { agg: 'avg', column: 'Excess Readmission Ratio' },
    ] as const) {
      const x = await e.call('compare', { ...a, threshold: null, by: 'Measure Name', focus: null });
      expect(x.groups).toHaveLength(6);
      expect(x.total.value).toBe(x.total.all_value);
    }
    expect((await e.call('compare', { agg: 'share_yes', column: 'State', threshold: null, by: 'Measure Name', focus: null })).total).toMatchObject({ n: 18_330, value: 0 });
    expect((await e.call('columnValues', { column: 'State' })).values).toContain('FL');
    const spec = buildDashboardSpec(cleaned);
    const board = await e.call('aggregate', { spec, filters: null });
    expect(board.panels.map((p) => p.rows.length > 0)).toEqual(spec.panels.map(() => true));

    // Undo one step of each kind on its own: the rest still runs and no row is lost.
    const recipe = withEffectiveSteps(built.recipe, applied);
    for (const s of recipe.steps.filter((x, n, all) => all.findIndex((y) => y.op === x.op) === n)) {
      const again = await e.call('applyRecipe', { recipe: withoutStep(recipe, s.id) });
      expect(again.steps.map((x) => x.id)).toEqual(recipe.steps.filter((x) => x.id !== s.id).map((x) => x.id));
      expect(again.profile.rows).toBe(18_330);
    }
  }, 180_000);
});
