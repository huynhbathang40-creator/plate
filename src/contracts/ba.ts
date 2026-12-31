// ba.json: the business analysis forms of one project. It is a file of its own, so a version of Plate that does not
// know these forms still opens the project. It may hold names of people, so it stays on this device with the project.
import { z } from 'zod';
import { COMPARE_AGGS } from './analysis.ts';

const id = z.string().min(1).max(40);
const line = z.string().max(300);
const long = z.string().max(1000);
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max).default([]);

export const LEVELS = ['high', 'low'] as const;
/** Where a statement comes from. A fact needs a source. */
export const CLAIMS = ['assumption', 'fact', 'validate'] as const;
export const RACI = ['', 'R', 'A', 'AR', 'C', 'I'] as const;
/** The RACI column of the person who does the analysis. Every other column is a stakeholder. */
export const ME = 'me';
export const MAX_KPIS = 6;

const goal = z.object({ id, result: line, measure: line, deadline: z.union([z.literal(''), z.iso.date()]), met: z.enum(['open', 'yes', 'no']) }).strict();
const item = z.object({ id, text: line }).strict();
const assumption = z.object({ id, text: line, claim: z.enum(CLAIMS), source: line }).strict();
const risk = z.object({ id, text: line, response: line }).strict();
const stakeholder = z
  .object({ id, role: line, need: line, influence: z.enum(LEVELS), interest: z.enum(LEVELS), claim: z.enum(CLAIMS), source: line })
  .strict();
const task = z.object({ id, name: line, roles: z.record(id, z.enum(RACI)) }).strict();
const ask = z.object({ id, question: line, who: line, answer: long, claim: z.enum(CLAIMS), source: line }).strict();
const calc = z
  .object({
    agg: z.enum(COMPARE_AGGS),
    column: z.string().min(1).max(256).nullable(),
    threshold: z.number().finite().nullable(),
    focus: z.object({ column: z.string().min(1).max(256), value: z.string().max(512) }).strict().nullable(),
  })
  .strict();
const kpi = z
  .object({
    id,
    name: line,
    meaning: line,
    unit: z.string().max(40),
    direction: z.enum(['', 'up', 'down']),
    target: z.number().finite().nullable(),
    calc,
    /** Calculated by the engine from the cleaned data, never typed. null: not calculated for the current data. */
    value: z.object({ value: z.number().nullable(), n: z.number().int().nonnegative() }).strict().nullable(),
  })
  .strict();

export const baSchema = z
  .object({
    plate_ba: z.literal(1),
    problem: long.default(''),
    goals: list(goal, 10),
    scope_in: list(item, 30),
    scope_out: list(item, 30),
    assumptions: list(assumption, 30),
    risks: list(risk, 30),
    stakeholders: list(stakeholder, 20),
    tasks: list(task, 30),
    asks: list(ask, 60),
    /** Column name -> what it means. */
    dictionary: z.record(z.string().max(256), line).default({}),
    kpis: list(kpi, MAX_KPIS),
    /** What was approved, as a fingerprint. When the content changes, the approval no longer counts. */
    approved: z.object({ question: z.string().max(40).nullable(), dashboard: z.string().max(40).nullable() }).strict().default({ question: null, dashboard: null }),
  })
  .strict();
export type Ba = z.infer<typeof baSchema>;
export type Goal = Ba['goals'][number];
export type Stakeholder = Ba['stakeholders'][number];
export type Task = Ba['tasks'][number];
export type Ask = Ba['asks'][number];
export type Kpi = Ba['kpis'][number];
export type KpiCalc = Kpi['calc'];
export type Claim = (typeof CLAIMS)[number];

export const emptyBa = (): Ba => baSchema.parse({ plate_ba: 1 });
