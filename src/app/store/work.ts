// The open project: its file in the engine, the cleaning recipe and what the screens show. The folder is the source of
// truth; this only mirrors it, so opening a project always rebuilds the same state from its files.
import type { Profile } from '../../contracts/profile.ts';
import type { Project } from '../../contracts/project.ts';
import type { Recipe } from '../../contracts/recipe.ts';
import type { WorkerResult } from '../../contracts/worker.ts';
import { healthConfig } from '../../engine/config/index.ts';
import { SIZE_LIMITS } from '../../engine/ingest/limits.ts';
import { buildAutoCleanRecipe, type AutoCleanAnswers } from '../../engine/recipe/autoclean.ts';
import { withEffectiveSteps } from '../../engine/recipe/run.ts';
import { EngineCallError, engine, restartEngine } from '../engine-client.ts';
import { withoutStep } from '../lib/undo.ts';
import { refresh, root } from './folder.ts';
import { createStore } from './observable.ts';
import * as files from './project-files.ts';

export type WorkError =
  | { kind: 'type' | 'excel' | 'empty' | 'unreadable' | 'memory' | 'raw_missing' | 'clean' | 'save' | 'not_found' }
  | { kind: 'too_large'; size: number; limit: number };
export type Question = { kind: 'date' | 'number'; column: string; candidates: readonly string[] };
export type AppliedSteps = WorkerResult<'applyRecipe'>['steps'];

export interface WorkState {
  slug: string | null;
  busy: 'open' | 'read' | 'clean' | 'save' | null;
  error: WorkError | null;
  project: Project | null;
  /** Quality of the raw file. */
  profile: Profile | null;
  cleanProfile: Profile | null;
  recipe: Recipe | null;
  steps: AppliedSteps;
  undone: boolean;
  questions: Question[];
}

const EMPTY: WorkState = {
  slug: null,
  busy: null,
  error: null,
  project: null,
  profile: null,
  cleanProfile: null,
  recipe: null,
  steps: [],
  undone: false,
  questions: [],
};
/** Phones have far less memory for the engine, so the limit is lower without folder access. */
export const CSV_LIMIT = (typeof window !== 'undefined' && !window.showDirectoryPicker ? SIZE_LIMITS.mobile : SIZE_LIMITS.desktop).csv;
export const work = createStore<WorkState>(EMPTY);

let answers: AutoCleanAnswers = {};
/** Changes when another project is opened, so a slow result never lands in the wrong project. */
let turn = 0;

const now = () => new Date().toISOString();

function fromEngine(e: unknown, fallback: WorkError): WorkError {
  if (e instanceof EngineCallError) {
    if (e.code === 'OUT_OF_MEMORY') return { kind: 'memory' };
    if (e.code === 'PARSE_FAILED' || e.code === 'UNSUPPORTED_FILE') return { kind: 'unreadable' };
  }
  return fallback;
}

async function save(patch: Partial<Project>): Promise<void> {
  const p = work.get().project;
  if (!p) return;
  const project = { ...p, ...patch, updated: now() };
  await files.writeProject(root(), project);
  work.set({ project });
  await refresh();
}

/** Puts a file into the engine and scores it. Nothing is written to the folder here. */
async function read(file: File, load: NonNullable<Project['data']>['load'] | null) {
  const name = file.name;
  let l = load;
  if (!l) {
    const i = await engine.inspectFile({ bytes: await file.arrayBuffer(), file_name: name, kind: 'csv' });
    l = { delimiter: i.delimiter, encoding: i.encoding, header_row: i.header_row };
  }
  const loaded = await engine.loadFile({
    bytes: await file.arrayBuffer(),
    file_name: name,
    kind: 'csv',
    ...l,
    sheet: null,
    sample_rows: null,
  });
  if (loaded.rows === 0) return null;
  return { load: l, rows: loaded.rows, columns: loaded.columns.length, profile: await engine.profile({ step: 0 }) };
}

async function run(recipe: Recipe): Promise<void> {
  const applied = await engine.applyRecipe({ recipe });
  work.set({ recipe: withEffectiveSteps(recipe, applied), steps: applied.steps, cleanProfile: applied.profile });
}

export async function openProject(slug: string, force = false): Promise<void> {
  if (!force && work.get().slug === slug) return;
  const mine = ++turn;
  answers = {};
  const keep = force ? work.get().error : null;
  restartEngine();
  work.set({ ...EMPTY, slug, busy: 'open', error: keep });
  let failure: WorkError = { kind: 'unreadable' };
  try {
    const project = await files.readProject(root(), slug);
    if (mine !== turn) return;
    if (!project) return work.set({ busy: null, error: { kind: 'not_found' } });
    work.set({ project });
    if (!project.data) return work.set({ busy: null });
    const file = await files.readRaw(root(), slug, project.data.file);
    if (mine !== turn) return;
    if (!file) return work.set({ busy: null, error: { kind: 'raw_missing' } });
    const r = await read(file, project.data.load);
    if (mine !== turn) return;
    if (!r) return work.set({ busy: null, error: { kind: 'empty' } });
    work.set({ profile: r.profile });
    const recipe = await files.readRecipe(root(), slug);
    if (mine !== turn) return;
    failure = { kind: 'clean' };
    if (recipe) await run(recipe);
    if (mine === turn) work.set({ busy: null });
  } catch (e) {
    if (mine === turn) work.set({ busy: null, error: fromEngine(e, failure) });
  }
}

export async function pickFile(file: File): Promise<boolean> {
  const slug = work.get().slug;
  if (!slug || work.get().busy) return false;
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const refuse = (error: WorkError) => {
    work.set({ error });
    return false;
  };
  if (ext === 'xlsx' || ext === 'xls') return refuse({ kind: 'excel' });
  if (!['csv', 'tsv', 'txt'].includes(ext)) return refuse({ kind: 'type' });
  if (file.size === 0) return refuse({ kind: 'empty' });
  if (file.size > CSV_LIMIT) return refuse({ kind: 'too_large', size: file.size, limit: CSV_LIMIT });

  const mine = turn;
  work.set({ busy: 'read', error: null });
  let failure: WorkError = { kind: 'unreadable' };
  try {
    const r = await read(file, null);
    if (mine !== turn) return false;
    if (!r) throw new EngineCallError('CANCELLED', 'no rows');
    failure = { kind: 'save' };
    const name = await files.saveRaw(root(), slug, file);
    await files.writeRecipe(root(), slug, null);
    await save({
      step: 'data',
      clean: null,
      data: { file: name, size: file.size, rows: r.rows, columns: r.columns, score: r.profile.health.score, load: r.load },
    });
    if (mine !== turn) return false;
    answers = {};
    work.set({ busy: null, profile: r.profile, recipe: null, steps: [], cleanProfile: null, undone: false, questions: [] });
    return true;
  } catch (e) {
    if (mine !== turn) return false;
    const empty = e instanceof EngineCallError && e.code === 'CANCELLED';
    work.set({ busy: null, error: empty ? { kind: 'empty' } : fromEngine(e, failure) });
    // The engine no longer holds the previous file: read the project again from its folder and keep the message.
    await openProject(slug, true);
    return false;
  }
}

/** A refused file does not harm the data already open, so its message goes away with the screen that showed it. */
export function dismissFileError(): void {
  const { error, profile } = work.get();
  if (profile && error && error.kind !== 'clean' && error.kind !== 'save') work.set({ error: null });
}

/** Runs `job` as the one cleaning job; a result for a project that is no longer open is dropped. */
async function cleaning(busy: 'clean' | 'save', job: () => Promise<void>): Promise<void> {
  if (work.get().busy) return;
  const mine = turn;
  work.set({ busy, error: null });
  try {
    await job();
    if (mine === turn) work.set({ busy: null });
  } catch (e) {
    if (mine === turn) work.set({ busy: null, error: fromEngine(e, { kind: busy }) });
  }
}

/** A changed recipe makes the saved clean file out of date, so the project goes back to the cleaning step. */
async function keep(): Promise<void> {
  const { slug, recipe } = work.get();
  await files.writeRecipe(root(), slug!, recipe);
  await save({ step: 'clean', clean: null });
}

export const startClean = (): Promise<void> =>
  cleaning('clean', async () => {
    const { profile, project } = work.get();
    if (!profile || !project?.data) return;
    const { load } = project.data;
    const r = buildAutoCleanRecipe(profile, answers, {
      name: project.slug,
      created: now(),
      source: { kind: 'csv', delimiter: load.delimiter ?? ',', encoding: load.encoding, header_row: load.header_row, sheet: null },
      tokens: healthConfig.tokens.missing,
    });
    if (!r.ok) {
      const candidates = (c: string) => profile.columns.find((p) => p.name === c)?.number_format?.candidates ?? [];
      return work.set({
        questions: [
          ...r.needs.date_order.map((column) => ({ kind: 'date' as const, column, candidates: [] })),
          ...r.needs.number_format.map((column) => ({ kind: 'number' as const, column, candidates: candidates(column) })),
        ],
      });
    }
    await run(r.recipe);
    work.set({ questions: [], undone: false });
    await keep();
  });

export function answer(q: Question, value: string): void {
  if (q.kind === 'date') answers = { ...answers, date_order: { ...answers.date_order, [q.column]: value as 'dmy' } };
  else answers = { ...answers, number_format: { ...answers.number_format, [q.column]: value as 'en' } };
  const questions = work.get().questions.filter((x) => x !== q);
  work.set({ questions });
  if (questions.length === 0) void startClean();
}

export const undoStep = (id: string): Promise<void> =>
  cleaning('clean', async () => {
    const { recipe } = work.get();
    if (!recipe) return;
    await run(withoutStep(recipe, id));
    work.set({ undone: true });
    await keep();
  });

export const useCleanData = (): Promise<void> =>
  cleaning('save', async () => {
    const { slug, cleanProfile } = work.get();
    if (!slug || !cleanProfile) return;
    const out = await engine.exportClean({});
    const file = `${slug}.csv`;
    await files.writeClean(root(), slug, file, out.bytes);
    await save({ step: 'analysis', clean: { file, rows: out.rows, columns: out.columns, score: cleanProfile.health.score } });
  });

/** The saved clean file, for browsers where the person cannot open the folder. */
export async function cleanFile(): Promise<File | null> {
  const { slug, project } = work.get();
  return slug && project?.clean ? files.readClean(root(), slug, project.clean.file) : null;
}

export async function editQuestion(patch: Pick<Project, 'question' | 'decision_maker' | 'domain'>): Promise<boolean> {
  try {
    await save(patch);
    return true;
  } catch {
    work.set({ error: { kind: 'save' } });
    return false;
  }
}
