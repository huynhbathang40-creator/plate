// Plate: the Analysis screen. One grouped query gives every group, the total, and the same figures for all data.
import type { DashboardSpec } from '../../contracts/dashboard.ts';
import { MAX_GROUPS, YES } from '../../contracts/analysis.ts';
import type { WorkerParams, WorkerResult } from '../../contracts/worker.ts';
import { lit } from '../../gen/sql/index.ts';
import type { Row } from '../duckdb.ts';
import { ensureStep, requireLoaded } from '../recipe/tables.ts';
import type { MethodContext } from '../session.ts';
import { Scope } from './aggregate.ts';

const NO_SPEC: DashboardSpec = { mise_dashboard: 1, kpis: [], panels: [], filters: { date: null, categories: [] } };

async function scope(ctx: MethodContext): Promise<Scope> {
  requireLoaded(ctx);
  const meta = await ensureStep(ctx, ctx.session.current);
  return new Scope(meta.table as string, meta.columns, NO_SPEC, null);
}

export async function compare(ctx: MethodContext, p: WorkerParams<'compare'>): Promise<WorkerResult<'compare'>> {
  const s = await scope(ctx);
  const v =
    p.column === null
      ? 'NULL::DOUBLE'
      : p.agg === 'share_yes'
        ? `CASE WHEN lower(trim(${s.cat(p.column)})) IN (${YES.map(lit).join(', ')}) THEN 1.0::DOUBLE WHEN ${s.cat(p.column)} IS NOT NULL THEN 0 END`
        : s.num(p.column);
  const focus = p.focus ? `${s.cat(p.focus.column)} IS NOT DISTINCT FROM ${lit(p.focus.value)}` : 'true';
  const value = {
    count: 'count(*)::DOUBLE',
    sum: 'sum(v)',
    avg: 'avg(v)',
    share_yes: 'avg(v)',
    share_above: `avg(CASE WHEN v > ${Number(p.threshold)} THEN 1.0::DOUBLE ELSE 0 END)`,
  }[p.agg];
  // FILTER belongs right after the aggregate; the cast of count(*) follows it.
  const only = p.agg === 'count' ? '(count(*) FILTER (WHERE f))::DOUBLE' : `${value} FILTER (WHERE f)`;
  const sql =
    `WITH s AS (SELECT ${s.cat(p.by)} AS g, ${v} AS v, ${focus} AS f FROM ${s.table}${p.column === null ? '' : ` WHERE ${v} IS NOT NULL`})\n` +
    `SELECT grouping(g) AS is_total, g, count(*) FILTER (WHERE f) AS n, ${only} AS value, count(*) AS all_n, ${value} AS all_value\n` +
    `FROM s GROUP BY GROUPING SETS ((g), ()) ORDER BY is_total DESC, value DESC NULLS LAST, g`;
  const rows = await ctx.db.query(sql);
  const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));
  const figure = (r: Row | undefined) => ({
    n: Number(r?.n ?? 0),
    value: num(r?.value),
    all_n: Number(r?.all_n ?? 0),
    all_value: num(r?.all_value),
  });
  const groups = rows.filter((r) => Number(r.is_total) === 0 && Number(r.n) > 0);
  return {
    groups: groups.slice(0, MAX_GROUPS).map((r) => ({ label: r.g === null ? null : String(r.g), ...figure(r) })),
    group_count: groups.length,
    total: figure(rows.find((r) => Number(r.is_total) === 1)),
    sql,
  };
}

/** The values of one column to choose from, most frequent first. */
export async function columnValues(ctx: MethodContext, p: WorkerParams<'columnValues'>): Promise<WorkerResult<'columnValues'>> {
  const s = await scope(ctx);
  const c = s.cat(p.column);
  const rows = await ctx.db.query(`SELECT ${c} AS v, count(*) AS n FROM ${s.table} WHERE ${c} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 300`);
  return { values: rows.map((r) => String(r.v)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) };
}
