// The answer to the project's question: one comparison, its headline and its bars. Analysis and Dashboard both show it.
import { useEffect, useState } from 'react';
import type { Analysis as Spec, CompareResult } from '../../contracts/analysis.ts';
import { engine } from '../engine-client.ts';
import { useText, type Key } from '../strings.ts';

/** Below this many rows a rate or an average can move a lot by chance. */
const FEW = 30;
type Load = { spec: Spec; data: CompareResult | null };
type Group = CompareResult['groups'][number];

export function useAnswer(spec: Spec) {
  const { t, num, pct } = useText();
  const [load, setLoad] = useState<Load | null>(null);
  useEffect(() => {
    let live = true;
    engine
      .compare(spec)
      .then((data) => live && setLoad({ spec, data }))
      .catch(() => live && setLoad({ spec, data: null }));
    return () => {
      live = false;
    };
  }, [spec]);

  // While a new choice is being calculated the old answer stays, with its own labels.
  const shown = load?.spec ?? spec;
  const data = load?.data ?? null;
  const share = shown.agg === 'share_above' || shown.agg === 'share_yes';
  const relative = share || shown.agg === 'avg';
  const fmt = (v: number | null) => (v === null ? '–' : share ? pct(v) : num(v, Number.isInteger(v) || Math.abs(v) >= 1000 ? 0 : 2));
  const name = (l: string | null) => l ?? t('an.blank');
  const groups = data?.groups ?? [];
  const solid = groups.filter((g) => !relative || g.n >= FEW);
  const top = solid[0] ?? groups[0];
  const col = shown.column ?? '';
  const threshold = num(shown.threshold ?? 0, Number.isInteger(shown.threshold ?? 0) ? 0 : 2);
  const scale = Math.max(1e-9, ...groups.flatMap((g) => [Math.abs(g.value ?? 0), shown.focus && relative ? Math.abs(g.all_value ?? 0) : 0]));
  const measure = t(`an.is.${shown.agg}` as Key, { column: col, threshold });

  // Naming a winner would mislead when every group shows the same number.
  const level = relative && solid.length > 1 && fmt(solid[0]!.value) === fmt(solid[solid.length - 1]!.value);
  const headline = !top
    ? t('an.empty')
    : level
    ? t('an.head.level', { by: shown.by, value: fmt(top.value), measure })
    : t(`an.head.${shown.agg}` as Key, {
        top: shown.agg !== 'share_yes' && /^(yes|no|true|false|0|1|có|không)$/i.test(top.label ?? '') ? `${shown.by} = ${top.label}` : name(top.label),
        value: shown.agg === 'sum' && data!.total.value ? pct((top.value ?? 0) / data!.total.value) : fmt(top.value),
        column: col,
        by: shown.by,
        threshold,
      });

  const lead = top
    ? [
        shown.focus ? `${shown.focus.value}.` : '',
        t(relative ? 'an.lead.relative' : 'an.lead', { n: top.n, total: fmt(data!.total.value) }),
        shown.focus && relative ? t('an.lead.all', { all: fmt(top.all_value) }) : '',
      ].join(' ')
    : '';
  return { shown, data, groups, top, headline, lead, fmt, name, relative, scale, measure, col, threshold, failed: load !== null && !data, busy: load?.spec !== spec };
}
export type Answer = ReturnType<typeof useAnswer>;

/** With `onPick` a row can be chosen; without it the rows only show their numbers. */
export function Bars({ answer, current, onPick }: { answer: Answer; current?: Group | undefined; onPick?(label: string | null): void }) {
  const { t } = useText();
  const { shown, data, groups, relative, fmt, name, scale, measure } = answer;
  if (!data || groups.length === 0) return null;
  const row = (g: Group) => (
    <>
              <span className="bar-name">
                {name(g.label)}
                {relative && g.n < FEW && <span className="small">{t('an.few', { n: g.n })}</span>}
              </span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar" style={{ width: `${(100 * Math.max(0, g.value ?? 0)) / scale}%` }} />
                {shown.focus && relative && g.all_value !== null && <span className="dot" style={{ left: `${(100 * Math.max(0, g.all_value)) / scale}%` }} />}
              </span>
              <span className="num">
                {fmt(g.value)}
                {shown.focus && relative && <span className="hidden">, {t('an.all')} {fmt(g.all_value)}</span>}
              </span>
            </>
  );
  return (
    <>
      <div className="chart-head">
        <h2>{t('an.chart', { measure, by: shown.by })}</h2>
        {shown.focus && relative && (
          <p className="legend">
            <span><i className="key-bar" aria-hidden="true" />{shown.focus.value}</span>
            <span><i className="key-dot" aria-hidden="true" />{t('an.all')}</span>
          </p>
        )}
      </div>
      <ul className="bars">
        {groups.map((g) => (
          <li key={g.label ?? '\u0000'}>
            {onPick ? (
              <button type="button" aria-pressed={g === current} onClick={() => onPick(g.label)}>
                {row(g)}
              </button>
            ) : (
              <div>{row(g)}</div>
            )}
          </li>
        ))}
      </ul>
      {data.group_count > groups.length && <p className="small">{t('an.cut', { n: groups.length, total: data.group_count })}</p>}
    </>
  );
}
