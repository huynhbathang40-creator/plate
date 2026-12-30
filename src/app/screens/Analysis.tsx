import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { buildDashboardSpec, isRate } from '../../charts/autopick.ts';
import type { Analysis as Spec } from '../../contracts/analysis.ts';
import type { InsightFact } from '../../contracts/insight.ts';
import type { ColumnProfile } from '../../contracts/profile.ts';
import type { Project } from '../../contracts/project.ts';
import { selectFacts } from '../../insights/select.ts';
import { renderTemplate } from '../../insights/templates/index.ts';
import { engine } from '../engine-client.ts';
import { currentAnalysis, focusColumns, groupColumns, measureColumns, yesNoColumns } from '../lib/analysis.ts';
import { ErrorNote, NeedsClean } from '../parts.tsx';
import { useStore } from '../store/observable.ts';
import { reachStep, saveAnalysis, work } from '../store/work.ts';
import { useText, type Key } from '../strings.ts';
import { Bars, useAnswer } from './Answer.tsx';

export function Analysis({ project }: { project: Project }) {
  const s = useStore(work);
  const cols = s.cleanProfile?.columns;
  useEffect(() => {
    if (cols) void reachStep('analysis');
  }, [cols]);
  const spec = useMemo(
    () => (cols ? currentAnalysis(project.analysis, cols, project.question) : null),
    [cols, project.analysis, project.question],
  );
  const { t } = useText();
  if (!cols) return <NeedsClean project={project} />;
  const next = (
    <div className="actions">
      <Link className="btn" to={`/p/${project.slug}/dashboard`}>{t('an.next')}</Link>
    </div>
  );
  return (
    <>
      {s.error && <ErrorNote error={s.error} />}
      {spec ? (
        <Compare key={s.version} project={project} cols={cols} spec={spec} next={next} />
      ) : (
        <>
          <p className="meta">{project.question}</p>
          <h1>{t('an.nogroups')}</h1>
          <p className="lead">{t('an.nogroups.body')}</p>
          {next}
        </>
      )}
      <Facts key={`f${s.version}`} cols={cols} />
    </>
  );
}

function Compare({ project, cols, spec, next }: { project: Project; cols: readonly ColumnProfile[]; spec: Spec; next: React.ReactNode }) {
  const { t } = useText();
  const { steps, cleanProfile } = useStore(work);
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const answer = useAnswer(spec);
  const { shown, data, groups, top, headline, lead, fmt, name, col, threshold } = answer;
  const current = groups.find((g) => g.label === picked) ?? top;

  return (
    <div className="split">
      <div className="split-main" aria-busy={answer.busy}>
        <p className="meta">{project.question}</p>
        {answer.failed && <ErrorNote error={{ kind: 'analysis' }} />}
        {data && (
          <>
            <h1 className="answer">{headline}</h1>
            {lead && <p className="lead">{lead}</p>}
          </>
        )}
        <Controls cols={cols} spec={spec} />
        <Bars answer={answer} current={current} onPick={setPicked} />
        {data && <p className="note">{t('an.why')}</p>}
        {next}
      </div>
      {data && current && project.data && (
        <aside aria-label={t('an.trail')}>
          <h2>{t('an.trail')}</h2>
          <p className="big">{fmt(current.value)}</p>
          <p className="meta">{[name(current.label), shown.focus?.value].filter(Boolean).join(', ')}</p>
          <ol>
            <li><strong>{t('an.trail.file')}</strong>{t('an.trail.rows', { file: project.data.file, rows: project.data.rows })}</li>
            <li><strong>{t('step.clean')}</strong>{t('an.trail.clean', { n: steps.length, rows: cleanProfile?.rows ?? 0 })}</li>
            <li>
              <strong>{t('an.trail.filter')}</strong>
              {[shown.focus && `${shown.focus.column} = ${shown.focus.value}`, `${shown.by} = ${name(current.label)}`, shown.column && t('an.trail.has', { column: col })].filter(Boolean).join(', ')}
              {`: ${t('an.rows', { n: current.n })}`}
            </li>
            <li><strong>{t('an.trail.formula')}</strong>{t(`an.formula.${shown.agg}` as Key, { column: col, threshold, n: current.n })}</li>
          </ol>
          <details className="dash-sql">
            <summary>{t('an.sql')}</summary>
            {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable code must be reachable by keyboard */}
            <pre tabIndex={0}><code>{data.sql}</code></pre>
          </details>
        </aside>
      )}
    </div>
  );
}

function Controls({ cols, spec }: { cols: readonly ColumnProfile[]; spec: Spec }) {
  const { t } = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const [focusColumn, setFocusColumn] = useState(spec.focus?.column ?? '');
  const [values, setValues] = useState<{ column: string; list: string[] } | null>(null);
  useEffect(() => {
    if (!focusColumn) return;
    let live = true;
    engine
      .columnValues({ column: focusColumn })
      .then((r) => live && setValues({ column: focusColumn, list: r.values }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [focusColumn]);

  const set = (patch: Partial<Spec>) => void saveAnalysis({ ...spec, ...patch });
  const measures = measureColumns(cols);
  const options = [
    { key: 'count', label: t('an.opt.count') },
    ...yesNoColumns(cols).map((c) => ({ key: `share_yes:${c.name}`, label: t('an.opt.share_yes', { column: c.name }) })),
    ...measures.flatMap((c) => [
      ...(isRate(c.name) ? [] : [{ key: `sum:${c.name}`, label: t('an.opt.sum', { column: c.name }) }]),
      { key: `avg:${c.name}`, label: t('an.opt.avg', { column: c.name }) },
      { key: `share_above:${c.name}`, label: t('an.opt.share_above', { column: c.name }) },
    ]),
  ];
  const pickMeasure = (key: string) => {
    setDraft(null);
    if (key === 'count') return set({ agg: 'count', column: null, threshold: null });
    const at = key.indexOf(':');
    const agg = key.slice(0, at) as Spec['agg'];
    const column = key.slice(at + 1);
    const c = measures.find((x) => x.name === column);
    // A starting point that splits the data: 1 for ratios around 1, otherwise the median.
    const start = Number(c?.min) < 1 && Number(c?.max) > 1 && /ratio|index/i.test(column) ? 1 : Number((c?.q50 ?? 0).toPrecision(3));
    set({ agg, column, threshold: agg === 'share_above' ? start : null });
  };
  const list = values && values.column === focusColumn ? values.list : [];
  return (
    <div className="controls panel-line">
      <label className="field">
        <span className="small">{t('an.measure')}</span>
        <select value={spec.column === null ? 'count' : `${spec.agg}:${spec.column}`} onChange={(e) => pickMeasure(e.target.value)}>
          {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
      </label>
      {spec.agg === 'share_above' && (
        <label className="field narrow">
          <span className="small">{t('an.threshold')}</span>
          <input
            type="number"
            step="any"
            value={draft ?? String(spec.threshold)}
            onChange={(e) => {
              setDraft(e.target.value);
              const n = e.target.valueAsNumber;
              if (Number.isFinite(n)) set({ threshold: n });
            }}
          />
        </label>
      )}
      <label className="field">
        <span className="small">{t('an.by')}</span>
        <select value={spec.by} onChange={(e) => set({ by: e.target.value })}>
          {groupColumns(cols).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="small">{t('an.focus')}</span>
        <select
          value={focusColumn}
          onChange={(e) => {
            setFocusColumn(e.target.value);
            if (spec.focus) set({ focus: null });
          }}
        >
          <option value="">{t('an.focus.none')}</option>
          {focusColumns(cols).filter((c) => c.name !== spec.by).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
      </label>
      {focusColumn && (
        <label className="field">
          <span className="small">{focusColumn}</span>
          <select
            value={spec.focus?.column === focusColumn ? spec.focus.value : ''}
            onChange={(e) => set({ focus: e.target.value === '' ? null : { column: focusColumn, value: e.target.value } })}
          >
            <option value="">{t('an.focus.pick')}</option>
            {list.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

/** Things the fixed checks found, written from templates. No model is called. */
function Facts({ cols }: { cols: readonly ColumnProfile[] }) {
  const { t, lang } = useText();
  const [facts, setFacts] = useState<InsightFact[] | null>(null);
  useEffect(() => {
    let live = true;
    engine
      .insightFacts({ spec: buildDashboardSpec(cols) })
      .then((r) => live && setFacts(selectFacts(r.facts)))
      .catch(() => live && setFacts([]));
    return () => {
      live = false;
    };
  }, [cols]);
  if (!facts?.length) return null;
  return (
    <section className="section">
      <h2>{t('an.facts')}</h2>
      <ul className="facts">
        {facts.map((f) => <li key={f.id}>{renderTemplate(f, lang)}</li>)}
      </ul>
    </section>
  );
}
