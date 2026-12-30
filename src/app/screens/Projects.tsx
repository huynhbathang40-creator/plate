import { Link } from 'react-router';
import { PROJECT_STEPS } from '../../contracts/project.ts';
import { screenOf, useDomain } from '../parts.tsx';
import { folder, pickFolder } from '../store/folder.ts';
import { useStore } from '../store/observable.ts';
import { useText } from '../strings.ts';

export function Projects() {
  const { projects, name, place } = useStore(folder);
  const { t, date } = useText();
  const domain = useDomain();
  const day = (iso: string) => {
    const d = new Date(iso);
    return d.toDateString() === new Date().toDateString() ? t('list.today') : date(d);
  };
  return (
    <>
      <div className="top">
        <h1>{t('nav.projects')}</h1>
        <Link className="btn" to="/new">
          {t('list.create')}
        </Link>
      </div>
      {projects === null && <p role="status">{t('app.loading')}</p>}
      {projects?.length === 0 && <p className="lead">{t('list.empty')}</p>}
      {projects && projects.length > 0 && (
        <div className="scroll">
          <table className="projects">
            <thead>
              <tr>
                <th scope="col" style={{ width: '48%' }}>{t('list.question')}</th>
                <th scope="col">{t('list.domain')}</th>
                <th scope="col">{t('list.step')}</th>
                <th scope="col" className="num">{t('list.updated')}</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) =>
                'broken' in p ? (
                  <tr key={p.slug}>
                    <th scope="row" colSpan={4}>
                      {p.slug}
                      <span className="small">{t('list.broken')}</span>
                    </th>
                  </tr>
                ) : (
                  <tr key={p.slug}>
                    <th scope="row">
                      <Link to={`/p/${p.slug}/${screenOf(p.step)}`}>{p.question}</Link>
                      <span className="small">{p.slug}</span>
                    </th>
                    <td>{domain(p.domain)}</td>
                    <td>
                      <strong>{t(`step.${p.step}`)}</strong>
                      <span className="small">
                        {t('list.stepOf', { i: PROJECT_STEPS.indexOf(p.step) + 1, n: PROJECT_STEPS.length })}
                      </span>
                    </td>
                    <td className="num">{day(p.updated)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="note">
        {place === 'device' ? (
          t('list.device')
        ) : (
          <>
        {t('list.where', { name })}{' '}
        <button type="button" className="text-btn" onClick={() => void pickFolder().catch(() => undefined)}>
          {t('folder.other')}
        </button>
          </>
        )}
      </p>
    </>
  );
}
