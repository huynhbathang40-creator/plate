import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PROJECT_STEPS, type Project } from '../contracts/project.ts';
import { doneSteps } from './lib/ba.ts';
import { useStore } from './store/observable.ts';
import { work, type WorkError } from './store/work.ts';
import { toggleLang, useText } from './strings.ts';

const READY = ['question', 'data', 'clean', 'analysis', 'dashboard'] as const;
/** The screen that shows a project: steps without a screen yet open the last one that has it. */
export const screenOf = (step: Project['step']): string => (READY as readonly string[]).includes(step) ? step : 'dashboard';

export function Header({ project, current }: { project?: Project; current?: Project['step'] }) {
  const { t } = useText();
  const { ba } = useStore(work);
  const done = project && ba ? doneSteps(project, ba) : [];
  return (
    <header className="wrap">
      <Link className="logo" to="/" aria-label={t('app.home')}>
        <svg aria-hidden="true" width="82" height="37" viewBox="0 0 440 198" fill="none" stroke="#311B11" strokeWidth="16">
          <path d="M14 50V195" />
          <circle cx="57" cy="100" r="43" />
          <circle cx="57" cy="100" r="19" fill="#A47864" stroke="none" />
          <path d="M136 5V150" />
          <circle cx="213" cy="100" r="43" />
          <path d="M256 50V150" />
          <path d="M300 18V150M279 57H325" />
          <path d="M345 100H431A43 43 0 1 0 415.6 132.9" />
        </svg>
      </Link>
      {project ? (
        <nav aria-label={t('nav.steps')}>
          {PROJECT_STEPS.map((s) =>
            (READY as readonly string[]).includes(s) ? (
              <Link key={s} to={`/p/${project.slug}/${s}`} aria-current={s === current ? 'step' : undefined}>
                {t(`step.${s}`)}
                {done.includes(s) && <span className="hidden">, {t('done.stepDone')}</span>}
                {done.includes(s) && <span aria-hidden="true"> ✓</span>}
              </Link>
            ) : (
              <span key={s} title={t('nav.later')}>
                {t(`step.${s}`)}
              </span>
            ),
          )}
        </nav>
      ) : (
        <nav aria-label={t('nav.main')}>
          <Link to="/" aria-current={current ? undefined : 'page'}>
            {t('nav.projects')}
          </Link>
        </nav>
      )}
      <button type="button" className="text-btn lang push" aria-label={t('app.lang')} onClick={toggleLang}>
        VI / EN
      </button>
    </header>
  );
}

export function ErrorNote({ error, children }: { error: WorkError; children?: ReactNode }) {
  const { t } = useText();
  const mb = (n: number) => Math.ceil(n / 1024 / 1024);
  return (
    <div className="alert" role="alert">
      {error.kind === 'too_large'
        ? t('err.too_large', { size: mb(error.size), limit: mb(error.limit) })
        : t(`err.${error.kind}`)}
      {children}
    </div>
  );
}

/** Known domains are stored as ids so both languages can name them; anything else is the person's own words. */
export function useDomain(): (d: string) => string {
  const { t } = useText();
  return (d) => (d === 'healthcare' || d === 'finance' ? t(`domain.${d}`) : d);
}

/** Analysis and Dashboard need a cleaned table; while a project opens there is only a status line. */
export function NeedsClean({ project }: { project: Project }) {
  const { t } = useText();
  const { busy, error } = useStore(work);
  if (busy) return <p role="status">{t(`busy.${busy}`)}</p>;
  return (
    <>
      {error && <ErrorNote error={error} />}
      <h1>{t('an.needsclean')}</h1>
      <div className="actions">
        <Link className="btn" to={`/p/${project.slug}/${project.data ? 'clean' : 'data'}`}>{t(project.data ? 'data.clean' : 'data.title')}</Link>
      </div>
    </>
  );
}
