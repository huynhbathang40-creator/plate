import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Project } from '../../contracts/project.ts';
import type { RecipeStep } from '../../contracts/recipe.ts';
import type { WorkerResult } from '../../contracts/worker.ts';
import { engine } from '../engine-client.ts';
import { analyse, readAs, toDate } from '../lib/date-order.ts';
import { headline, type Headline } from '../lib/headline.ts';
import { ErrorNote } from '../parts.tsx';
import { folder } from '../store/folder.ts';
import { useStore } from '../store/observable.ts';
import { answer, cleanFile, startClean, undoStep, useCleanData as saveCleanData, work, type AppliedSteps, type Question } from '../store/work.ts';
import { useText, type Key } from '../strings.ts';

type Preview = WorkerResult<'previewRows'>;

export function Clean({ project }: { project: Project }) {
  const s = useStore(work);
  const { t, num, pct } = useText();
  const { place } = useStore(folder);
  const [preview, setPreview] = useState<{ of: unknown; data: Preview } | null>(null);

  // First visit after a new file: clean it. A failed run waits for "Try again".
  const due = s.profile !== null && s.recipe === null && s.busy === null && s.error === null && s.questions.length === 0;
  useEffect(() => {
    if (due) void startClean();
  }, [due]);

  if (!project.data)
    return (
      <>
        <h1>{t('clean.nodata')}</h1>
        <div className="actions">
          <Link className="btn" to={`/p/${project.slug}/data`}>{t('data.title')}</Link>
        </div>
      </>
    );
  const meta = <p className="meta">{t('data.meta', { file: project.data.file, rows: project.data.rows, cols: project.data.columns })}</p>;
  const q = s.questions[0];
  if (q) return <>{meta}<Ask key={`${q.kind}:${q.column}`} q={q} /></>;

  const retry = s.error && s.profile && (
    <div>
      <button type="button" className="text-btn" onClick={() => void (s.recipe ? saveCleanData() : startClean())}>
        {t('clean.retry')}
      </button>
    </div>
  );
  const { profile, cleanProfile, recipe } = s;
  if (!profile || !cleanProfile || !recipe)
    return (
      <>
        {s.error && <ErrorNote error={s.error}>{retry}</ErrorNote>}
        {meta}
        <p role="status">{s.busy ? t(`busy.${s.busy}`) : ''}</p>
      </>
    );

  const h = headline(profile);
  const vars = headVars(h, pct);
  const gap = h.kind === 'missing_values' && cleanProfile.columns.some((c) => c.name === h.column && c.missing > 0) ? h.column : undefined;
  const [a, b] = [profile.health.score, cleanProfile.health.score];
  const shown = preview?.of === cleanProfile ? preview.data : null;
  const toggle = async () => {
    if (shown) return setPreview(null);
    const data = await engine.previewRows({ step: null, offset: 0, limit: 20, ...(gap ? { missing_in: gap } : {}) });
    setPreview({ of: cleanProfile, data });
  };

  return (
    <>
      {s.error && <ErrorNote error={s.error}>{retry}</ErrorNote>}
      {meta}
      <h1>{t(`head.${h.kind}`, vars)}</h1>
      <p className="lead">
        {t(`head.${h.kind}.body`, vars)} {t(b > a ? 'clean.scores' : 'clean.scores.same', { a: num(a, 1), b: num(b, 1) })}
      </p>
      <div className="actions">
        {project.clean ? (
          <Link className="btn" to={`/p/${project.slug}/analysis`}>{t('clean.next')}</Link>
        ) : (
          <button type="button" className="btn" disabled={s.busy !== null} onClick={() => void saveCleanData()}>
            {t('clean.use')}
          </button>
        )}
        <button type="button" className="text-btn" disabled={s.busy !== null} aria-expanded={shown !== null} onClick={() => void toggle().catch(() => undefined)}>
          {t(shown ? 'clean.hide' : gap ? 'clean.missing' : 'clean.rows')}
        </button>
        <span role="status">{s.busy ? t(`busy.${s.busy}`) : ''}</span>
      </div>
      {project.clean && (
        <p className="note" role="status">
          {place === 'device' ? t('clean.saved.device') : t('clean.saved', { slug: project.slug, file: project.clean.file })}.
        </p>
      )}
      {project.clean && place === 'device' && (
        <button type="button" className="text-btn" onClick={() => void download()}>
          {t('clean.download')}
        </button>
      )}
      {shown && <PreviewTable data={shown} />}
      <section className="section">
        <h2>{t('clean.title')}</h2>
        {s.steps.length === 0 ? <p>{t('clean.nosteps')}</p> : <Steps steps={s.steps} busy={s.busy !== null} />}
        {s.undone && (
          <button type="button" className="text-btn" disabled={s.busy !== null} onClick={() => void startClean()}>
            {t('clean.redo')}
          </button>
        )}
        <p className="note">{t('clean.raw')}</p>
      </section>
    </>
  );
}

async function download(): Promise<void> {
  const f = await cleanFile();
  if (!f) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

function headVars(h: Headline, pct: (n: number) => string): Record<string, string | number> {
  if (h.kind === 'missing_values') return { column: h.column, n: h.n, pct: pct(h.n / h.rows) };
  if (h.kind === 'duplicate_rows') return { n: h.n };
  return h.kind === 'none' || h.kind === 'structure' ? {} : { column: h.column, n: h.n };
}

function stepColumns(s: RecipeStep): string {
  if ('column' in s) return s.column;
  if (s.op === 'rename') return s.renames.map((r) => r.to).join(', ');
  const c = s.columns ?? [];
  return c.length > 4 ? `${c.slice(0, 4).join(', ')}, +${c.length - 4}` : c.join(', ');
}

function Steps({ steps, busy }: { steps: AppliedSteps; busy: boolean }) {
  const { t, num } = useText();
  return (
    <div className="scroll">
      <table className="steps">
        <thead>
          <tr>
            <th scope="col" style={{ width: '56%' }}>{t('clean.step')}</th>
            <th scope="col" className="num">{t('clean.before')}</th>
            <th scope="col" className="num">{t('clean.after')}</th>
            <th scope="col"><span className="hidden">{t('clean.undo')}</span></th>
          </tr>
        </thead>
        <tbody>
          {steps.map((r) => {
            const s = r.effective;
            const zeros = r.notes.includes('leading_zeros_kept_text');
            const title = t(`op.${s.op}` as Key, {
              cols: stepColumns(s),
              type: s.op === 'cast' ? t(`type.${s.to}`) : '',
              order: s.op === 'parse_date' ? t(`order.${s.day_month_order.value}`) : '',
            });
            const notes = [
              zeros && t('clean.zeros'),
              r.cells_changed > 0 && t(s.op === 'flag_outliers' ? 'clean.flagged' : 'clean.cells', { n: r.cells_changed }),
              r.null_after > 0 && t('clean.lost', { n: r.null_after }),
            ].filter(Boolean);
            return (
              <tr key={r.id}>
                <th scope="row">
                  {title}
                  {notes.length > 0 && <span className="small">{notes.join('. ')}</span>}
                </th>
                <td className="num">{num(r.rows_before)}</td>
                <td className="num">{num(r.rows_after)}</td>
                <td className="act">
                  <button type="button" className="text-btn" disabled={busy} aria-label={`${t('clean.undo')}: ${title}`} onClick={() => void undoStep(r.id)}>
                    {t('clean.undo')}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Long decimals are cut to four places on screen; the file keeps every digit. */
const plain = (v: string | number | boolean) => String(v).replace(/^(-?\d+)\.(\d+)$/, (_, i: string, d: string) => i + `.${d.slice(0, 4)}`.replace(/\.?0+$/, ''));

function PreviewTable({ data }: { data: Preview }) {
  const { t } = useText();
  // Column 0 is the engine's own row number.
  return (
    <section className="section" style={{ marginTop: 32 }}>
      {/* A scrolling box must take focus so the keyboard can scroll it (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="scroll" role="region" aria-label={t('clean.preview', { shown: data.rows.length, total: data.total_rows })} tabIndex={0}>
        <table className="preview">
          <thead>
            <tr>{data.columns.slice(1).map((c) => <th scope="col" key={c.name}>{c.name}</th>)}</tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={String(row[0])}>
                {row.slice(1).map((v, i) => <td key={i}>{v === null ? <i>{t('clean.empty')}</i> : plain(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" style={{ marginTop: 12 }}>{t('clean.preview', { shown: data.rows.length, total: data.total_rows })}</p>
    </section>
  );
}

/** Day/month order or number format: the file cannot say, so Plate asks and never guesses. Nothing is preselected. */
function Ask({ q }: { q: Question }) {
  const { t, date, lang } = useText();
  const [value, setValue] = useState<string | null>(null);
  const [example, setExample] = useState<string | null>(null);
  useEffect(() => {
    if (q.kind !== 'date') return;
    let live = true;
    engine
      .previewRows({ step: 0, offset: 0, limit: 200 })
      .then((r) => {
        const i = r.columns.findIndex((c) => c.name === q.column);
        if (live) setExample(analyse(r.rows.map((row) => row[i] ?? null), lang).examples[0] ?? null);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [q, lang]);
  const reads = (o: 'dmy' | 'mdy') => {
    const d = example ? readAs(example, o) : null;
    return d ? t('ask.reads', { example: example as string, date: date(toDate(d), true) }) : null;
  };
  const options =
    q.kind === 'date'
      ? [
          { v: 'dmy', label: t('ask.date.dmy'), help: reads('dmy') },
          { v: 'mdy', label: t('ask.date.mdy'), help: reads('mdy') },
        ]
      : q.candidates.map((c) => ({ v: c, label: t(`ask.number.${c}` as Key), help: null }));
  const title = t(q.kind === 'date' ? 'ask.date' : 'ask.number', { column: q.column });
  return (
    <>
      <h1>{title}</h1>
      {q.kind === 'date' && <p className="lead">{t('ask.date.body')}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value) answer(q, value);
        }}
      >
        <fieldset>
          <legend className="hidden">{title}</legend>
          {[...options, { v: 'text', label: t('ask.text'), help: null }].map((o) => (
            <label key={o.v} className="option">
              <input type="radio" name="answer" value={o.v} checked={value === o.v} onChange={() => setValue(o.v)} />
              <span>
                {o.label}
                {o.help && <span className="small">{o.help}</span>}
              </span>
            </label>
          ))}
        </fieldset>
        <div>
          <button type="submit" className="btn" disabled={!value}>{t('ask.next')}</button>
        </div>
      </form>
    </>
  );
}
