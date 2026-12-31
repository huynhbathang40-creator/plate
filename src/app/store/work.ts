// The open project: its file in the engine, the cleaning recipe and what the screens show. The folder is the source of
// truth; this only mirrors it, so opening a project always rebuilds the same state from its files.
import type { Profile } from '../../contracts/profile.ts';
import type { Ba } from '../../contracts/ba.ts';
import type { Analysis } from '../../contracts/analysis.ts';
import type { DashboardSpec } from '../../contracts/dashboard.ts';
import { PROJECT_STEPS, type Project, type ProjectStep } from '../../contracts/project.ts';
import type { Recipe } from '../../contracts/recipe.ts';
import type { WorkerResult } from '../../contracts/worker.ts';
import { healthConfig } from '../../engine/config/index.ts';
import { SIZE_LIMITS } from '../../engine/ingest/limits.ts';
import { EngineError } from '../../engine/errors.ts';
import { jsonToCsv } from '../../engine/ingest/json.ts';
import { buildAutoCleanRecipe, type AutoCleanAnswers } from '../../engine/recipe/autoclean.ts';
import { withEffectiveSteps } from '../../engine/recipe/run.ts';
import { EngineCallError, engine, restartEngine } from '../engine-client.ts';
import { withoutStep } from '../lib/undo.ts';
import { refresh, root } from './folder.ts';
import { createStore } from './observable.ts';
import * as files from './project-files.ts';

export type WorkError =
  | { kind: 'analysis' | 'type' | 'old_excel' | 'json_shape' | 'empty' | 'unreadable' | 'memory' | 'raw_missing' | 'clean' | 'save' | 'not_found' }
  | { kind: 'too_large'; size: number; limit: number };
export type Question = { kind: 'date' | 'number'; column: string; candidates: readonly string[] };
export type AppliedSteps = WorkerResult<'applyRecipe'>['steps'];

export interface WorkState {
  slug: string | null;
  busy: 'open' | 'read' | 'clean' | 'save' | null;
  error: WorkError | null;
  project: Project | null;
  /** The business analysis forms. null while opening, or when ba.json cannot be read. */
  ba: Ba | null;
  baBroken: boolean;
  baState: 'idle' | 'saving' | 'saved' | 'failed';
  /** Quality of the raw file. */
  profile: Profile | null;
  cleanProfile: Profile | null;
  recipe: Recipe | null;
  steps: AppliedSteps;
  /** Changes with the cleaned table, so charts and comparisons calculate again. */
  version: number;
  undone: boolean;
  questions: Question[];
  /** A workbook with several sheets waits for a choice. */
  sheets: { file: File; names: string[] } | null;
}

const EMPTY: WorkState = {
  slug: null,
  busy: null,
  error: null,
  project: null,
  ba: null,
  baBroken: false,
  baState: 'idle',
  profile: null,
  cleanProfile: null,
  recipe: null,
  steps: [],
  version: 0,
  undone: false,
  questions: [],
  sheets: null,
};
type Kind = 'csv' | 'xlsx' | 'json';
const KINDS: Record<string, Kind> = { csv: 'csv', tsv: 'csv', txt: 'csv', xlsx: 'xlsx', xlsm: 'xlsx', json: 'json', jsonl: 'json', ndjson: 'json' };
export const ACCEPT = Object.keys(KINDS).map((e) => `.${e}`).join(',');
const extOf = (name: string) => name.toLowerCase().split('.').pop() ?? '';

/** Phones have far less memory for the engine, so limits are lower without folder access. */
const sizes = typeof window !== 'undefined' && !window.showDirectoryPicker ? SIZE_LIMITS.mobile : SIZE_LIMITS.desktop;
export const TEXT_LIMIT = sizes.csv;
/** Excel and JSON are read whole into memory before they become a table. */
export const WHOLE_LIMIT = sizes.xlsx;
export const work = createStore<WorkState>(EMPTY);

let answers: AutoCleanAnswers = {};
/** Changes when another project is opened, so a slow result never lands in the wrong project. */
let turn = 0;

const now = () => new Date().toISOString();

function fromEngine(e: unknown, fallback: WorkError): WorkError {
  if (e instanceof EngineCallError || e instanceof EngineError) {
    if (e.details?.reason === 'ole') return { kind: 'old_excel' };
    if (e.details?.reason === 'json_shape') return { kind: 'json_shape' };
    if (e.details?.empty === true) return { kind: 'empty' };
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
  // Merge, because the person may have made another choice while this was being written.
  const latest = work.get().project;
  if (latest?.slug === p.slug) work.set({ project: { ...latest, ...patch, updated: project.updated } });
  await refresh();
}

/** Puts a file into the engine and scores it. Nothing is written to the folder here. */
async function read(file: File, load: NonNullable<Project['data']>['load'] | null) {
  const type = KINDS[extOf(file.name)] ?? 'csv';
  const kind = type === 'xlsx' ? 'xlsx' : 'csv';
  let source: Blob = file;
  let l = load;
  if (type === 'json') {
    const r = jsonToCsv(await file.text());
    if (r.rows === 0) return null;
    source = new Blob([r.csv]);
    l = { delimiter: ',', encoding: 'utf-8', header_row: 1, sheet: null };
  }
  if (!l) {
    const i = await engine.inspectFile({ bytes: await source.arrayBuffer(), file_name: file.name, kind });
    if (i.sheets.length > 1) return { sheets: i.sheets };
    l = { delimiter: i.delimiter, encoding: i.encoding, header_row: i.header_row, sheet: i.sheets[0] ?? null };
  }
  const loaded = await engine.loadFile({
    bytes: await source.arrayBuffer(),
    file_name: file.name,
    kind,
    ...l,
    sample_rows: null,
  });
  if (loaded.rows === 0) return null;
  return { load: l, rows: loaded.rows, columns: loaded.columns.length, profile: await engine.profile({ step: 0 }) };
}

let runs = 0;
async function run(recipe: Recipe): Promise<void> {
  const applied = await engine.applyRecipe({ recipe });
  work.set({ recipe: withEffectiveSteps(recipe, applied), steps: applied.steps, cleanProfile: applied.profile, version: ++runs });
}

export const cancelSheets = () => work.set({ sheets: null });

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
    await flushBa();
    const ba = await files.readBa(root(), slug);
    if (mine !== turn) return;
    work.set({ project, ba: ba === 'broken' ? null : ba, baBroken: ba === 'broken' });
    if (!project.data) return work.set({ busy: null });
    const file = await files.readRaw(root(), slug, project.data.file);
    if (mine !== turn) return;
    if (!file) return work.set({ busy: null, error: { kind: 'raw_missing' } });
    const r = await read(file, project.data.load);
    if (mine !== turn) return;
    if (!r || 'sheets' in r) return work.set({ busy: null, error: { kind: 'empty' } });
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

export async function pickFile(file: File, sheet: string | null = null): Promise<boolean> {
  const slug = work.get().slug;
  if (!slug || work.get().busy) return false;
  const ext = extOf(file.name);
  const type = KINDS[ext];
  const refuse = (error: WorkError) => {
    work.set({ error, sheets: null });
    return false;
  };
  if (ext === 'xls' || ext === 'xlsb') return refuse({ kind: 'old_excel' });
  if (!type) return refuse({ kind: 'type' });
  if (file.size === 0) return refuse({ kind: 'empty' });
  const limit = type === 'csv' ? TEXT_LIMIT : WHOLE_LIMIT;
  if (file.size > limit) return refuse({ kind: 'too_large', size: file.size, limit });

  const mine = turn;
  work.set({ busy: 'read', error: null, sheets: null });
  let failure: WorkError = { kind: 'unreadable' };
  try {
    let load = null;
    if (sheet !== null) {
      const i = await engine.inspectFile({ bytes: await file.arrayBuffer(), file_name: file.name, kind: 'xlsx', sheet });
      load = { delimiter: null, encoding: i.encoding, header_row: i.header_row, sheet };
    }
    const r = await read(file, load);
    if (mine !== turn) return false;
    if (r && 'sheets' in r && r.sheets) {
      work.set({ busy: null, sheets: { file, names: r.sheets } });
      return false;
    }
    if (!r) throw new EngineCallError('CANCELLED', 'no rows');
    failure = { kind: 'save' };
    const name = await files.saveRaw(root(), slug, file);
    await files.writeRecipe(root(), slug, null);
    await save({
      step: 'data',
      clean: null,
      analysis: null,
      data: { file: name, size: file.size, rows: r.rows, columns: r.columns, score: r.profile.health.score, load: r.load },
    });
    if (mine !== turn) return false;
    forgetValues();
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
  forgetValues();
}

export const startClean = (): Promise<void> =>
  cleaning('clean', async () => {
    const { profile, project } = work.get();
    if (!profile || !project?.data) return;
    const { load } = project.data;
    const r = buildAutoCleanRecipe(profile, answers, {
      name: project.slug,
      created: now(),
      source: {
        kind: load.sheet === null ? 'csv' : 'xlsx',
        delimiter: load.sheet === null ? (load.delimiter ?? ',') : null,
        encoding: load.encoding,
        header_row: load.header_row,
        sheet: load.sheet,
      },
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
    // The dashboard belongs to the same file, so cleaning again keeps it.
    const board = work.get().recipe?.dashboard;
    await run(board ? { ...r.recipe, dashboard: board } : r.recipe);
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

/** Moves the project forward when a screen is reached; never back. */
export async function reachStep(step: ProjectStep): Promise<void> {
  const p = work.get().project;
  if (p?.clean && PROJECT_STEPS.indexOf(step) > PROJECT_STEPS.indexOf(p.step)) await quietly(() => save({ step }));
}

/** Small choices are saved as they are made, one after another so the last one wins. */
let saving: Promise<void> = Promise.resolve();
function quietly(job: () => Promise<void>): Promise<void> {
  const mine = turn;
  saving = saving.then(async () => {
    if (mine !== turn) return;
    try {
      await job();
    } catch {
      if (mine === turn) work.set({ error: { kind: 'save' } });
    }
  });
  return saving;
}

export function saveAnalysis(analysis: Analysis): Promise<void> {
  const p = work.get().project;
  if (p) work.set({ project: { ...p, analysis } });
  return quietly(() => save({}));
}

export function saveDashboard(dashboard: DashboardSpec): Promise<void> {
  const { recipe, slug } = work.get();
  if (!recipe || !slug) return Promise.resolve();
  work.set({ recipe: { ...recipe, dashboard } });
  if (work.get().ba?.approved.dashboard) updateBa((b) => ({ ...b, approved: { ...b.approved, dashboard: null } }));
  return quietly(async () => {
    await files.writeRecipe(root(), slug, work.get().recipe);
    await save({});
  });
}

/** Forms are saved shortly after the last key, and before another project or page is opened. */
let pending: { slug: string; ba: Ba } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
export function updateBa(change: (b: Ba) => Ba): void {
  const { ba, slug } = work.get();
  if (!ba || !slug) return;
  const next = change(ba);
  work.set({ ba: next, baState: 'saving' });
  pending = { slug, ba: next };
  clearTimeout(timer);
  timer = setTimeout(() => void flushBa(), 400);
}

let writing: Promise<void> = Promise.resolve();
export function flushBa(): Promise<void> {
  clearTimeout(timer);
  const p = pending;
  pending = null;
  if (p)
    writing = writing.then(async () => {
      try {
        await files.writeBa(root(), p.slug, p.ba);
        if (work.get().slug === p.slug && !pending) work.set({ baState: 'saved' });
      } catch {
        // Kept for the next try, unless something newer is already waiting.
        pending ??= p;
        if (work.get().slug === p.slug) work.set({ baState: 'failed' });
      }
    });
  return writing;
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void flushBa());

/** Numbers belong to one cleaned table. When it changes they are calculated again, never kept. */
function forgetValues(): void {
  if (work.get().ba?.kpis.some((k) => k.value)) updateBa((b) => ({ ...b, kpis: b.kpis.map((k) => ({ ...k, value: null })) }));
}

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
