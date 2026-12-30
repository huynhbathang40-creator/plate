// One comparison on the Analysis screen: what to measure, which groups to compare, and optionally one part of the data
// to look at (Florida) next to all of it (the US). Saved in project.json, so it holds names and one chosen value only.
import { z } from 'zod';

const column = z.string().min(1).max(256);
/** Words that mean yes in a two-value column, in lower case. */
export const YES = ['yes', 'y', 'true', 't', '1', 'có'];
export const COMPARE_AGGS = ['count', 'sum', 'avg', 'share_above', 'share_yes'] as const;

export const analysisSchema = z
  .object({
    agg: z.enum(COMPARE_AGGS),
    column: column.nullable(),
    /** `share_yes`: the share of rows where a yes/no column says yes. `threshold` is only for `share_above`: the share of rows whose value is above this. */
    threshold: z.number().finite().nullable(),
    by: column,
    focus: z.object({ column, value: z.string().max(512) }).strict().nullable(),
  })
  .strict()
  .superRefine((a, ctx) => {
    if ((a.agg === 'count') !== (a.column === null)) ctx.addIssue({ code: 'custom', message: 'count takes no column; the others need one' });
    if ((a.agg === 'share_above') !== (a.threshold !== null)) ctx.addIssue({ code: 'custom', message: 'a threshold goes with share_above' });
  });
export type Analysis = z.infer<typeof analysisSchema>;

const figure = {
  /** Rows with a value, in the chosen part of the data. */
  n: z.number().int().nonnegative(),
  value: z.number().nullable(),
  /** The same for all data; equal to the fields above when no part is chosen. */
  all_n: z.number().int().nonnegative(),
  all_value: z.number().nullable(),
};
export const MAX_GROUPS = 50;
export const compareResultSchema = z
  .object({
    groups: z.array(z.object({ label: z.string().nullable(), ...figure }).strict()).max(MAX_GROUPS),
    group_count: z.number().int().nonnegative(),
    total: z.object(figure).strict(),
    sql: z.string(),
  })
  .strict();
export type CompareResult = z.infer<typeof compareResultSchema>;
