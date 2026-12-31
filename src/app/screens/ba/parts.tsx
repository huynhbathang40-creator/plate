// Shared pieces of the business analysis forms: the links between them, a page frame, rows of fields and the list of
// conditions that make a step done.
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router';
import { CLAIMS, type Ba } from '../../../contracts/ba.ts';
import type { Project, ProjectStep } from '../../../contracts/project.ts';
import { approvable, approval, conditions, isDone, newId, stamp } from '../../lib/ba.ts';
import { useStore } from '../../store/observable.ts';
import { updateBa, work } from '../../store/work.ts';
import { useText, type Key } from '../../strings.ts';

export const PARTS = {
  question: ['question', 'goals', 'scope', 'stakeholders', 'raci', 'asks'],
  data: ['file', 'dictionary'],
  analysis: ['compare', 'kpi'],
} as const;
export type Part = (typeof PARTS)[keyof typeof PARTS][number];
/** The first part of a step is the step itself. */
export const partPath = (step: keyof typeof PARTS, part: string) => (part === PARTS[step][0] ? step : `${step}/${part}`);

export function SubNav({ project, step, current }: { project: Project; step: keyof typeof PARTS; current: string }) {
  const { t } = useText();
  return (
    <nav className="subnav" aria-label={t('ba.nav')}>
      {PARTS[step].map((p) => (
        <Link key={p} to={`/p/${project.slug}/${partPath(step, p)}`} aria-current={p === current ? 'page' : undefined}>
          {t(`ba.${p}`)}
        </Link>
      ))}
    </nav>
  );
}

/** Title, short explanation and example of one form, and whether it is saved. Shows why when the forms are locked. */
export function Form({ id, lead, next, children }: { id: 'goals' | 'scope' | 'who' | 'raci' | 'asks' | 'dict' | 'kpi'; lead?: string; next?: { to: string; name: string }; children: (ba: Ba) => ReactNode }) {
  const { t } = useText();
  const { ba, baBroken, baState } = useStore(work);
  return (
    <>
      <h1>{t(`${id}.title`)}</h1>
      <p className="lead">{lead ?? t(`${id}.lead`)}</p>
      <details className="example">
        <summary>{t('ba.example')}</summary>
        <p>{t(`${id}.example`)}</p>
      </details>
      {baBroken && <div className="alert" role="alert">{t('ba.broken')}</div>}
      {baState === 'failed' && <div className="alert" role="alert">{t('ba.failed')}</div>}
      {ba && children(ba)}
      <div className="actions">
        {next && <Link className="btn" to={next.to}>{t('ba.next', { name: next.name })}</Link>}
        <span role="status">{baState === 'saving' || baState === 'saved' ? t(`ba.${baState}`) : ''}</span>
      </div>
    </>
  );
}

export interface Field<R> {
  key: keyof R & string;
  label: string;
  kind?: 'text' | 'long' | 'date' | 'select';
  options?: readonly (readonly [value: string, label: string])[];
  max?: number;
  wide?: boolean;
  show?: (row: R) => boolean;
}
interface RowsProps<R extends { id: string }> {
  rows: readonly R[];
  fields: readonly Field<R>[];
  onChange: (rows: R[]) => void;
  /** An empty row without its id. */
  empty: Omit<R, 'id'>;
  add: string;
  /** Names one row for screen readers: "goal 2". */
  one: (n: number) => string;
  limit: number;
  /** What is wrong with a row, or nothing. */
  gap?: (row: R) => string | null;
  extra?: ReactNode;
}
export function Rows<R extends { id: string }>({ rows, fields, onChange, empty, add, one, limit, gap, extra }: RowsProps<R>) {
  const { t } = useText();
  const set = (id: string, key: string, value: string) => onChange(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  const append = () => {
    const id = newId();
    // Drawn at once, so typing can start right after the click.
    flushSync(() => onChange([...rows, { ...empty, id } as R]));
    document.getElementById(`${id}-${fields[0]!.key}`)?.focus();
  };
  return (
    <>
      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((r, i) => {
            const problem = gap?.(r);
            return (
              <li key={r.id}>
                <div role="group" aria-label={one(i + 1)} className="row-fields">
                  {fields.filter((f) => !f.show || f.show(r)).map((f) => {
                    const id = `${r.id}-${f.key}`;
                    const value = String(r[f.key]);
                    const change = (e: { target: { value: string } }) => set(r.id, f.key, e.target.value);
                    return (
                      <label key={f.key} className={f.wide || f.kind === 'long' ? 'field wide' : 'field'} htmlFor={id}>
                        <span className="small">{f.label}</span>
                        {f.kind === 'select' ? (
                          <select id={id} value={value} onChange={change}>
                            {f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                        ) : f.kind === 'long' ? (
                          <textarea id={id} rows={2} maxLength={f.max ?? 300} value={value} onChange={change} />
                        ) : (
                          <input id={id} type={f.kind === 'date' ? 'date' : 'text'} maxLength={f.kind === 'date' ? undefined : (f.max ?? 300)} value={value} onChange={change} />
                        )}
                      </label>
                    );
                  })}
                </div>
                <div className="row-foot">
                  <span className="field-error">{problem ?? ''}</span>
                  <button type="button" className="text-btn" aria-label={`${t('ba.remove')} ${one(i + 1)}`} onClick={() => onChange(rows.filter((x) => x.id !== r.id))}>
                    {t('ba.remove')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="row-add">
        {rows.length < limit && <button type="button" className="text-btn" onClick={append}>{add}</button>}
        {extra}
      </div>
    </>
  );
}

/** "Assumption or fact", and its source when it is a fact. */
export function useClaimFields<R extends { claim: string; source: string }>(): Field<R>[] {
  const { t } = useText();
  return [
    { key: 'claim', label: t('ba.claim'), kind: 'select', options: CLAIMS.map((c) => [c, t(`ba.claim.${c}`)] as const) },
    { key: 'source', label: t('ba.source'), show: (r) => r.claim === 'fact' },
  ];
}

export function StepDone({ project, step }: { project: Project; step: ProjectStep }) {
  const { t } = useText();
  const { ba } = useStore(work);
  if (!ba) return null;
  const list = conditions(step, project, ba);
  if (list.length === 0) return null;
  const ready = list.every((c) => c.ok);
  const state = approval(step, project, ba);
  const word = (ok: boolean) => <strong className={ok ? 'state ok' : 'state'}>{t(ok ? 'done.yes' : 'done.no')}</strong>;
  return (
    <section className="section done" aria-labelledby="done-title">
      <h2 id="done-title">{t('done.title')}</h2>
      <ul>
        {list.map((c) => (
          <li key={c.id}>
            {word(c.ok)}
            {c.ok ? <span>{t(`done.${c.id}`)}</span> : <Link to={`/p/${project.slug}/${c.to}`}>{t(`done.${c.id}`)}</Link>}
          </li>
        ))}
        {approvable(step) && (
          <li>
            {word(state === 'yes')}
            <span>{t(state === 'old' ? 'done.approve.old' : 'done.approve')}</span>
          </li>
        )}
      </ul>
      {approvable(step) && state !== 'yes' && (
        <button
          type="button"
          className="btn quiet"
          disabled={!ready}
          onClick={() => updateBa((b) => ({ ...b, approved: { ...b.approved, [step]: stamp(step, project, b) } }))}
        >
          {t(`done.approve.${step}` as Key)}
        </button>
      )}
      <p role="status">{isDone(step, project, ba) ? t('done.all') : ''}</p>
    </section>
  );
}
