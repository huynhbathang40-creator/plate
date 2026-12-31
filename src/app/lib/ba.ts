// The checks behind the business analysis forms and the "done" conditions of each step. They look at whether the forms
// are complete and agree with each other. They cannot tell whether what was written is true.
import { ME, type Ask, type Ba, type Goal, type Kpi, type KpiCalc, type Stakeholder, type Task } from '../../contracts/ba.ts';
import { PROJECT_STEPS, type Project, type ProjectStep } from '../../contracts/project.ts';

export const newId = (): string => crypto.randomUUID().slice(0, 8);
const filled = (s: string) => s.trim() !== '';

/** The first thing missing from a goal. A measure without a number cannot be checked at the end. */
export function goalGap(g: Goal): 'result' | 'measure' | 'number' | 'deadline' | null {
  if (!filled(g.result)) return 'result';
  if (!filled(g.measure)) return 'measure';
  if (!/\p{N}/u.test(g.measure) && !/\p{N}/u.test(g.result)) return 'number';
  return g.deadline === '' ? 'deadline' : null;
}

/** A fact without a source is only an assumption. */
export const sourceGap = (x: { claim: string; source: string }): boolean => x.claim === 'fact' && !filled(x.source);

const roleOf = (t: Task, id: string) => t.roles[id] ?? '';
/** Exactly one person is accountable for a task, and somebody does it. Roles of removed stakeholders do not count. */
export function raciGap(t: Task, people: readonly string[]): 'none_a' | 'many_a' | 'none_r' | null {
  const roles = people.map((p) => roleOf(t, p));
  const a = roles.filter((r) => r === 'A' || r === 'AR').length;
  if (a === 0) return 'none_a';
  if (a > 1) return 'many_a';
  return roles.some((r) => r === 'R' || r === 'AR') ? null : 'none_r';
}
export const raciPeople = (ba: Ba): string[] => [ME, ...ba.stakeholders.map((s) => s.id)];

export type AskState = 'open' | 'nosource' | 'assumption' | 'fact';
export function askState(a: Ask): AskState {
  if (!filled(a.answer) || a.claim === 'validate') return 'open';
  return a.claim === 'assumption' ? 'assumption' : sourceGap(a) ? 'nosource' : 'fact';
}

export type Quadrant = 'manage' | 'satisfy' | 'inform' | 'monitor';
export const quadrant = (s: Pick<Stakeholder, 'influence' | 'interest'>): Quadrant =>
  s.influence === 'high' ? (s.interest === 'high' ? 'manage' : 'satisfy') : s.interest === 'high' ? 'inform' : 'monitor';

export const isShare = (c: KpiCalc) => c.agg === 'share_above' || c.agg === 'share_yes';
export const kpiGap = (k: Kpi): 'name' | 'meaning' | 'direction' | null =>
  !filled(k.name) ? 'name' : !filled(k.meaning) ? 'meaning' : k.direction === '' ? 'direction' : null;
/** The target of a share is typed as a percentage. */
export function targetMet(k: Kpi): boolean | null {
  const v = k.value?.value;
  if (k.target === null || v === null || v === undefined || k.direction === '') return null;
  const now = isShare(k.calc) ? v * 100 : v;
  return k.direction === 'up' ? now >= k.target : now <= k.target;
}
export const kpiColumns = (ba: Ba): string[] => [
  ...new Set(ba.kpis.flatMap((k) => [k.calc.column, k.calc.focus?.column]).filter((c): c is string => typeof c === 'string')),
];

/** The formula in plain English, for kpis.json. */
export function formula(c: KpiCalc): string {
  const of = {
    count: 'count(rows)',
    sum: `sum(${c.column})`,
    avg: `avg(${c.column})`,
    share_yes: `count(${c.column} = yes) / count(${c.column} is not null)`,
    share_above: `count(${c.column} > ${c.threshold}) / count(${c.column} is not null)`,
  }[c.agg];
  return c.focus ? `${of} where ${c.focus.column} = '${c.focus.value}'` : of;
}

/** Problems that make a form contradict itself. An empty form has none: every form is optional. */
export function formErrors(ba: Ba): number {
  const people = raciPeople(ba);
  return (
    ba.tasks.filter((t) => raciGap(t, people)).length +
    ba.asks.filter((a) => askState(a) === 'nosource').length +
    [...ba.assumptions, ...ba.stakeholders].filter(sourceGap).length
  );
}

/** The same content reads the same whatever the order of its fields, on screen or back from the file. */
const sorted = (_: string, v: unknown) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v;
/** Short fingerprint (FNV-1a). It only has to notice a change, not to resist an attack. */
function mark(v: unknown): string {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify(v, sorted)) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(16);
}
export type Approvable = keyof Ba['approved'];
export const stamp = (what: Approvable, p: Project, ba: Ba): string =>
  what === 'question'
    ? mark([p.question, p.decision_maker, ba.problem, ba.goals.map((g) => [g.result, g.measure, g.deadline]), ba.scope_in, ba.scope_out])
    : mark([p.clean, p.analysis, ba.kpis.map((k) => [k.name, k.calc, k.value])]);
export const approvable = (s: ProjectStep): s is Approvable => s === 'question' || s === 'dashboard';

export type ConditionId = 'asked' | 'goal' | 'forms' | 'file' | 'dictionary' | 'clean' | 'kpi' | 'values' | 'kpis_ready';
export interface Condition {
  id: ConditionId;
  ok: boolean;
  /** The screen that settles it, inside the project. */
  to: string;
}

export function conditions(step: ProjectStep, p: Project, ba: Ba): Condition[] {
  const defined = ba.kpis.length > 0 && ba.kpis.every((k) => kpiGap(k) === null);
  const valued = ba.kpis.length > 0 && ba.kpis.every((k) => k.value !== null && k.value.value !== null);
  const known = (c: string) => filled(ba.dictionary[c] ?? '');
  switch (step) {
    case 'question':
      return [
        { id: 'asked', ok: filled(p.question) && filled(p.decision_maker), to: 'question' },
        { id: 'goal', ok: ba.goals.length > 0 && ba.goals.every((g) => goalGap(g) === null), to: 'question/goals' },
        { id: 'forms', ok: formErrors(ba) === 0, to: 'question' },
      ];
    case 'data':
      return [
        { id: 'file', ok: p.data !== null, to: 'data' },
        { id: 'dictionary', ok: Object.values(ba.dictionary).some(filled) && kpiColumns(ba).every(known), to: 'data/dictionary' },
      ];
    case 'clean':
      return [{ id: 'clean', ok: p.clean !== null, to: 'clean' }];
    case 'analysis':
      return [
        { id: 'kpi', ok: defined, to: 'analysis/kpi' },
        { id: 'values', ok: p.clean !== null && valued, to: 'analysis/kpi' },
      ];
    case 'dashboard':
      return [{ id: 'kpis_ready', ok: p.clean !== null && defined && valued, to: 'analysis/kpi' }];
    default:
      return [];
  }
}

export function approval(step: ProjectStep, p: Project, ba: Ba): 'none' | 'old' | 'yes' {
  if (!approvable(step) || ba.approved[step] === null) return 'none';
  return ba.approved[step] === stamp(step, p, ba) ? 'yes' : 'old';
}

/** Check and Finish have no screen yet, so they are never done. */
export function isDone(step: ProjectStep, p: Project, ba: Ba): boolean {
  const list = conditions(step, p, ba);
  return list.length > 0 && list.every((c) => c.ok) && (!approvable(step) || approval(step, p, ba) === 'yes');
}
export const doneSteps = (p: Project, ba: Ba): ProjectStep[] => PROJECT_STEPS.filter((s) => isDone(s, p, ba));
