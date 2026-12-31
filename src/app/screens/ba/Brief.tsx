// The forms of the Question step: goals, scope, stakeholders, RACI and open questions.
import { Link } from 'react-router';
import { ME, RACI as ROLES, type Ba, type Stakeholder, type Task } from '../../../contracts/ba.ts';
import type { Project } from '../../../contracts/project.ts';
import { askState, goalGap, newId, quadrant, raciGap, raciPeople, sourceGap, type Quadrant } from '../../lib/ba.ts';
import { useStore } from '../../store/observable.ts';
import { updateBa, work } from '../../store/work.ts';
import { useText } from '../../strings.ts';
import { Form, PARTS, partPath, Rows, useClaimFields } from './parts.tsx';

type P = { project: Project };
const put = (patch: Partial<Ba>) => updateBa((b) => ({ ...b, ...patch }));

function useNext(project: Project, part: (typeof PARTS)['question'][number]) {
  const { t } = useText();
  const name = PARTS.question[PARTS.question.indexOf(part) + 1];
  return name ? { to: `/p/${project.slug}/question/${name}`, name: t(`ba.${name}`) } : { to: `/p/${project.slug}/data`, name: t('step.data') };
}

/** Under the question: each technique as the question it answers, so nobody has to know its name first. */
export function Techniques({ project }: P) {
  const { t } = useText();
  const { ba } = useStore(work);
  if (!ba) return null;
  const people = raciPeople(ba);
  const info = {
    goals: { n: ba.goals.length, fix: ba.goals.filter(goalGap).length },
    scope: { n: ba.scope_in.length + ba.scope_out.length + ba.assumptions.length + ba.risks.length, fix: ba.assumptions.filter(sourceGap).length },
    stakeholders: { n: ba.stakeholders.length, fix: ba.stakeholders.filter(sourceGap).length },
    raci: { n: ba.tasks.length, fix: ba.tasks.filter((x) => raciGap(x, people)).length },
    asks: { n: ba.asks.length, fix: ba.asks.filter((a) => askState(a) === 'nosource').length },
  };
  return (
    <section className="section">
      <h2>{t('pick.title')}</h2>
      <ul className="picks">
        {(['goals', 'scope', 'stakeholders', 'raci', 'asks'] as const).map((k) => (
          <li key={k}>
            <Link to={`/p/${project.slug}/${partPath('question', k)}`}>{t(`pick.${k}`)}</Link>
            <span className="small">
              {t(`ba.${k}`)}. {info[k].n === 0 ? t('pick.empty') : t('pick.n', { n: info[k].n })}
              {info[k].fix > 0 && `, ${t('pick.fix', { n: info[k].fix })}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Goals({ project }: P) {
  const { t } = useText();
  return (
    <Form id="goals" next={useNext(project, 'goals')}>
      {(ba) => (
        <>
          <label className="field problem">
            <span>{t('goals.problem')}</span>
            <textarea rows={3} maxLength={1000} value={ba.problem} onChange={(e) => put({ problem: e.target.value })} />
          </label>
          <Rows
            rows={ba.goals}
            onChange={(goals) => put({ goals })}
            empty={{ result: '', measure: '', deadline: '', met: 'open' }}
            add={t('goals.add')}
            one={(n) => t('goals.one', { n })}
            limit={10}
            gap={(g) => {
              const k = goalGap(g);
              return k && t(`goals.gap.${k}`);
            }}
            fields={[
              { key: 'result', label: t('goals.result'), kind: 'long' },
              { key: 'measure', label: t('goals.measure'), kind: 'long' },
              { key: 'deadline', label: t('goals.deadline'), kind: 'date' },
              { key: 'met', label: t('goals.met'), kind: 'select', options: (['open', 'yes', 'no'] as const).map((v) => [v, t(`goals.met.${v}`)] as const) },
            ]}
          />
        </>
      )}
    </Form>
  );
}

export function Scope({ project }: P) {
  const { t } = useText();
  const claims = useClaimFields<Ba['assumptions'][number]>();
  return (
    <Form id="scope" next={useNext(project, 'scope')}>
      {(ba) => (
        <>
          <div className="two">
            {(['in', 'out'] as const).map((k) => (
              <section key={k}>
                <h2>{t(`scope.${k}`)}</h2>
                <Rows
                  rows={ba[`scope_${k}`]}
                  onChange={(rows) => put({ [`scope_${k}`]: rows })}
                  empty={{ text: '' }}
                  add={t(`scope.${k}.add`)}
                  one={(n) => t(`scope.${k}.one`, { n })}
                  limit={30}
                  fields={[{ key: 'text', label: t('scope.text'), wide: true }]}
                />
              </section>
            ))}
          </div>
          <section className="section">
            <h2>{t('scope.assumptions')}</h2>
            <Rows
              rows={ba.assumptions}
              onChange={(assumptions) => put({ assumptions })}
              empty={{ text: '', claim: 'assumption', source: '' }}
              add={t('scope.assumptions.add')}
              one={(n) => t('scope.assumptions.one', { n })}
              limit={30}
              gap={(a) => (sourceGap(a) ? t('ba.source.gap') : null)}
              fields={[{ key: 'text', label: t('scope.text'), wide: true }, ...claims]}
            />
          </section>
          <section className="section">
            <h2>{t('scope.risks')}</h2>
            <Rows
              rows={ba.risks}
              onChange={(risks) => put({ risks })}
              empty={{ text: '', response: '' }}
              add={t('scope.risks.add')}
              one={(n) => t('scope.risks.one', { n })}
              limit={30}
              fields={[
                { key: 'text', label: t('scope.risk'), kind: 'long' },
                { key: 'response', label: t('scope.response'), kind: 'long' },
              ]}
            />
          </section>
        </>
      )}
    </Form>
  );
}

const person = (role: string): Stakeholder => ({ id: newId(), role, need: '', influence: 'high', interest: 'high', claim: 'assumption', source: '' });

export function Stakeholders({ project }: P) {
  const { t } = useText();
  const claims = useClaimFields<Stakeholder>();
  const levels = (['high', 'low'] as const).map((v) => [v, t(`who.${v}`)] as const);
  return (
    <Form id="who" next={useNext(project, 'stakeholders')}>
      {(ba) => (
        <>
          <Rows
            rows={ba.stakeholders}
            onChange={(stakeholders) => put({ stakeholders })}
            empty={{ role: '', need: '', influence: 'high', interest: 'high', claim: 'assumption', source: '' }}
            add={t('who.add')}
            one={(n) => t('who.one', { n })}
            limit={20}
            gap={(s) => (sourceGap(s) ? t('ba.source.gap') : null)}
            fields={[
              { key: 'role', label: t('who.role') },
              { key: 'need', label: t('who.need'), kind: 'long' },
              { key: 'influence', label: t('who.influence'), kind: 'select', options: levels },
              { key: 'interest', label: t('who.interest'), kind: 'select', options: levels },
              ...claims,
            ]}
            extra={
              ba.stakeholders.length === 0 && (
                <button type="button" className="text-btn" onClick={() => put({ stakeholders: [person(project.decision_maker)] })}>
                  {t('who.maker', { who: project.decision_maker })}
                </button>
              )
            }
          />
          {ba.stakeholders.length > 0 && <Map people={ba.stakeholders} />}
        </>
      )}
    </Form>
  );
}

function Map({ people }: { people: readonly Stakeholder[] }) {
  const { t } = useText();
  // Influence goes up, interest goes right, as in the usual drawing of this map.
  return (
    <section className="section">
      <h2>{t('who.map')}</h2>
      <div className="quads">
        {(['satisfy', 'manage', 'monitor', 'inform'] as const satisfies readonly Quadrant[]).map((q) => {
          const list = people.filter((p) => quadrant(p) === q);
          return (
            <div key={q} className={q === 'manage' ? 'quad main' : 'quad'}>
              <h3>{t(`who.${q}`)}</h3>
              <p className="small">{t(`who.${q}.why`)}</p>
              {list.length === 0 ? (
                <p className="small">{t('who.none')}</p>
              ) : (
                <ul>
                  {list.map((p) => (
                    <li key={p.id}>
                      {p.role.trim() || t('who.unnamed')}
                      {p.claim !== 'fact' && <span className="small">{t(`ba.claim.${p.claim}`)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Raci({ project }: P) {
  const { t } = useText();
  return (
    <Form id="raci" next={useNext(project, 'raci')}>
      {(ba) =>
        ba.stakeholders.length === 0 ? (
          <div className="actions">
            <p>{t('raci.nobody')}</p>
            <Link to={`/p/${project.slug}/question/stakeholders`}>{t('who.add')}</Link>
          </div>
        ) : (
          <RaciTable ba={ba} />
        )
      }
    </Form>
  );
}

function RaciTable({ ba }: { ba: Ba }) {
  const { t } = useText();
  const people = [{ id: ME, role: t('raci.me') }, ...ba.stakeholders.map((s) => ({ id: s.id, role: s.role.trim() || t('who.unnamed') }))];
  const ids = raciPeople(ba);
  const change = (id: string, patch: (x: Task) => Task) => put({ tasks: ba.tasks.map((x) => (x.id === id ? patch(x) : x)) });
  const task = (name: string): Task => ({ id: newId(), name, roles: { [ME]: 'R' } });
  return (
    <>
      {ba.tasks.length > 0 && (
        <div className="scroll raci">
          <table>
            <thead>
              <tr>
                <th scope="col">{t('raci.task')}</th>
                {people.map((p) => <th key={p.id} scope="col">{p.role}</th>)}
                <th scope="col"><span className="hidden">{t('ba.remove')}</span></th>
              </tr>
            </thead>
            <tbody>
              {ba.tasks.map((x, i) => {
                const gap = raciGap(x, ids);
                const one = x.name.trim() || t('raci.one', { n: i + 1 });
                return (
                  <tr key={x.id}>
                    <td>
                      <input type="text" aria-label={t('raci.one', { n: i + 1 })} maxLength={300} value={x.name} onChange={(e) => change(x.id, (y) => ({ ...y, name: e.target.value }))} />
                      <span className={gap ? 'field-error' : 'small'}>{t(gap ? `raci.gap.${gap}` : 'raci.fine')}</span>
                    </td>
                    {people.map((p) => (
                      <td key={p.id}>
                        <select aria-label={`${one}, ${p.role}`} value={x.roles[p.id] ?? ''} onChange={(e) => change(x.id, (y) => ({ ...y, roles: { ...y.roles, [p.id]: e.target.value as (typeof ROLES)[number] } }))}>
                          {ROLES.map((r) => <option key={r} value={r}>{r === '' ? t('raci.none') : r === 'AR' ? 'A + R' : r}</option>)}
                        </select>
                      </td>
                    ))}
                    <td className="act">
                      <button type="button" className="text-btn" aria-label={`${t('ba.remove')} ${one}`} onClick={() => put({ tasks: ba.tasks.filter((y) => y.id !== x.id) })}>
                        {t('ba.remove')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="row-add">
        {ba.tasks.length < 30 && <button type="button" className="text-btn" onClick={() => put({ tasks: [...ba.tasks, task('')] })}>{t('raci.add')}</button>}
        {ba.tasks.length === 0 && (
          <button type="button" className="text-btn" onClick={() => put({ tasks: (['raci.s1', 'raci.s2', 'raci.s3', 'raci.s4'] as const).map((k) => task(t(k))) })}>
            {t('raci.starter')}
          </button>
        )}
      </div>
    </>
  );
}

export function Asks({ project }: P) {
  const { t } = useText();
  const claims = useClaimFields<Ba['asks'][number]>().map((f) => ({ ...f, show: (r: Ba['asks'][number]) => r.answer.trim() !== '' && (f.show?.(r) ?? true) }));
  return (
    <Form id="asks" next={useNext(project, 'asks')}>
      {(ba) => {
        const states = ba.asks.map(askState);
        const n = (...s: string[]) => states.filter((x) => s.includes(x)).length;
        return (
          <>
            {ba.asks.length > 0 && <p className="meta count">{t('asks.count', { open: n('open'), assumed: n('assumption', 'nosource'), fact: n('fact') })}</p>}
            <Rows
              rows={ba.asks}
              onChange={(asks) => put({ asks })}
              empty={{ question: '', who: '', answer: '', claim: 'assumption', source: '' }}
              add={t('asks.add')}
              one={(k) => t('asks.one', { n: k })}
              limit={60}
              gap={(a) => (askState(a) === 'nosource' ? t('ba.source.gap') : null)}
              fields={[
                { key: 'question', label: t('asks.question'), kind: 'long' },
                { key: 'who', label: t('asks.who') },
                { key: 'answer', label: t('asks.answer'), kind: 'long', max: 1000 },
                ...claims,
              ]}
              extra={
                ba.asks.length === 0 && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => put({ asks: (['asks.s1', 'asks.s2', 'asks.s3', 'asks.s4'] as const).map((k) => ({ id: newId(), question: t(k), who: '', answer: '', claim: 'assumption', source: '' })) })}
                  >
                    {t('asks.starter')}
                  </button>
                )
              }
            />
          </>
        );
      }}
    </Form>
  );
}
