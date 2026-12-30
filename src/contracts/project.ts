// project.json: what the app knows about one project folder. It holds no rows of data, so it may go to GitHub.
import { z } from 'zod';
import { analysisSchema } from './analysis.ts';

export const PROJECT_STEPS = ['question', 'data', 'clean', 'analysis', 'dashboard', 'check', 'done'] as const;
export type ProjectStep = (typeof PROJECT_STEPS)[number];

export const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);
/** A plain file name: never a path, so a project.json cannot point outside its own folder. */
const fileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((s) => !/[/\\]/.test(s) && s !== '.' && s !== '..', 'not a plain file name');
const count = z.number().int().nonnegative();
const score = z.number().min(0).max(100);

export const loadOptionsSchema = z
  .object({
    delimiter: z.string().min(1).max(4).nullable(),
    encoding: z.string().max(32),
    header_row: z.number().int().min(1),
    /** Excel only. Projects made before Excel support have no such field. */
    sheet: z.string().min(1).max(255).nullable().default(null),
  })
  .strict();
export type LoadOptions = z.infer<typeof loadOptionsSchema>;

export const projectSchema = z
  .object({
    plate_project: z.literal(1),
    slug: slugSchema,
    question: z.string().trim().min(1).max(300),
    decision_maker: z.string().trim().min(1).max(200),
    domain: z.string().trim().min(1).max(80),
    created: z.iso.datetime({ offset: true }),
    updated: z.iso.datetime({ offset: true }),
    step: z.enum(PROJECT_STEPS),
    data: z
      .object({ file: fileNameSchema, size: count, rows: count, columns: count, score, load: loadOptionsSchema })
      .strict()
      .nullable(),
    clean: z.object({ file: fileNameSchema, rows: count, columns: count, score }).strict().nullable(),
    /** The comparison on the Analysis screen. */
    analysis: analysisSchema.nullable().default(null),
  })
  .strict();
export type Project = z.infer<typeof projectSchema>;
