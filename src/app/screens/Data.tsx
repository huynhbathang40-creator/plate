import { useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Project } from '../../contracts/project.ts';
import { gapsByColumn, problems } from '../lib/headline.ts';
import { ErrorNote } from '../parts.tsx';
import { useStore } from '../store/observable.ts';
import { ACCEPT, cancelSheets, pickFile, TEXT_LIMIT, WHOLE_LIMIT, work } from '../store/work.ts';
import { useText } from '../strings.ts';

const SHOWN = 4;
const MB = 1024 * 1024;

export function Data({ project }: { project: Project }) {
  const { profile, busy, error, recipe, sheets } = useStore(work);
  const { t, num } = useText();
  const input = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const choose = () => input.current?.click();
  const picker = (
    <input
      ref={input}
      type="file"
      accept={ACCEPT}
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
  const limit = `${t('data.limit', { text: TEXT_LIMIT / MB, whole: WHOLE_LIMIT / MB })} ${t('data.copy')}`;
  const d = project.data;

  if (sheets) return <SheetChoice key={sheets.file.name} file={sheets.file} names={sheets.names} />;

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

function SheetChoice({ file, names }: { file: File; names: string[] }) {
  const { t } = useText();
  const [name, setName] = useState<string | null>(null);
  return (
    <>
      <h1>{t('sheet.title')}</h1>
      <p className="lead">{t('sheet.body', { file: file.name, n: names.length })}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name !== null) void pickFile(file, name);
        }}
      >
        <fieldset>
          <legend className="hidden">{t('sheet.title')}</legend>
          {names.map((n) => (
            <label key={n} className="option">
              <input type="radio" name="sheet" value={n} checked={name === n} onChange={() => setName(n)} />
              <span>{n}</span>
            </label>
          ))}
        </fieldset>
        <div className="actions" style={{ marginTop: 0 }}>
          <button type="submit" className="btn" disabled={name === null}>{t('ask.next')}</button>
          <button type="button" className="text-btn" onClick={cancelSheets}>{t('sheet.cancel')}</button>
        </div>
      </form>
    </>
  );
}
