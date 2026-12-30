import { useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Project } from '../../contracts/project.ts';
import { gapsByColumn, problems } from '../lib/headline.ts';
import { ErrorNote } from '../parts.tsx';
import { useStore } from '../store/observable.ts';
import { CSV_LIMIT, pickFile, work } from '../store/work.ts';
import { useText } from '../strings.ts';

const SHOWN = 4;

export function Data({ project }: { project: Project }) {
  const { profile, busy, error, recipe } = useStore(work);
  const { t, num } = useText();
  const input = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const choose = () => input.current?.click();
  const picker = (
    <input
      ref={input}
      type="file"
      accept=".csv,.tsv,.txt"
      className="hidden"
      tabIndex={-1}
      aria-label={t('data.pick')}
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        setAsking(false);
        if (f) void pickFile(f);
      }}
    />
  );
  const limit = `${t('data.limit', { mb: CSV_LIMIT / 1024 / 1024 })} ${t('data.copy')}`;
  const d = project.data;

  if (!d || error?.kind === 'raw_missing')
    return (
      <>
        {error && <ErrorNote error={error} />}
        <h1>{t('data.title')}</h1>
        <p className="lead">{limit}</p>
        <div className="actions">
          <button type="button" className="btn" disabled={busy !== null} onClick={choose}>
            {t('data.pick')}
          </button>
          <span role="status">{busy ? t(`busy.${busy}`) : ''}</span>
        </div>
        {picker}
      </>
    );

  // Gaps are listed column by column, because which column has them decides what can be analysed.
  const list = profile
    ? problems(profile).flatMap((p) =>
        p.id === 'missing_values'
          ? gapsByColumn(profile).map((g) => ({ id: p.id, columns: [g.column], affected: g.n }))
          : [p],
      )
    : [];
  return (
    <>
      {error && <ErrorNote error={error} />}
      <p className="meta">{t('data.meta', { file: d.file, rows: d.rows, cols: d.columns })}</p>
      <h1>{t('data.score', { score: num(d.score, 1) })}</h1>
      {profile && list.length === 0 && <p className="lead">{t('data.none')}</p>}
      <div className="actions">
        {profile && !busy && (
          <Link className="btn" to={`/p/${project.slug}/clean`}>
            {t('data.clean')}
          </Link>
        )}
        {!asking && !busy && (
          <button type="button" className="text-btn" onClick={() => (recipe ? setAsking(true) : choose())}>
            {t('data.replace')}
          </button>
        )}
        <span role="status">{busy ? t(`busy.${busy}`) : ''}</span>
      </div>
      {asking && (
        <div className="alert" style={{ marginTop: 24 }}>
          <p>{t('data.replace.ask')}</p>
          <div className="actions" style={{ marginTop: 8 }}>
            <button type="button" className="text-btn" onClick={choose}>{t('data.replace.yes')}</button>
            <button type="button" className="text-btn" onClick={() => setAsking(false)}>{t('data.cancel')}</button>
          </div>
        </div>
      )}
      {picker}
      {list.length > 0 && (
        <section className="section">
          <h2>{t('data.found')}</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('data.problem')}</th>
                  <th scope="col">{t('data.columns')}</th>
                  <th scope="col" className="num">{t('data.count')}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={`${p.id}:${p.columns[0] ?? ''}`}>
                    <th scope="row">{t(`issue.${p.id}`)}</th>
                    <td>
                      {p.columns.slice(0, SHOWN).join(', ')}
                      {p.columns.length > SHOWN && ` ${t('data.more', { n: p.columns.length - SHOWN })}`}
                    </td>
                    <td className="num">{num(p.affected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="note">{limit}</p>
    </>
  );
}
