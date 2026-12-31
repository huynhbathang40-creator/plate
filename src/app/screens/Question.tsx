import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { slugSchema, type Project } from '../../contracts/project.ts';
import { suggestSlug } from '../lib/slug.ts';
import { ErrorNote } from '../parts.tsx';
import { refresh, root } from '../store/folder.ts';
import { createProject } from '../store/project-files.ts';
import { editQuestion } from '../store/work.ts';
import { useText } from '../strings.ts';
import { Techniques } from './ba/Brief.tsx';

const KNOWN = ['healthcare', 'finance'];

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string | undefined; error?: string | undefined; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        <strong>{label}</strong>
      </label>
      {children}
      {help && <span className="small" id={`${id}-help`}>{help}</span>}
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

/** Creates a project, or edits the question of an existing one. No analysis starts without both answers (US-1). */
export function Question({ project }: { project?: Project }) {
  const { t } = useText();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(project?.question ?? '');
  const [who, setWho] = useState(project?.decision_maker ?? '');
  const known = !project || KNOWN.includes(project.domain);
  const [domain, setDomain] = useState(known ? (project?.domain ?? 'healthcare') : 'other');
  const [other, setOther] = useState(known ? '' : (project?.domain ?? ''));
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [taken, setTaken] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  const slug = ownSlug ?? suggestSlug(question);
  const need = (v: string) => (tried && v.trim() === '' ? t('q.required') : undefined);
  const slugError = taken === slug && slug ? t('q.taken') : tried && !slugSchema.safeParse(slug).success ? t('q.slug.help') : undefined;
  const fields = (id: string, error: string | undefined) => ({
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : `${id}-help`,
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const d = domain === 'other' ? other.trim() : domain;
    const base = { question: question.trim(), decision_maker: who.trim(), domain: d };
    const bad = !base.question ? 'q' : !base.decision_maker ? 'who' : !d ? 'other' : !project && !slugSchema.safeParse(slug).success ? 'slug' : null;
    if (bad) return document.getElementById(bad)?.focus();
    setState('saving');
    if (project) return setState((await editQuestion(base)) ? 'saved' : 'idle');
    const now = new Date().toISOString();
    try {
      const ok = await createProject(root(), { plate_project: 1, slug, ...base, created: now, updated: now, step: 'data', data: null, clean: null, analysis: null });
      if (!ok) {
        setTaken(slug);
        setState('idle');
        return;
      }
      await refresh();
      void navigate(`/p/${slug}/question/goals`);
    } catch {
      setState('failed');
    }
  }

  const changed = () => setState('idle');
  return (
    <>
      <h1>{t(project ? 'q.edit' : 'q.new')}</h1>
      <form onSubmit={(e) => void submit(e)} onChange={changed} noValidate>
        {state === 'failed' && <ErrorNote error={{ kind: 'save' }} />}
        <Field id="q" label={t('q.question')} help={t('q.question.help')} error={need(question)}>
          <textarea {...fields('q', need(question))} rows={2} maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </Field>
        <Field id="who" label={t('q.who')} help={t('q.who.help')} error={need(who)}>
          <input type="text" {...fields('who', need(who))} maxLength={200} value={who} onChange={(e) => setWho(e.target.value)} />
        </Field>
        <Field id="domain" label={t('q.domain')}>
          <select id="domain" value={domain} onChange={(e) => setDomain(e.target.value)}>
            {(['healthcare', 'finance', 'other'] as const).map((d) => (
              <option key={d} value={d}>
                {t(`domain.${d}`)}
              </option>
            ))}
          </select>
        </Field>
        {domain === 'other' && (
          <Field id="other" label={t('q.domain.other')} error={need(other)}>
            <input type="text" id="other" aria-invalid={need(other) ? true : undefined} aria-describedby={need(other) ? 'other-error' : undefined} maxLength={80} value={other} onChange={(e) => setOther(e.target.value)} />
          </Field>
        )}
        {!project && (
          <Field id="slug" label={t('q.slug')} help={slugError ? undefined : t('q.slug.help')} error={slugError}>
            <input type="text" {...fields('slug', slugError)} maxLength={60} value={slug} onChange={(e) => setOwnSlug(e.target.value)} />
          </Field>
        )}
        <div className="actions" style={{ marginTop: 0 }}>
          <button type="submit" className="btn" disabled={state === 'saving'}>
            {t(project ? 'q.save' : 'list.create')}
          </button>
          <span role="status">{state === 'saved' ? t('q.saved') : ''}</span>
        </div>
      </form>
      {project && <Techniques project={project} />}
    </>
  );
}
