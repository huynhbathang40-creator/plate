import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { buildDashboardSpec, type PickColumn } from '../../charts/autopick.ts';
import type { Analysis } from '../../contracts/analysis.ts';
import type { DashboardSpec, Panel } from '../../contracts/dashboard.ts';
import type { ColumnProfile } from '../../contracts/profile.ts';
import type { Project } from '../../contracts/project.ts';
import { ChartPanel, type PanelActions } from '../dashboard/ChartPanel.tsx';
import { byOf, byOptions, makePanel, MAX_PANELS, measureKey, measureOptions, movePanel, newId } from '../dashboard/edit.ts';
import { chipLabel, FilterBar } from '../dashboard/FilterBar.tsx';
import { EMPTY_FILTERS, setDateRange, toggleCategory } from '../dashboard/filters.ts';
import { KpiCard } from '../dashboard/KpiCard.tsx';
import { useDashT } from '../dashboard/strings.ts';
import { measureLabel, panelTitle } from '../dashboard/titles.ts';
import { useAggregates } from '../dashboard/useAggregates.ts';
import { engine } from '../engine-client.ts';
import { currentAnalysis } from '../lib/analysis.ts';
import { ErrorNote, NeedsClean } from '../parts.tsx';
import { useStore } from '../store/observable.ts';
import { reachStep, saveDashboard, work } from '../store/work.ts';
import { useText } from '../strings.ts';
import { Bars, useAnswer } from './Answer.tsx';

export function Dashboard({ project }: { project: Project }) {
  const s = useStore(work);
  const cols = s.cleanProfile?.columns;
  const stored = s.recipe?.dashboard;
  const spec = useMemo(() => stored ?? (cols ? buildDashboardSpec(cols) : null), [stored, cols]);
  useEffect(() => {
    if (cols) void reachStep('dashboard');
  }, [cols]);
  if (!cols || !spec) return <NeedsClean project={project} />;
  return <Board key={s.version} project={project} columns={cols} spec={spec} dataKey={String(s.version)} />;
}

function Board({ project, columns, spec, dataKey }: { project: Project; columns: readonly ColumnProfile[]; spec: DashboardSpec; dataKey: string }) {
  const { t, locale } = useDashT();
  const { t: tt } = useText();
  const { error } = useStore(work);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const agg = useAggregates(engine, spec, filters, dataKey);
  const hasDate = spec.filters.date !== null;

  const actions: PanelActions = useMemo(
    () => ({
      filterCategory: (column, pick) => {
        setFilters((f) => toggleCategory(f, column, pick));
        setNotice(t('dash.filter.applied', { label: chipLabel({ kind: 'category', column, pick }, t), n: spec.panels.length }));
      },
      filterDate: (from, to) => {
        setFilters((f) => setDateRange(f, from, to));
        setNotice(t('dash.filter.applied', { label: chipLabel({ kind: 'date', from, to }, t), n: spec.panels.length }));
      },
    }),
    [spec.panels.length, t],
  );
  const analysis = useMemo(() => currentAnalysis(project.analysis, columns, project.question), [project.analysis, columns, project.question]);
  const change = (next: DashboardSpec) => void saveDashboard(next);
  const setPanel = (id: string, p: Panel) => change({ ...spec, panels: spec.panels.map((x) => (x.id === id ? p : x)) });
  const measures = measureOptions(columns);
  const groups = byOptions(columns);
  const add = () => {
    const by = groups[0];
    if (by) change({ ...spec, panels: [...spec.panels, makePanel(newId(spec), measures[1] ?? measures[0]!, by)] });
  };

  return (
    <div className="dash">
      {error && <ErrorNote error={error} />}
      <div className="top" style={{ marginBottom: 0 }}>
        <div>
          <p className="meta">Dashboard</p>
          <h1>{project.question}</h1>
        </div>
        <button type="button" className="btn" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          {tt(editing ? 'dash.done' : 'dash.edit')}
        </button>
      </div>
      <p role="status" className="hidden">{notice}</p>
      {editing && <p className="small">{tt('dash.edit.help')}</p>}

      {analysis && <MainAnswer spec={analysis} slug={project.slug} />}

      <section aria-label={t('dash.kpi.region')} aria-busy={agg.kpis.status === 'loading'}>
        {agg.kpis.status === 'error' ? (
          <div role="alert">
            {t('dash.panel.error')}{' '}
            <button type="button" className="text-btn" onClick={() => agg.retry('kpis')}>{t('dash.panel.retry')}</button>
          </div>
        ) : (
          <ul className="dash-kpis">
            {spec.kpis.map((k, i) => {
              if (editing)
                return (
                  <li key={k.id} className="dash-kpi">
                    <label className="field">
                      <span className="small">{tt('dash.kpi.n', { n: i + 1 })}</span>
                      <select
                        value={measureKey(k.measure)}
                        onChange={(e) => {
                          const m = [...measures, k.measure].find((x) => measureKey(x) === e.target.value)!;
                          change({ ...spec, kpis: spec.kpis.map((x) => (x.id === k.id ? { ...x, measure: m } : x)) });
                        }}
                      >
                        {(measures.some((m) => measureKey(m) === measureKey(k.measure)) ? measures : [k.measure, ...measures]).map((m) => (
                          <option key={measureKey(m)} value={measureKey(m)}>{measureLabel(m, t)}</option>
                        ))}
                      </select>
                    </label>
                  </li>
                );
              const r = agg.kpis.status === 'ok' ? agg.kpis.data.find((x) => x.id === k.id) : undefined;
              return r ? (
                <KpiCard key={k.id} label={measureLabel(k.measure, t)} value={r.value} previous={r.previous} hasDate={hasDate && filters.date_from !== null} locale={locale} t={t} />
              ) : (
                <li key={k.id} className="dash-kpi dash-wait" aria-hidden="true" />
              );
            })}
          </ul>
        )}
      </section>

      <FilterBar
        filters={filters}
        hasDate={hasDate}
        onChange={(f) => {
          setFilters(f);
          setNotice(t('dash.filter.removed'));
        }}
        t={t}
      />

      {spec.panels.length === 0 && <p className="small">{tt('dash.noCharts')}</p>}
      <div className="dash-grid">
        {spec.panels.map((p, i) => (
          <ChartPanel
            key={p.id}
            panel={p}
            slot={agg.panels[p.id]}
            actions={actions}
            onRetry={() => agg.retry(p.id)}
            locale={locale}
            t={t}
            editor={
              editing ? (
                <PanelEditor
                  panel={p}
                  title={panelTitle(p, t)}
                  measures={measures}
                  groups={groups}
                  first={i === 0}
                  last={i === spec.panels.length - 1}
                  onChange={(x) => setPanel(p.id, x)}
                  onMove={(by) => change(movePanel(spec, p.id, by))}
                  onRemove={() => change({ ...spec, panels: spec.panels.filter((x) => x.id !== p.id) })}
                />
              ) : undefined
            }
          />
        ))}
      </div>
      {editing && (
        <div className="actions" style={{ marginTop: 0 }}>
          {spec.panels.length < MAX_PANELS && groups.length > 0 && (
            <button type="button" className="text-btn" onClick={add}>{tt('dash.add')}</button>
          )}
          <button type="button" className="text-btn" onClick={() => change(buildDashboardSpec(columns))}>{tt('dash.reset')}</button>
        </div>
      )}
    </div>
  );
}

/** The finding from the Analysis screen. It covers its own part of the data, so the filters below do not change it. */
function MainAnswer({ spec, slug }: { spec: Analysis; slug: string }) {
  const { t } = useText();
  const answer = useAnswer(spec);
  if (!answer.data || !answer.top) return null;
  return (
    <section className="dash-answer" aria-label={t('dash.answer')}>
      <div>
        <h2>{answer.headline}</h2>
        <p>{answer.lead}</p>
        <Link to={`/p/${slug}/analysis`}>{t('dash.answer.change')}</Link>
      </div>
      <div>
        <Bars answer={answer} />
      </div>
    </section>
  );
}

function PanelEditor(props: {
  panel: Panel;
  title: string;
  measures: ReturnType<typeof measureOptions>;
  groups: PickColumn[];
  first: boolean;
  last: boolean;
  onChange(p: Panel): void;
  onMove(by: -1 | 1): void;
  onRemove(): void;
}) {
  const { t } = useDashT();
  const { t: tt } = useText();
  const { panel: p, title } = props;
  const by = byOf(p);
  const measure = 'measure' in p ? p.measure : null;
  const group = props.groups.find((g) => g.name === by);
  const button = (label: string, go: () => void, off = false) => (
    <button type="button" className="text-btn" disabled={off} aria-label={`${label}: ${title}`} onClick={go}>{label}</button>
  );
  return (
    <div className="dash-edit">
      {measure && group && (
        <div className="controls">
          <label className="field">
            <span className="small">{tt('an.measure')}</span>
            <select
              value={measureKey(measure)}
              onChange={(e) => props.onChange(makePanel(p.id, props.measures.find((m) => measureKey(m) === e.target.value)!, group))}
            >
              {props.measures.map((m) => <option key={measureKey(m)} value={measureKey(m)}>{measureLabel(m, t)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="small">{tt('an.by')}</span>
            <select value={group.name} onChange={(e) => props.onChange(makePanel(p.id, measure, props.groups.find((g) => g.name === e.target.value)!))}>
              {props.groups.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="actions" style={{ marginTop: 0 }}>
        {button(tt('dash.up'), () => props.onMove(-1), props.first)}
        {button(tt('dash.down'), () => props.onMove(1), props.last)}
        {button(tt('dash.remove'), props.onRemove)}
      </div>
    </div>
  );
}
