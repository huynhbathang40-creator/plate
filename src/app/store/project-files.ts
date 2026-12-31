// Reads and writes project folders on the MacBook (File System Access API). Layout: .claude/skills/project-folder.
// The app writes project.json, ba.json, recipe.json, data/, its own entries in kpis.json and a first brief.md; every
// other file belongs to the team.
import { projectSchema, type Project } from '../../contracts/project.ts';
import { baSchema, emptyBa, type Ba } from '../../contracts/ba.ts';
import { recipeSchema, type Recipe } from '../../contracts/recipe.ts';
import { formula, isShare } from '../lib/ba.ts';

type Dir = FileSystemDirectoryHandle;
export interface BrokenProject {
  slug: string;
  broken: true;
}
export type ListedProject = Project | BrokenProject;

const isMissing = (e: unknown) => e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');

async function dir(root: Dir, path: string[], create = false): Promise<Dir> {
  let d = root;
  for (const p of path) d = await d.getDirectoryHandle(p, { create });
  return d;
}

async function readText(d: Dir, name: string): Promise<string | null> {
  try {
    return await (await (await d.getFileHandle(name)).getFile()).text();
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}

/** The browser writes to a temporary copy and swaps it in on close, so a crash never leaves half a file. */
async function write(d: Dir, name: string, data: FileSystemWriteChunkType): Promise<void> {
  const w = await (await d.getFileHandle(name, { create: true })).createWritable();
  try {
    await w.write(data);
    await w.close();
  } catch (e) {
    await w.abort().catch(() => undefined);
    throw e;
  }
}

async function exists(d: Dir, name: string): Promise<boolean> {
  for await (const key of d.keys()) if (key.toLowerCase() === name.toLowerCase()) return true;
  return false;
}

/** The person may pick the Plate folder or its `projects` folder; both work. */
const projectsDir = (root: Dir, create = false): Promise<Dir> =>
  root.name === 'projects' ? Promise.resolve(root) : root.getDirectoryHandle('projects', { create });

async function projectDir(root: Dir, slug: string): Promise<Dir> {
  return (await projectsDir(root)).getDirectoryHandle(slug);
}

export async function readProject(root: Dir, slug: string): Promise<Project | null> {
  try {
    const text = await readText(await projectDir(root, slug), 'project.json');
    if (text === null) return null;
    const r = projectSchema.safeParse(JSON.parse(text));
    return r.success && r.data.slug === slug ? r.data : null;
  } catch (e) {
    if (isMissing(e) || e instanceof SyntaxError) return null;
    throw e;
  }
}

export async function listProjects(root: Dir): Promise<ListedProject[]> {
  let parent: Dir;
  try {
    parent = await projectsDir(root);
  } catch (e) {
    if (isMissing(e)) return [];
    throw e;
  }
  const out: ListedProject[] = [];
  for await (const [name, h] of parent.entries()) {
    if (h.kind !== 'directory' || !(await exists(h as Dir, 'project.json'))) continue;
    out.push((await readProject(root, name)) ?? { slug: name, broken: true });
  }
  const when = (p: ListedProject) => ('broken' in p ? '' : p.updated);
  return out.sort((a, b) => when(b).localeCompare(when(a)));
}

const json = (v: unknown) => JSON.stringify(v, null, 2) + '\n';

export async function writeProject(root: Dir, p: Project): Promise<void> {
  await write(await projectDir(root, p.slug), 'project.json', json(projectSchema.parse(p)));
}

/** Returns false when the folder name is taken: an existing folder is never reused or overwritten. */
export async function createProject(root: Dir, p: Project): Promise<boolean> {
  const valid = projectSchema.parse(p);
  const parent = await projectsDir(root, true);
  if (await exists(parent, valid.slug)) return false;
  const d = await parent.getDirectoryHandle(valid.slug, { create: true });
  await write(d, 'brief.md', `# ${valid.question}\n\n**Decision maker:** ${valid.decision_maker}\n`);
  await write(d, 'project.json', json(valid));
  return true;
}

/** 'broken' when the file is there but cannot be read: the caller must not write over it. */
export async function readBa(root: Dir, slug: string): Promise<Ba | 'broken'> {
  const text = await readText(await projectDir(root, slug), 'ba.json');
  if (text === null) return emptyBa();
  try {
    const r = baSchema.safeParse(JSON.parse(text));
    return r.success ? r.data : 'broken';
  } catch {
    return 'broken';
  }
}

/** kpis.json is shared with the team: only entries made by the app are replaced, everything else stays as it is. */
async function writeKpis(d: Dir, kpis: Ba['kpis']): Promise<void> {
  const text = await readText(d, 'kpis.json');
  if (text === null && kpis.length === 0) return;
  let old: { kpis?: unknown } = {};
  if (text !== null) {
    try {
      const v: unknown = JSON.parse(text);
      if (typeof v !== 'object' || v === null || Array.isArray(v)) return;
      old = v;
    } catch {
      return;
    }
  }
  const others = (Array.isArray(old.kpis) ? old.kpis : []).filter((k: unknown) => (k as { script?: unknown } | null)?.script !== 'plate-app');
  const mine = kpis.map((k) => ({
    id: `plate_${k.id}`,
    label: k.name,
    meaning: k.meaning,
    formula: formula(k.calc),
    unit: isShare(k.calc) ? 'share from 0 to 1' : k.unit,
    source_column: k.calc.column,
    good_direction: k.direction || null,
    target: k.target === null ? null : isShare(k.calc) ? k.target / 100 : k.target,
    value: k.value?.value ?? null,
    rows: k.value?.n ?? null,
    script: 'plate-app',
  }));
  const next = json({ ...old, kpis: [...others, ...mine] });
  if (next !== text) await write(d, 'kpis.json', next);
}

export async function writeBa(root: Dir, slug: string, ba: Ba): Promise<void> {
  const d = await projectDir(root, slug);
  await write(d, 'ba.json', json(baSchema.parse(ba)));
  await writeKpis(d, ba.kpis);
}

async function sameBytes(a: File, b: File): Promise<boolean> {
  if (a.size !== b.size) return false;
  const chunk = 8 * 1024 * 1024;
  for (let at = 0; at < a.size; at += chunk) {
    const [x, y] = await Promise.all([a, b].map(async (f) => new Uint8Array(await f.slice(at, at + chunk).arrayBuffer())));
    if (x!.some((v, i) => v !== y![i])) return false;
  }
  return true;
}

/** Copies the file into data/raw. A raw file is never overwritten: a different file gets a new name. */
export async function saveRaw(root: Dir, slug: string, file: File): Promise<string> {
  const d = await dir(await projectDir(root, slug), ['data', 'raw'], true);
  const dot = file.name.lastIndexOf('.');
  const [base, ext] = dot > 0 ? [file.name.slice(0, dot), file.name.slice(dot)] : [file.name, ''];
  for (let n = 1; ; n++) {
    const name = n === 1 ? file.name : `${base}-${n}${ext}`;
    if (!(await exists(d, name))) {
      await write(d, name, file);
      return name;
    }
    if (await sameBytes(await (await d.getFileHandle(name)).getFile(), file)) return name;
  }
}

async function readData(root: Dir, slug: string, kind: 'raw' | 'clean', name: string): Promise<File | null> {
  try {
    return await (await (await dir(await projectDir(root, slug), ['data', kind])).getFileHandle(name)).getFile();
  } catch (e) {
    if (isMissing(e)) return null;
    throw e;
  }
}

export const readRaw = (root: Dir, slug: string, name: string) => readData(root, slug, 'raw', name);
export const readClean = (root: Dir, slug: string, name: string) => readData(root, slug, 'clean', name);

export async function writeRecipe(root: Dir, slug: string, recipe: Recipe | null): Promise<void> {
  const d = await projectDir(root, slug);
  if (recipe) await write(d, 'recipe.json', json(recipe));
  else if (await exists(d, 'recipe.json')) await d.removeEntry('recipe.json');
}

/** null when there is no recipe or it cannot be read; the caller then cleans again from the raw file. */
export async function readRecipe(root: Dir, slug: string): Promise<Recipe | null> {
  const text = await readText(await projectDir(root, slug), 'recipe.json');
  if (text === null) return null;
  try {
    const r = recipeSchema.safeParse(JSON.parse(text));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export async function writeClean(root: Dir, slug: string, name: string, bytes: ArrayBuffer): Promise<void> {
  await write(await dir(await projectDir(root, slug), ['data', 'clean'], true), name, bytes);
}
