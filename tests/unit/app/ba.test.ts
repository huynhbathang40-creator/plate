import { describe, expect, it } from 'vitest';
import { baSchema, emptyBa, ME, type Ba, type Kpi } from '../../../src/contracts/ba.ts';
import { projectSchema, type Project } from '../../../src/contracts/project.ts';
import { askState, conditions, doneSteps, formErrors, formula, goalGap, quadrant, raciGap, stamp, targetMet, approval } from '../../../src/app/lib/ba.ts';

const project = (patch: Partial<Project> = {}): Project => ({
  ...projectSchema.parse({
    plate_project: 1, slug: 'cms', question: 'Q?', decision_maker: 'Manager', domain: 'healthcare',
    created: '2026-12-30T00:00:00Z', updated: '2026-12-30T00:00:00Z', step: 'data', data: null, clean: null,
  }),
  ...patch,
});
const clean = { file: 'x.csv', rows: 2, columns: 2, score: 90 };
const goal = { id: 'g', result: 'Name 3 areas', measure: 'days', deadline: '2027-02-21', met: 'open' as const };
const kpi: Kpi = {
  id: 'k', name: 'N', meaning: 'M', unit: '', direction: 'down', target: 50,
  calc: { agg: 'share_above', column: 'Ratio', threshold: 1, focus: { column: 'State', value: 'FL' } }, value: { value: 0.671, n: 161 },
};
const ba = (patch: Partial<Ba>): Ba => ({ ...emptyBa(), ...patch });

describe('goals', () => {
  it('name the first missing part; a measure needs a number', () => {
    expect(goalGap(goal)).toBeNull();
    expect(goalGap({ ...goal, result: ' ' })).toBe('result');
    expect(goalGap({ ...goal, result: 'Name the areas' })).toBe('number');
    expect(goalGap({ ...goal, deadline: '' })).toBe('deadline');
  });
});

describe('RACI', () => {
  it('needs exactly one A and at least one R, and ignores people who were removed', () => {
    const t = (roles: Ba['tasks'][number]['roles']) => ({ id: 't', name: '', roles });
    expect(raciGap(t({ [ME]: 'R' }), [ME, 's'])).toBe('none_a');
    expect(raciGap(t({ [ME]: 'A', s: 'AR' }), [ME, 's'])).toBe('many_a');
    expect(raciGap(t({ [ME]: 'A' }), [ME, 's'])).toBe('none_r');
    expect(raciGap(t({ [ME]: 'AR' }), [ME, 's'])).toBeNull();
    expect(raciGap(t({ [ME]: 'R', gone: 'A' }), [ME, 's'])).toBe('none_a');
  });
});

describe('claims', () => {
  it('a fact without a source is an error; no answer stays open', () => {
    const a = { id: 'a', question: 'Q', who: '', answer: 'x', claim: 'fact' as const, source: '' };
    expect(askState(a)).toBe('nosource');
    expect(askState({ ...a, source: 'guide' })).toBe('fact');
    expect(askState({ ...a, answer: '' })).toBe('open');
    expect(formErrors(ba({ asks: [a] }))).toBe(1);
    expect(formErrors(emptyBa())).toBe(0);
  });
  it('places people on the map', () => {
    expect(quadrant({ influence: 'high', interest: 'low' })).toBe('satisfy');
    expect(quadrant({ influence: 'low', interest: 'high' })).toBe('inform');
  });
});

describe('KPIs', () => {
  it('write the formula and compare a share with a target in per cent', () => {
    expect(formula(kpi.calc)).toBe("count(Ratio > 1) / count(Ratio is not null) where State = 'FL'");
    expect(targetMet(kpi)).toBe(false);
    expect(targetMet({ ...kpi, direction: 'up' })).toBe(true);
    expect(targetMet({ ...kpi, target: null })).toBeNull();
  });
});

describe('steps', () => {
  it('nothing is done just because a screen was opened', () => {
    expect(doneSteps(project({ step: 'dashboard' }), emptyBa())).toEqual([]);
  });
  it('question and dashboard need approval, and a later change withdraws it', () => {
    const p = project({ clean });
    let b = ba({ goals: [goal], kpis: [kpi], dictionary: { Ratio: 'x', State: 'y' } });
    expect(doneSteps(p, b)).toEqual(['clean', 'analysis']);
    b = { ...b, approved: { question: stamp('question', p, b), dashboard: stamp('dashboard', p, b) } };
    expect(doneSteps(p, b)).toEqual(['question', 'clean', 'analysis', 'dashboard']);
    expect(approval('question', p, { ...b, goals: [{ ...goal, result: 'Name 5 areas' }] })).toBe('old');
    // Recording the outcome of a goal is not a change of the goal.
    expect(approval('question', p, { ...b, goals: [{ ...goal, met: 'yes' }] })).toBe('yes');
    expect(approval('dashboard', p, { ...b, kpis: [{ ...kpi, value: null }] })).toBe('old');
  });
  it('an approval does not depend on the order of fields in the file', () => {
    const p = project();
    const a = ba({ scope_in: [{ text: 'x', id: '1' }] });
    expect(stamp('question', p, a)).toBe(stamp('question', p, baSchema.parse(a)));
    expect(JSON.stringify(a.scope_in)).not.toBe(JSON.stringify(baSchema.parse(a).scope_in));
  });
  it('asks for the meaning of every column a KPI uses', () => {
    const at = (dictionary: Ba['dictionary']) => conditions('data', project(), ba({ kpis: [kpi], dictionary }))[1]!.ok;
    expect(at({ Ratio: 'x' })).toBe(false);
    expect(at({ Ratio: 'x', State: 'y' })).toBe(true);
  });
});

it('ba.json: an older file without newer lists still opens, an unknown field does not', () => {
  expect(baSchema.parse({ plate_ba: 1 }).kpis).toEqual([]);
  expect(baSchema.safeParse({ plate_ba: 1, other: 1 }).success).toBe(false);
});
